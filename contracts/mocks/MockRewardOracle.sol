// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IRewardOracle} from "../interfaces/IRewardOracle.sol";

/// @notice Simple mock oracle returning a linear conversion using fixed numerator/denominator.
/// quote = paymentAmount * numerator / denominator
contract MockRewardOracle is IRewardOracle {
    uint256 public numerator;     // e.g., 2e18
    uint256 public denominator;   // e.g., 1e18

    constructor(uint256 _numerator, uint256 _denominator) {
        require(_denominator != 0, "den=0");
        numerator = _numerator;
        denominator = _denominator;
    }

    function setRate(uint256 _numerator, uint256 _denominator) external {
        require(_denominator != 0, "den=0");
        numerator = _numerator;
        denominator = _denominator;
    }

    function quote(address /*paymentToken*/, address /*rewardToken*/, uint256 paymentAmount) external view override returns (uint256 rewardAmount) {
        rewardAmount = (paymentAmount * numerator) / denominator;
    }
}



