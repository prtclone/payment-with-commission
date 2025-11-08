// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Oracle interface to quote reward token amount for a given payment amount.
/// The oracle MUST return the reward token amount in smallest units for the provided
/// payment amount (also in smallest units). Any token decimal normalization must be
/// handled inside the oracle implementation.
interface IRewardOracle {
    function quote(address paymentToken, address rewardToken, uint256 paymentAmount) external view returns (uint256 rewardAmount);
}



