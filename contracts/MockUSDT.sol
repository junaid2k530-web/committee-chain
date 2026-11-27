// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title MockUSDT
/// @notice Fake stablecoin for the Fuji testnet demo. Anyone can mint to themselves.
///         NEVER deploy this to mainnet.
contract MockUSDT is ERC20 {
    constructor() ERC20("Mock Tether", "mUSDT") {}

    /// @notice USDT uses 6 decimals, so 1 mUSDT = 1_000_000 units
    function decimals() public pure override returns (uint8) {
        return 6;
    }

    /// @notice Free test money: mint up to 10,000 mUSDT per call to yourself
    function faucet(uint256 amount) external {
        require(amount <= 10_000 * 10 ** 6, "Max 10,000 per call");
        _mint(msg.sender, amount);
    }
}
