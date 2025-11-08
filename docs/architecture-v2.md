# Payment V2 Architecture

## System Overview

The Payment V2 system consists of three main contracts working together to process order-based payments with USD pricing, multi-token rewards, and hierarchical referrer distribution.

## Architecture Diagram

```mermaid
graph TB
    subgraph "External Actors"
        Admin[Admin/Owner]
        Payer[Payer]
        Referrers[Referrers]
        Treasury[Treasury]
    end

    subgraph "Core Contracts"
        Payment[Payment.sol<br/>Order Management<br/>Payment Processing<br/>Reward Distribution]
        Registry[ReferrerRegistry.sol<br/>Referrer Graph<br/>Lineage Traversal<br/>Child Share Management]
    end

    subgraph "Oracle Infrastructure"
        PriceOracle[IPriceOracle<br/>USD/Token Pricing]
        Chainlink[Chainlink AggregatorV3<br/>Price Feeds]
    end

    subgraph "Token Infrastructure"
        AcceptedToken[Accepted Token<br/>ERC-20]
        RewardTokens[Reward Tokens<br/>ERC-20 Array]
    end

    Admin -->|createOrder<br/>cancelOrder<br/>manage allowlists| Payment
    Admin -->|registerReferrers<br/>bootstrap leaders| Registry
    Payer -->|pay<br/>payPermit2| Payment
    Referrers -->|setChildShare| Registry
    
    Payment -->|query lineage<br/>get referrer info| Registry
    Payment -->|getPrice<br/>validate age| PriceOracle
    PriceOracle -->|latestRoundData| Chainlink
    Payment -->|transferFrom| AcceptedToken
    Payment -->|transfer rewards| RewardTokens
    Payment -->|transfer remainder| Treasury
    Payment -->|distribute rewards| Referrers

    style Payment fill:#4a90e2,stroke:#2c5aa0,color:#fff
    style Registry fill:#50c878,stroke:#2d7a4e,color:#fff
    style PriceOracle fill:#f39c12,stroke:#b9770e,color:#fff
```

## Contract Responsibilities

### Payment.sol
- **Order Lifecycle**: Create, cancel, and track order status
- **Payment Processing**: Accept payments in order's `acceptedToken`
- **USD Pricing**: Validate payment amounts against USD price via oracle
- **Reward Computation**: Calculate multi-token reward pools from USD order price
- **Distribution Orchestration**: Coordinate reward distribution via registry
- **Treasury Management**: Route remaining funds to treasury

### ReferrerRegistry.sol
- **Referrer Graph**: Store referrer nodes (ID → account, parentId)
- **Hierarchy Management**: Maintain parent-child relationships
- **Child Share Configuration**: Allow parents to set child retention percentages
- **Lineage Traversal**: Provide path from leaf referrer to leader
- **Access Control**: Admin bootstrap, parent-managed child shares

### IPriceOracle Interface
- **Price Queries**: Return USD price for tokens (8 decimals)
- **Freshness**: Provide timestamp for age validation
- **Standardization**: Chainlink-compatible interface

## Data Flow

### Order Creation Flow
```
Admin → Payment.createOrder()
  ├─ Validate inputs (oracles, tokenBps sum, etc.)
  ├─ Store Order struct
  └─ Emit OrderCreated
```

### Payment Flow
```
Payer → Payment.pay(orderId, amount)
  ├─ Validate order (exists, status=Pending, token matches)
  ├─ Fetch oracle price for acceptedToken
  ├─ Validate amount within toleranceBps
  ├─ Validate oracle age < maxOracleAge
  ├─ Transfer acceptedToken from payer
  ├─ Compute rewardsUsd = priceUsd * rewardBps / 10_000
  ├─ For each reward token:
  │   ├─ Compute poolUsd = rewardsUsd * tokenBps[i] / 10_000
  │   └─ Convert USD→token via oracle
  ├─ Query registry for referrer lineage
  ├─ Distribute rewards hierarchically
  ├─ Send remainder to treasury
  ├─ Mark order as Paid
  └─ Emit events (OrderPaid, RewardPaid, TreasuryPaid)
```

### Reward Distribution Flow
```
Payment._distributeRewards()
  ├─ Get lineage: Registry.getLineage(leafReferrerId)
  │   └─ Returns: [leaf, parent, grandparent, ..., leader]
  ├─ For each reward token:
  │   ├─ Start with full token pool
  │   ├─ Walk lineage bottom-up:
  │   │   ├─ At each level: child keeps childShareBps%
  │   │   └─ Remainder flows to parent
  │   └─ Leader receives final remainder
  └─ Transfer tokens to each referrer address
```

## Storage Structure

### Order Storage
```solidity
mapping(bytes32 => Order) public orders;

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
```

### Referral Configuration
```solidity
struct ReferralConfig {
    uint16 rewardBps;              // total rewards bps
    address[] rewardTokens;        // payout tokens
    uint16[] tokenBps;             // per-token splits (sum to 10_000)
    address[] tokenOracles;        // USD/token oracles
}
```

### Registry Storage
```solidity
mapping(bytes32 => ReferrerNode) public referrers;
mapping(bytes32 => mapping(bytes32 => uint16)) public childShareBps;

struct ReferrerNode {
    address account;
    bytes32 parentId;             // 0x0 for leaders
}
```

## Access Control

- **Admin/Owner**: Order creation, cancellation, allowlist management, registry bootstrap
- **Parent Referrers**: Set child share percentages for their children
- **Public**: Payment execution (anyone can pay an order)

## Security Boundaries

1. **Oracle Validation**: Only whitelisted oracles, age checks, slippage tolerance
2. **Order Integrity**: Immutable order parameters, status checks prevent reuse
3. **Referrer Hierarchy**: Parent-only child share management, cycle prevention
4. **Token Safety**: SafeERC20, reentrancy guards, balance checks before distribution

