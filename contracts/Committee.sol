// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

// Minimal interface so a committee can write to the factory's reputation registry
interface IReputation {
    function recordDefault(address member) external;
    function recordCompletion(address member) external;
}

/// @title Committee (BC / ROSCA)
/// @notice N members each pay `contribution` every round. Each round, one member
///         (in join order) receives the whole pot. Every member locks `collateral`
///         when joining. If someone misses a payment, their collateral is slashed to
///         cover it, and they lose their own payout if they haven't received it yet.
///
/// Rules, in plain words:
///  1. Join by locking the collateral. Payout order = join order (public, can't be changed).
///  2. When all seats are filled, round 0 starts automatically.
///  3. Every round, every member pays `contribution` before the deadline.
///  4. After the deadline (or once everyone has paid) ANYONE can call closeRound():
///       - unpaid members get their collateral slashed and are marked as defaulters
///       - if this round's recipient is a defaulter, their pot goes to the reserve
///       - otherwise the recipient gets the pot (topped up from the reserve if short)
///  5. After the last round: honest members get their collateral back plus an equal
///     share of the reserve; defaulters get nothing back.
contract Committee is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ---------- Types ----------

    enum Status {
        Open,      // waiting for members to join
        Active,    // rounds are running
        Completed  // all rounds done, money settled
    }

    struct Member {
        bool joined;            // is this wallet a member?
        uint256 position;       // index in the payout order (0 = first to receive)
        uint256 collateralLeft; // how much of the deposit is still locked
        bool defaulted;         // has this member ever missed a payment?
        uint256 missedRounds;   // how many rounds they missed
        bool received;          // has this member received their pot?
    }

    // ---------- Settings (fixed at creation) ----------

    string public name;
    IERC20 public immutable token;
    uint256 public immutable contribution;
    uint256 public immutable collateral;
    uint256 public immutable maxMembers;
    uint256 public immutable roundDuration;
    address public immutable creator;
    IReputation public immutable reputation;

    // ---------- State ----------

    Status public status;
    address[] public members;               // payout order
    mapping(address => Member) public memberInfo;

    uint256 public currentRound;            // 0 .. maxMembers-1
    uint256 public roundStart;              // timestamp the current round began
    uint256 public reserve;                 // forfeited money, used to cover shortfalls

    // paid[round][member] = did this member pay in this round?
    mapping(uint256 => mapping(address => bool)) public paid;
    // how many members have paid in each round
    mapping(uint256 => uint256) public paidCount;

    // ---------- Events (the frontend and voice agent listen to these) ----------

    event Joined(address indexed member, uint256 position);
    event Left(address indexed member);
    event Started(uint256 startTime);
    event Contributed(uint256 indexed round, address indexed member, uint256 amount);
    event Slashed(uint256 indexed round, address indexed member, uint256 amount);
    event PayoutSent(uint256 indexed round, address indexed recipient, uint256 amount);
    event PayoutForfeited(uint256 indexed round, address indexed recipient, uint256 amount);
    event ReserveUsed(uint256 indexed round, uint256 amount);
    event Completed(uint256 reserveSharedPerMember);

    // ---------- Constructor ----------

    constructor(
        string memory _name,
        address _token,
        uint256 _contribution,
        uint256 _collateral,
        uint256 _maxMembers,
        uint256 _roundDuration,
        address _creator,
        address _reputation
    ) {
        require(_token != address(0), "Token required");
        require(_contribution > 0, "Contribution must be > 0");
        require(_maxMembers >= 2 && _maxMembers <= 20, "Members must be 2-20");
        require(_roundDuration >= 60, "Round must be >= 60s");

        name = _name;
        token = IERC20(_token);
        contribution = _contribution;
        collateral = _collateral;
        maxMembers = _maxMembers;
        roundDuration = _roundDuration;
        creator = _creator;
        reputation = IReputation(_reputation);
        status = Status.Open;
    }

    // ---------- Joining ----------

    /// @notice Join the committee by locking the collateral.
    ///         Call token.approve(thisContract, collateral) first.
    function join() external nonReentrant {
        require(status == Status.Open, "Not open");
        require(!memberInfo[msg.sender].joined, "Already joined");
        require(members.length < maxMembers, "Full");

        // Pull the collateral from the member into this contract
        if (collateral > 0) {
            token.safeTransferFrom(msg.sender, address(this), collateral);
        }

        // Record the member at the end of the payout order
        memberInfo[msg.sender] = Member({
            joined: true,
            position: members.length,
            collateralLeft: collateral,
            defaulted: false,
            missedRounds: 0,
            received: false
        });
        members.push(msg.sender);
        emit Joined(msg.sender, members.length - 1);

        // Last seat filled -> start round 0
        if (members.length == maxMembers) {
            status = Status.Active;
            roundStart = block.timestamp;
            emit Started(block.timestamp);
        }
    }

    /// @notice Leave before the committee starts and get the collateral back.
    function leave() external nonReentrant {
        require(status == Status.Open, "Already started");
        Member storage m = memberInfo[msg.sender];
        require(m.joined, "Not a member");

        uint256 refund = m.collateralLeft;
        uint256 pos = m.position;

        // Shift everyone after this member one place forward (keeps join order fair)
        for (uint256 i = pos; i + 1 < members.length; i++) {
            members[i] = members[i + 1];
            memberInfo[members[i]].position = i;
        }
        members.pop();
        delete memberInfo[msg.sender];

        if (refund > 0) {
            token.safeTransfer(msg.sender, refund);
        }
        emit Left(msg.sender);
    }

    // ---------- Paying ----------

    /// @notice Pay this round's contribution. Call token.approve(thisContract, contribution) first.
    function contribute() external nonReentrant {
        require(status == Status.Active, "Not active");
        require(memberInfo[msg.sender].joined, "Not a member");
        require(block.timestamp <= deadline(), "Round deadline passed");
        require(!paid[currentRound][msg.sender], "Already paid this round");

        // Mark as paid BEFORE moving tokens (checks-effects-interactions)
        paid[currentRound][msg.sender] = true;
        paidCount[currentRound] += 1;

        token.safeTransferFrom(msg.sender, address(this), contribution);
        emit Contributed(currentRound, msg.sender, contribution);
    }

    // ---------- Closing a round ----------

    /// @notice Settle the current round. Anyone can call it once the deadline has
    ///         passed, or earlier if every member has already paid.
    function closeRound() external nonReentrant {
        require(status == Status.Active, "Not active");
        uint256 r = currentRound;
        require(
            block.timestamp > deadline() || paidCount[r] == maxMembers,
            "Round still running"
        );

        // 1. Money from members who paid
        uint256 pot = paidCount[r] * contribution;

        // 2. Slash collateral of members who did not pay
        for (uint256 i = 0; i < members.length; i++) {
            address who = members[i];
            if (!paid[r][who]) {
                Member storage m = memberInfo[who];

                // Take up to one contribution from their collateral
                uint256 slash = m.collateralLeft < contribution ? m.collateralLeft : contribution;
                m.collateralLeft -= slash;
                pot += slash;

                m.defaulted = true;
                m.missedRounds += 1;

                emit Slashed(r, who, slash);
                reputation.recordDefault(who);
            }
        }

        // 3. If the pot is still short (collateral ran out), top it up from the reserve
        uint256 fullPot = maxMembers * contribution;
        if (pot < fullPot && reserve > 0) {
            uint256 shortfall = fullPot - pot;
            uint256 used = reserve < shortfall ? reserve : shortfall;
            reserve -= used;
            pot += used;
            emit ReserveUsed(r, used);
        }

        // 4. Pay this round's recipient, unless they are a defaulter
        address recipient = members[r];
        Member storage rec = memberInfo[recipient];
        if (rec.defaulted) {
            // Defaulters lose their payout; it protects the honest members instead
            reserve += pot;
            emit PayoutForfeited(r, recipient, pot);
        } else {
            rec.received = true;
            token.safeTransfer(recipient, pot);
            emit PayoutSent(r, recipient, pot);
        }

        // 5. Move to the next round, or finish
        currentRound = r + 1;
        if (currentRound == maxMembers) {
            _finish();
        } else {
            roundStart = block.timestamp;
        }
    }

    /// @dev Return collateral to honest members and share out the reserve.
    function _finish() internal {
        status = Status.Completed;

        // Defaulters' leftover collateral goes into the reserve
        uint256 honestCount = 0;
        for (uint256 i = 0; i < members.length; i++) {
            Member storage m = memberInfo[members[i]];
            if (m.defaulted) {
                reserve += m.collateralLeft;
                m.collateralLeft = 0;
            } else {
                honestCount += 1;
            }
        }

        // Equal share of the reserve for each honest member
        uint256 share = honestCount > 0 ? reserve / honestCount : 0;

        for (uint256 i = 0; i < members.length; i++) {
            address who = members[i];
            Member storage m = memberInfo[who];
            if (!m.defaulted) {
                uint256 amount = m.collateralLeft + share;
                m.collateralLeft = 0;
                reserve -= share;
                if (amount > 0) {
                    token.safeTransfer(who, amount);
                }
                reputation.recordCompletion(who);
            }
        }
        // Any rounding dust (< honestCount units) stays in `reserve`

        emit Completed(share);
    }

    // ---------- Read-only helpers (for the website and the voice agent) ----------

    /// @notice Timestamp after which the current round can be closed.
    function deadline() public view returns (uint256) {
        if (status != Status.Active) return 0;
        return roundStart + roundDuration;
    }

    /// @notice Payout order.
    function getMembers() external view returns (address[] memory) {
        return members;
    }

    /// @notice Everything about the committee in one call.
    function getInfo()
        external
        view
        returns (
            string memory _name,
            address _token,
            uint256 _contribution,
            uint256 _collateral,
            uint256 _maxMembers,
            uint256 _memberCount,
            Status _status,
            uint256 _currentRound,
            uint256 _deadline,
            uint256 _reserve,
            uint256 _paidThisRound
        )
    {
        return (
            name,
            address(token),
            contribution,
            collateral,
            maxMembers,
            members.length,
            status,
            currentRound,
            deadline(),
            reserve,
            status == Status.Active ? paidCount[currentRound] : 0
        );
    }

    /// @notice Everything about one member in one call (this is what the voice agent reads).
    function getMemberStatus(address who)
        external
        view
        returns (
            bool joined,
            uint256 payoutRound,     // the round in which they receive the pot
            uint256 roundsUntilPayout,
            bool paidThisRound,
            uint256 collateralLeft,
            bool defaulted,
            uint256 missedRounds,
            bool received
        )
    {
        Member memory m = memberInfo[who];
        uint256 until = (m.position >= currentRound) ? m.position - currentRound : 0;
        return (
            m.joined,
            m.position,
            until,
            status == Status.Active ? paid[currentRound][who] : false,
            m.collateralLeft,
            m.defaulted,
            m.missedRounds,
            m.received
        );
    }
}
