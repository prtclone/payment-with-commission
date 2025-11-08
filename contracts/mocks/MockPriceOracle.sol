// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IPriceOracle} from "../interfaces/IPriceOracle.sol";

/// @notice Mock price oracle for testing
/// @dev Allows setting prices and timestamps for different tokens
contract MockPriceOracle is IPriceOracle {
    struct PriceData {
        uint256 priceUsd; // 8 decimals
        uint256 updatedAt;
    }

    mapping(address => PriceData) public prices;
    uint256 public constant PRICE_DECIMALS = 8;

    /// @notice Set price for a token
    /// @param token The token address
    /// @param priceUsd The price in USD with 8 decimals
    /// @param updatedAt The timestamp (0 = current block timestamp)
    function setPrice(address token, uint256 priceUsd, uint256 updatedAt) external {
        prices[token] = PriceData({
            priceUsd: priceUsd,
            updatedAt: updatedAt == 0 ? block.timestamp : updatedAt
        });
    }

    /// @notice Get the latest price data for a token
    function getPrice(address token) external view override returns (
        uint256 priceUsd,
        uint256 decimals,
        uint256 updatedAt
    ) {
        PriceData memory data = prices[token];
        require(data.priceUsd > 0, "price not set");
        return (data.priceUsd, PRICE_DECIMALS, data.updatedAt);
    }
}

