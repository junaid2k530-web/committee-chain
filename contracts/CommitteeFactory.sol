// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Committee} from "./Committee.sol";

/// @title CommitteeFactory
/// @notice Creates committees and keeps an on-chain payment history for every member,
///         across all committees. This history is the "credit record" for people
///         who have no bank credit record.
contract CommitteeFactory {
    // Every committee this factory has created, in creation order
    address[] public allCommittees;

    // Quick lookup: was this address created by us? (only our committees may write reputation)
    mapping(address => bool) public isCommittee;

    // Reputation counters per wallet, across all committees
    mapping(address => uint256) public completedCount; // committees finished without any default
    mapping(address => uint256) public defaultCount;   // rounds where the member failed to pay

    event CommitteeCreated(
        address indexed committee,
        address indexed creator,
        string name,
        address token,
        uint256 contribution,
        uint256 collateral,
        uint256 maxMembers,
        uint256 roundDuration
    );
    event DefaultRecorded(address indexed member, address indexed committee);
    event CompletionRecorded(address indexed member, address indexed committee);

    /// @notice Create a new committee.
    /// @param name           Human readable name, e.g. "GIKI Hostel 7 Committee"
    /// @param token          ERC20 token used for payments (a stablecoin)
    /// @param contribution   Amount each member pays every round
    /// @param collateral     Deposit each member locks when joining
    /// @param maxMembers     Number of members = number of rounds
    /// @param roundDuration  Seconds per round (30 days in real life, ~2 minutes for the demo)
    function createCommittee(
        string calldata name,
        address token,
        uint256 contribution,
        uint256 collateral,
        uint256 maxMembers,
        uint256 roundDuration
    ) external returns (address) {
        // Deploy a brand-new committee contract
        Committee c = new Committee(
            name,
            token,
            contribution,
            collateral,
            maxMembers,
            roundDuration,
            msg.sender,
            address(this)
        );

        // Remember it
        allCommittees.push(address(c));
        isCommittee[address(c)] = true;

        emit CommitteeCreated(address(c), msg.sender, name, token, contribution, collateral, maxMembers, roundDuration);
        return address(c);
    }

    /// @notice Called by a committee when a member misses a payment.
    function recordDefault(address member) external {
        require(isCommittee[msg.sender], "Only committees");
        defaultCount[member] += 1;
        emit DefaultRecorded(member, msg.sender);
    }

    /// @notice Called by a committee at the end for each member who never defaulted.
    function recordCompletion(address member) external {
        require(isCommittee[msg.sender], "Only committees");
        completedCount[member] += 1;
        emit CompletionRecorded(member, msg.sender);
    }

    /// @notice Number of committees created so far.
    function committeeCount() external view returns (uint256) {
        return allCommittees.length;
    }

    /// @notice All committee addresses (fine for a hackathon-sized list).
    function getAllCommittees() external view returns (address[] memory) {
        return allCommittees;
    }

    /// @notice Reputation summary for one wallet.
    function getReputation(address member) external view returns (uint256 completed, uint256 defaults) {
        return (completedCount[member], defaultCount[member]);
    }
}
