// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IPriceOracle
/// @notice Interface for USD price oracles (Chainlink-compatible)
interface IPriceOracle {
    /// @notice Get the latest price data for a token
    /// @param token The token address to get price for
    /// @return priceUsd The price in USD with 8 decimals (e.g., 1e8 = $1.00)
    /// @return decimals The number of decimals for the price (typically 8)
    /// @return updatedAt The timestamp when the price was last updated
    function getPrice(address token) external view returns (
        uint256 priceUsd,
        uint256 decimals,
        uint256 updatedAt
    );
}

