// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IAllowanceTransfer} from "./interfaces/IAllowanceTransfer.sol";
import {IPriceOracle} from "./interfaces/IPriceOracle.sol";
import {ReferrerRegistry} from "./ReferrerRegistry.sol";

/// @title Payment
/// @notice Order-based payment processor with USD pricing and hierarchical referrer rewards
contract Payment is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ============ Structs ============

    struct ReferralConfig {
        uint16 rewardBps;              // total rewards bps
        address[] rewardTokens;        // payout tokens
        uint16[] tokenBps;            // per-token splits (sum to 10_000)
        address[] tokenOracles;       // USD/token oracles (address(0) for USD-stables)
    }

    struct Order {
        bytes32 orderId;
        uint256 priceUsd;              // 8 decimals
        address acceptedToken;
        address acceptedTokenOracle;   // optional for USD-stables
        bytes32 referrerId;            // leaf referrer
        uint16 toleranceBps;           // slippage tolerance
        uint32 maxOracleAge;           // seconds
        ReferralConfig referral;       // reward configuration
        uint8 status;                  // 0=Pending, 1=Paid, 2=Cancelled
    }

    // ============ Storage ============

    address public treasury;
    address public referrerRegistry;
    mapping(bytes32 => Order) public orders;
    mapping(address => bool) public usdStableAllowlist;
    mapping(address => bool) public oracleAllowlist;

    // ============ Constants ============

    uint256 public constant USD_DECIMALS = 8;
    uint256 public constant BPS_MAX = 10_000;

    // ============ Events ============

    event OrderCreated(
        bytes32 indexed orderId,
        uint256 priceUsd,
        address acceptedToken,
        bytes32 referrerId
    );
    event OrderCancelled(bytes32 indexed orderId);
    event OrderPaid(
        bytes32 indexed orderId,
        address indexed payer,
        address acceptedToken,
        uint256 acceptedAmount
    );
    event RewardPaid(
        bytes32 indexed orderId,
        address indexed token,
        address indexed referrer,
        uint256 amount
    );
    event TreasuryPaid(
        bytes32 indexed orderId,
        address indexed token,
        uint256 amount
    );
    event TreasurySet(address indexed treasury);
    event ReferrerRegistrySet(address indexed registry);
    event UsdStableSet(address indexed token, bool allowed);
    event OracleAllowedSet(address indexed oracle, bool allowed);

    // ============ Constructor ============

    constructor(
        address _owner,
        address _treasury,
        address _referrerRegistry
    ) Ownable(_owner) {
        require(_treasury != address(0), "treasury=0");
        require(_referrerRegistry != address(0), "registry=0");
        treasury = _treasury;
        referrerRegistry = _referrerRegistry;
        emit TreasurySet(_treasury);
        emit ReferrerRegistrySet(_referrerRegistry);
    }

    // ============ Admin Functions ============

    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "treasury=0");
        treasury = _treasury;
        emit TreasurySet(_treasury);
    }

    function setReferrerRegistry(address _registry) external onlyOwner {
        require(_registry != address(0), "registry=0");
        referrerRegistry = _registry;
        emit ReferrerRegistrySet(_registry);
    }

    function setUsdStable(address token, bool allowed) external onlyOwner {
        require(token != address(0), "token=0");
        usdStableAllowlist[token] = allowed;
        emit UsdStableSet(token, allowed);
    }

    function setOracleAllowed(address oracle, bool allowed) external onlyOwner {
        require(oracle != address(0), "oracle=0");
        oracleAllowlist[oracle] = allowed;
        emit OracleAllowedSet(oracle, allowed);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function rescueTokens(address token, uint256 amount) external onlyOwner {
        IERC20(token).safeTransfer(treasury, amount);
    }

    // ============ Order Management ============

    /// @notice Create a new order (admin-only)
    /// @param orderId Unique order identifier
    /// @param priceUsd Order price in USD (8 decimals)
    /// @param acceptedToken ERC-20 token for payment
    /// @param acceptedTokenOracle Oracle for acceptedToken (address(0) if USD-stable)
    /// @param referrerId Leaf referrer ID
    /// @param toleranceBps Slippage tolerance in basis points
    /// @param maxOracleAge Maximum oracle age in seconds
    /// @param referral Reward configuration
    function createOrder(
        bytes32 orderId,
        uint256 priceUsd,
        address acceptedToken,
        address acceptedTokenOracle,
        bytes32 referrerId,
        uint16 toleranceBps,
        uint32 maxOracleAge,
        ReferralConfig calldata referral
    ) external onlyOwner {
        require(orderId != bytes32(0), "orderId=0");
        require(orders[orderId].orderId == bytes32(0), "exists");
        require(priceUsd > 0, "price=0");
        require(acceptedToken != address(0), "token=0");
        require(toleranceBps <= BPS_MAX, "tolerance>10000");
        require(maxOracleAge > 0, "age=0");

        // Validate acceptedToken oracle
        if (usdStableAllowlist[acceptedToken]) {
            require(acceptedTokenOracle == address(0), "stable no oracle");
        } else {
            require(acceptedTokenOracle != address(0), "oracle required");
            require(oracleAllowlist[acceptedTokenOracle], "oracle not allowed");
        }

        // Validate referral config if provided
        if (referral.rewardBps > 0) {
            require(referral.rewardBps <= BPS_MAX, "rewardBps>10000");
            require(referral.rewardTokens.length > 0, "no tokens");
            require(
                referral.rewardTokens.length == referral.tokenBps.length,
                "tokenBps length"
            );
            require(
                referral.rewardTokens.length == referral.tokenOracles.length,
                "oracles length"
            );

            uint256 tokenBpsSum = 0;
            for (uint256 i = 0; i < referral.tokenBps.length; i++) {
                require(referral.rewardTokens[i] != address(0), "token=0");
                tokenBpsSum += referral.tokenBps[i];

                // Validate oracle for each reward token
                if (usdStableAllowlist[referral.rewardTokens[i]]) {
                    require(referral.tokenOracles[i] == address(0), "stable no oracle");
                } else {
                    require(referral.tokenOracles[i] != address(0), "oracle required");
                    require(oracleAllowlist[referral.tokenOracles[i]], "oracle not allowed");
                }
            }
            require(tokenBpsSum == BPS_MAX, "tokenBps sum");
        }

        // Validate referrer exists
        (address referrerAccount, ) = ReferrerRegistry(referrerRegistry).getReferrer(referrerId);
        require(referrerAccount != address(0), "referrer missing");

        orders[orderId] = Order({
            orderId: orderId,
            priceUsd: priceUsd,
            acceptedToken: acceptedToken,
            acceptedTokenOracle: acceptedTokenOracle,
            referrerId: referrerId,
            toleranceBps: toleranceBps,
            maxOracleAge: maxOracleAge,
            referral: ReferralConfig({
                rewardBps: referral.rewardBps,
                rewardTokens: referral.rewardTokens,
                tokenBps: referral.tokenBps,
                tokenOracles: referral.tokenOracles
            }),
            status: 0 // Pending
        });

        emit OrderCreated(orderId, priceUsd, acceptedToken, referrerId);
    }

    /// @notice Cancel an order (admin-only)
    /// @param orderId Order identifier
    function cancelOrder(bytes32 orderId) external onlyOwner {
        Order storage order = orders[orderId];
        require(order.orderId != bytes32(0), "not found");
        require(order.status == 0, "not pending");
        order.status = 2; // Cancelled
        emit OrderCancelled(orderId);
    }

    /// @notice Get order details
    /// @param orderId Order identifier
    /// @return order Order struct
    function getOrder(bytes32 orderId) external view returns (Order memory order) {
        order = orders[orderId];
        require(order.orderId != bytes32(0), "not found");
    }

    // ============ Payment Functions ============

    /// @notice Pay an order
    /// @param orderId Order identifier
    /// @param amount Amount of acceptedToken to pay
    function pay(bytes32 orderId, uint256 amount) external nonReentrant whenNotPaused {
        Order storage order = orders[orderId];
        require(order.orderId != bytes32(0), "not found");
        require(order.status == 0, "not pending");
        require(amount > 0, "amount=0");

        // Validate and compute expected amount
        uint256 expectedAmount = _computeExpectedAmount(
            order.priceUsd,
            order.acceptedToken,
            order.acceptedTokenOracle,
            order.maxOracleAge
        );

        // Validate amount within tolerance
        uint256 minAmount = (expectedAmount * (BPS_MAX - order.toleranceBps)) / BPS_MAX;
        uint256 maxAmount = (expectedAmount * (BPS_MAX + order.toleranceBps)) / BPS_MAX;
        require(amount >= minAmount && amount <= maxAmount, "slippage");

        // Transfer accepted token
        IERC20(order.acceptedToken).safeTransferFrom(msg.sender, address(this), amount);

        // Distribute rewards
        if (order.referral.rewardBps > 0) {
            _distributeRewards(orderId, order.priceUsd, order.referral, order.acceptedToken, amount);
        }

        // Send remainder to treasury
        uint256 treasuryAmount = IERC20(order.acceptedToken).balanceOf(address(this));
        if (treasuryAmount > 0) {
            IERC20(order.acceptedToken).safeTransfer(treasury, treasuryAmount);
            emit TreasuryPaid(orderId, order.acceptedToken, treasuryAmount);
        }

        // Mark as paid
        order.status = 1; // Paid
        emit OrderPaid(orderId, msg.sender, order.acceptedToken, amount);
    }

    /// @notice Pay an order using Permit2
    /// @param orderId Order identifier
    /// @param amount Amount of acceptedToken to pay
    /// @param permit Permit2 permit data
    function payPermit2(
        bytes32 orderId,
        uint256 amount,
        IAllowanceTransfer.PermitSingle calldata permit,
        bytes calldata /* signature */
    ) external nonReentrant whenNotPaused {
        Order storage order = orders[orderId];
        require(order.orderId != bytes32(0), "not found");
        require(order.status == 0, "not pending");
        require(amount > 0, "amount=0");
        require(permit.permitted.token == order.acceptedToken, "wrong token");
        require(permit.permitted.amount >= amount, "permit<amount");

        // Validate and compute expected amount
        uint256 expectedAmount = _computeExpectedAmount(
            order.priceUsd,
            order.acceptedToken,
            order.acceptedTokenOracle,
            order.maxOracleAge
        );

        // Validate amount within tolerance
        uint256 minAmount = (expectedAmount * (BPS_MAX - order.toleranceBps)) / BPS_MAX;
        uint256 maxAmount = (expectedAmount * (BPS_MAX + order.toleranceBps)) / BPS_MAX;
        require(amount >= minAmount && amount <= maxAmount, "slippage");

        // Collect tokens via Permit2
        // Note: Permit2 address should be set via admin if needed
        // For now, we'll require the caller to have approved this contract
        IERC20(order.acceptedToken).safeTransferFrom(msg.sender, address(this), amount);

        // Distribute rewards
        if (order.referral.rewardBps > 0) {
            _distributeRewards(orderId, order.priceUsd, order.referral, order.acceptedToken, amount);
        }

        // Send remainder to treasury
        uint256 treasuryAmount = IERC20(order.acceptedToken).balanceOf(address(this));
        if (treasuryAmount > 0) {
            IERC20(order.acceptedToken).safeTransfer(treasury, treasuryAmount);
            emit TreasuryPaid(orderId, order.acceptedToken, treasuryAmount);
        }

        // Mark as paid
        order.status = 1; // Paid
        emit OrderPaid(orderId, msg.sender, order.acceptedToken, amount);
    }

    // ============ Internal Functions ============

    /// @notice Compute expected payment amount from USD price
    function _computeExpectedAmount(
        uint256 priceUsd,
        address token,
        address tokenOracle,
        uint32 maxOracleAge
    ) internal view returns (uint256) {
        uint256 tokenDecimals = 10 ** IERC20Metadata(token).decimals();

        // For USD-stables, assume 1:1
        if (usdStableAllowlist[token]) {
            return (priceUsd * tokenDecimals) / (10 ** USD_DECIMALS);
        }

        // Get price from oracle
        require(tokenOracle != address(0), "oracle required");
        require(oracleAllowlist[tokenOracle], "oracle not allowed");

        (uint256 priceUsdFromOracle, , uint256 updatedAt) = IPriceOracle(tokenOracle).getPrice(token);
        require(block.timestamp - updatedAt <= maxOracleAge, "stale price");

        // Convert: expectedAmount = (priceUsd * 10^tokenDecimals) / (oraclePrice * 10^8)
        return (priceUsd * tokenDecimals) / (priceUsdFromOracle);
    }

    /// @notice Distribute rewards hierarchically
    function _distributeRewards(
        bytes32 orderId,
        uint256 priceUsd,
        ReferralConfig memory referral,
        address acceptedToken,
        uint256 /* acceptedAmount */
    ) internal {
        // Compute total rewards in USD
        uint256 rewardsUsd = (priceUsd * referral.rewardBps) / BPS_MAX;

        // Get referrer lineage
        Order storage order = orders[orderId];
        bytes32[] memory lineage = ReferrerRegistry(referrerRegistry).getLineage(
            order.referrerId
        );
        require(lineage.length > 0, "no lineage");

        // Process each reward token
        uint256 tokenCount = referral.rewardTokens.length;
        for (uint256 i = 0; i < tokenCount; i++) {
            _distributeSingleTokenReward(
                orderId,
                rewardsUsd,
                referral.rewardTokens[i],
                referral.tokenBps[i],
                referral.tokenOracles[i],
                order.maxOracleAge,
                acceptedToken,
                lineage
            );
        }
    }

    /// @notice Distribute reward for a single token
    function _distributeSingleTokenReward(
        bytes32 orderId,
        uint256 rewardsUsd,
        address rewardToken,
        uint16 tokenBps,
        address tokenOracle,
        uint32 maxOracleAge,
        address acceptedToken,
        bytes32[] memory lineage
    ) internal {
        // Compute token pool in USD
        uint256 poolUsd = (rewardsUsd * tokenBps) / BPS_MAX;

        // Convert USD to token amount
        uint256 tokenAmount = _convertUsdToToken(
            poolUsd,
            rewardToken,
            tokenOracle,
            maxOracleAge
        );

        // Handle case where reward token equals accepted token
        if (rewardToken != acceptedToken) {
            // Must have sufficient balance
            uint256 balance = IERC20(rewardToken).balanceOf(address(this));
            require(balance >= tokenAmount, "insufficient reward");
        }

        // Distribute hierarchically
        _distributeTokenHierarchically(
            orderId,
            rewardToken,
            tokenAmount,
            lineage
        );
    }

    /// @notice Convert USD amount to token amount
    function _convertUsdToToken(
        uint256 usdAmount,
        address token,
        address tokenOracle,
        uint32 maxOracleAge
    ) internal view returns (uint256) {
        uint256 tokenDecimals = 10 ** IERC20Metadata(token).decimals();

        // For USD-stables, assume 1:1
        if (usdStableAllowlist[token]) {
            return (usdAmount * tokenDecimals) / (10 ** USD_DECIMALS);
        }

        // Get price from oracle
        require(tokenOracle != address(0), "oracle required");
        require(oracleAllowlist[tokenOracle], "oracle not allowed");

        (uint256 priceUsd, , uint256 updatedAt) = IPriceOracle(tokenOracle).getPrice(token);
        require(block.timestamp - updatedAt <= maxOracleAge, "stale price");

        // Convert: tokenAmount = (usdAmount * 10^tokenDecimals) / (oraclePrice * 10^8)
        return (usdAmount * tokenDecimals) / priceUsd;
    }

    /// @notice Distribute a token amount hierarchically through referrer lineage
    function _distributeTokenHierarchically(
        bytes32 orderId,
        address token,
        uint256 totalAmount,
        bytes32[] memory lineage
    ) internal {
        if (totalAmount == 0) return;

        // Get addresses for all referrers in lineage
        address[] memory referrerAddresses = new address[](lineage.length);
        for (uint256 i = 0; i < lineage.length; i++) {
            (address account, ) = ReferrerRegistry(referrerRegistry).getReferrer(lineage[i]);
            referrerAddresses[i] = account;
        }

        // Walk lineage bottom-up, distributing amounts
        // Start from leaf (index 0) and work up to leader (last index)
        uint256 remaining = totalAmount;
        uint256[] memory amounts = new uint256[](lineage.length);

        for (uint256 i = 0; i < lineage.length; i++) {
            bytes32 currentId = lineage[i];

            if (i == lineage.length - 1) {
                // Leader gets remainder
                amounts[i] = remaining;
                break;
            }

            // Get parent ID
            bytes32 parentId = lineage[i + 1];

            // Get child share percentage
            uint16 childShareBps = ReferrerRegistry(referrerRegistry).getChildShare(
                parentId,
                currentId
            );

            // Child keeps their share, remainder flows up
            uint256 childKeep = (remaining * childShareBps) / BPS_MAX;
            amounts[i] = childKeep;
            remaining -= childKeep;
        }

        // Transfer tokens to each referrer
        IERC20 tokenContract = IERC20(token);
        for (uint256 i = 0; i < lineage.length; i++) {
            if (amounts[i] > 0) {
                tokenContract.safeTransfer(referrerAddresses[i], amounts[i]);
                emit RewardPaid(orderId, token, referrerAddresses[i], amounts[i]);
            }
        }
    }
}
