# Payment V2 Process Flow

## End-to-End Purchase and Rewards Flow

## Setup Phase (One-Time)

```mermaid
sequenceDiagram
    participant Admin
    participant Registry as ReferrerRegistry
    participant Payment as Payment Contract
    participant Oracle as Price Oracle

    Admin->>Registry: registerReferrer(leaderId, leaderAddress, 0x0)
    Note over Registry: Leader has parentId = 0x0
    Admin->>Registry: registerReferrer(childId, childAddress, leaderId)
    Admin->>Registry: registerReferrer(leafId, leafAddress, childId)
    Note over Registry: Build hierarchy: leaf → child → leader
    
    Admin->>Payment: setUsdStable(USDC, true)
    Admin->>Payment: setUsdStable(USDT, true)
    Admin->>Payment: setOracleAllowed(chainlinkFeed, true)
    
    Admin->>Payment: createOrder(orderId, params)
    Note over Payment: Store Order with:<br/>- priceUsd: $100 (1e10)<br/>- acceptedToken: USDC<br/>- referrerId: leafId<br/>- referralConfig: [TRUU: 50%, ETH: 50%]
```

## Purchase Flow

```mermaid
sequenceDiagram
    participant Payer
    participant Payment as Payment Contract
    participant Oracle as Price Oracle
    participant Registry as ReferrerRegistry
    participant USDC as USDC Token
    participant TRUU as TRUU Token
    participant ETH as ETH Token
    participant Treasury

    Note over Payer,Treasury: Order: $100 USD, 10% rewards (10 BPS = 1000)
    
    Payer->>Payment: pay(orderId, amount)
    
    Payment->>Payment: Validate order exists & status = Pending
    Payment->>Payment: Validate acceptedToken matches order
    
    Payment->>Oracle: getPrice(USDC)
    Oracle-->>Payment: price: 1e8 (1 USD), updatedAt: now
    
    Payment->>Payment: expectedAmount = (priceUsd * 10^6) / (1e8 * 10^8)
    Payment->>Payment: Validate amount within toleranceBps
    Payment->>Payment: Validate oracle age < maxOracleAge
    
    Payment->>USDC: transferFrom(payer, contract, amount)
    
    Note over Payment: Compute rewards:<br/>rewardsUsd = $100 * 1000 / 10000 = $10
    
    Payment->>Payment: For TRUU (50%): poolUsd = $10 * 5000 / 10000 = $5
    Payment->>Oracle: getPrice(TRUU)
    Oracle-->>Payment: price: 2e8 ($2), updatedAt: now
    Payment->>Payment: tokenAmount = ($5 * 10^6) / (2e8 * 10^8) = 2.5 TRUU
    
    Payment->>Payment: For ETH (50%): poolUsd = $10 * 5000 / 10000 = $5
    Payment->>Oracle: getPrice(ETH)
    Oracle-->>Payment: price: 3000e8 ($3000), updatedAt: now
    Payment->>Payment: tokenAmount = ($5 * 10^18) / (3000e8 * 10^8) = 0.00167 ETH
    
    Payment->>Registry: getLineage(leafId)
    Registry-->>Payment: [leafId, childId, leaderId]
    
    Note over Payment: Distribute TRUU (2.5 tokens total)
    Payment->>Payment: Start at leafId: 2.5 TRUU
    Payment->>Registry: getChildShare(leafId)
    Registry-->>Payment: childShareBps = 3000 (30%)
    Payment->>Payment: leaf keeps: 2.5 * 30% = 0.75 TRUU
    Payment->>Payment: remainder to child: 1.75 TRUU
    
    Payment->>Payment: At childId: 1.75 TRUU
    Payment->>Registry: getChildShare(childId)
    Registry-->>Payment: childShareBps = 5000 (50%)
    Payment->>Payment: child keeps: 1.75 * 50% = 0.875 TRUU
    Payment->>Payment: remainder to leader: 0.875 TRUU
    
    Payment->>Payment: Leader receives: 0.875 TRUU
    
    Payment->>TRUU: transfer(leafAddress, 0.75)
    Payment->>TRUU: transfer(childAddress, 0.875)
    Payment->>TRUU: transfer(leaderAddress, 0.875)
    
    Note over Payment: Distribute ETH (0.00167 ETH total)
    Payment->>Payment: Same hierarchical split applied
    Payment->>ETH: transfer(leafAddress, 0.0005)
    Payment->>ETH: transfer(childAddress, 0.000585)
    Payment->>ETH: transfer(leaderAddress, 0.000585)
    
    Payment->>USDC: transfer(treasury, remaining USDC)
    Note over Payment: Remaining = $100 - $10 = $90 USDC
    
    Payment->>Payment: Mark order status = Paid
    Payment-->>Payer: Emit OrderPaid, RewardPaid, TreasuryPaid events
```

## Detailed Reward Distribution Algorithm

```mermaid
flowchart TD
    Start([Start Distribution]) --> Compute[Compute rewardsUsd = priceUsd * rewardBps / 10_000]
    Compute --> ForEachToken{For each reward token}
    ForEachToken --> ComputePool[Compute poolUsd = rewardsUsd * tokenBps[i] / 10_000]
    ComputePool --> GetOraclePrice[Get USD price from oracle]
    GetOraclePrice --> ConvertToToken[Convert: tokenAmount = poolUsd * 10^decimals / oraclePrice * 10^8]
    ConvertToToken --> GetLineage[Get referrer lineage from registry]
    GetLineage --> InitPool[Initialize: currentPool = tokenAmount]
    InitPool --> WalkLineage{Walk lineage bottom-up}
    WalkLineage --> GetChildShare[Get childShareBps for current level]
    GetChildShare --> CalculateKeep[childKeep = currentPool * childShareBps / 10_000]
    CalculateKeep --> TransferChild[Transfer childKeep to child referrer]
    TransferChild --> UpdatePool[currentPool = currentPool - childKeep]
    UpdatePool --> HasParent{Has parent?}
    HasParent -->|Yes| WalkLineage
    HasParent -->|No| TransferLeader[Transfer remainder to leader]
    TransferLeader --> MoreTokens{More reward tokens?}
    MoreTokens -->|Yes| ForEachToken
    MoreTokens -->|No| End([End Distribution])
    
    style Start fill:#4a90e2
    style End fill:#50c878
    style TransferChild fill:#f39c12
    style TransferLeader fill:#f39c12
```

## Edge Cases and Special Flows

### Empty Referral Config
```mermaid
flowchart LR
    A[Order with empty referralConfig] --> B[rewardsUsd = 0]
    B --> C[Skip reward distribution]
    C --> D[100% payment to treasury]
    
    style A fill:#e74c3c
    style D fill:#50c878
```

### Reward Token Equals Accepted Token
```mermaid
flowchart LR
    A[acceptedToken = rewardToken] --> B[Net from received funds]
    B --> C[No separate balance check needed]
    
    style A fill:#f39c12
    style C fill:#50c878
```

### Insufficient Reward Token Balance
```mermaid
flowchart LR
    A[Check reward token balance] --> B{Balance >= required?}
    B -->|No| C[Revert payment]
    B -->|Yes| D[Proceed with distribution]
    
    style C fill:#e74c3c
    style D fill:#50c878
```

### Oracle Validation Failure
```mermaid
flowchart LR
    A[Fetch oracle price] --> B{Oracle age < maxOracleAge?}
    B -->|No| C[Revert: Stale price]
    B -->|Yes| D{Amount within toleranceBps?}
    D -->|No| E[Revert: Slippage exceeded]
    D -->|Yes| F[Proceed with payment]
    
    style C fill:#e74c3c
    style E fill:#e74c3c
    style F fill:#50c878
```

## Event Emission Sequence

```
1. OrderCreated(orderId, priceUsd, acceptedToken, referrerId)
2. OrderPaid(orderId, payer, acceptedToken, acceptedAmount)
3. RewardPaid(orderId, token, referrer, amount) [multiple]
4. TreasuryPaid(orderId, token, amount)
```

## Gas Optimization Considerations

- **Lineage Caching**: Registry caches lineage paths to avoid repeated lookups
- **Batch Transfers**: Consider batching multiple token transfers if gas allows
- **Depth Limits**: Registry may enforce maximum hierarchy depth to prevent gas issues
- **Oracle Caching**: Cache oracle prices within transaction to avoid duplicate calls

