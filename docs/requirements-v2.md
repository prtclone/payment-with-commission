# Payment and Commission Processor V2, Requirements and Architecture

## Scope

Upgrade the protocol to price all orders in USD while settling in a per-order token, support per-order multi-token reward schedules, and compute hierarchical referrer payouts using an on-chain registry managed by referrers.

## Requirements (v2)

### Functional

* Order creation (admin-only): Create an order with immutable parameters:
  * `orderId` (bytes32)
  * `priceUsd` (uint with 8 decimals, USD referenced)
  * `acceptedToken` (ERC-20 used for settlement)
  * `acceptedTokenOracle` (USD/token price oracle address) required unless `acceptedToken` is in the USD-stable allowlist
  * `referrerId` (bytes32 of the leaf referrer for this order)
  * `toleranceBps` and `maxOracleAge` (slippage/price freshness bounds)
  * `referralConfig`:
    * `rewardBps` (basis points of USD order price allocated to rewards)
    * `rewardTokens[]` (one or more ERC-20 payout tokens)
    * `tokenBps[]` (per-token share; sum to 10\_000)
    * `tokenOracles[]` (USD/token oracle per reward token; null for USD-stables)
* Payment: Payer settles the order in `acceptedToken`.
  * Contract computes expected `acceptedAmount` from USD price via oracle and validates within `toleranceBps` and `maxOracleAge`.
  * On mismatch of `orderId` or token, revert.
  * On success, mark order Paid, emit `OrderPaid(orderId)` and accounting events.
* Referral distribution:
  * Compute USD reward pool: `rewardsUsd = priceUsd * rewardBps / 10_000`.
  * Split into per-token pools via `tokenBps`, convert each pool USD→token amount via oracle.
  * Walk the referrer line from leaf `referrerId` up to the leader using the on-chain registry.
  * At each step, the child’s configured `childShareBps` (set by its parent) determines the child’s keep; the remainder flows upward; the leader receives any remainder.
  * Transfer payouts for each reward token to each referrer address.
  * If `referralConfig` is empty, route 100% of payment to treasury (no rewards).
* Treasury:
  * After rewards, send remaining `acceptedToken` to `treasury`.
  * If a reward token equals `acceptedToken`, net from received funds; otherwise, contract must hold sufficient balance of that token.
* Referrer registry (on-chain):
  * Register/update referrer nodes: `referrerId → account, parentId`.
  * Parent-managed child shares: parent sets `childShareBps[childId]` (0..10\_000).
  * Query lineage from a leaf to the leader; leaders have `parentId = 0x0`.
* Admin:
  * Manage treasury, USD-stable allowlist, oracle allowlist, order cancellations before payment, pausing, and rescue.
* Events:
  * `OrderCreated`, `OrderCancelled`, `OrderPaid(orderId, payer, acceptedToken, acceptedAmount)`
  * `RewardPaid(orderId, token, referrer, amount)`
  * `TreasuryPaid(orderId, token, amount)`
  * Registry events for auditability (node added, parent set, childShare set)

### Non-Functional

* Price integrity: Enforce `maxOracleAge` and `toleranceBps`. Use Chainlink-style USD feeds.
* Determinism: Reward sums per token must equal the token pool minus rounding remainders assigned to the leader.
* Safety: Reentrancy guard, SafeERC20, Ownable, Pausable; clear reverts; checks-effects-interactions.
* Gas: O(depth \+ tokens) per payment; cap maximum depth via registry policy.
* Observability: Rich events for reconciliation.

### Security

* Oracles: Only whitelisted feeds; stable allowlist treats 1 USD per token.
* Access control: Admin-only for orders and registry bootstrap; parent-only for child shares.
* Funds: Option to revert payment if any reward token balance is insufficient, to avoid underpayment; configurable later to accrue debts if needed.

## Architecture

### Contracts

* `Payment.sol` (extend/refactor): Order lifecycle, pricing checks, payment intake, reward computation, transfers, events.
* `ReferrerRegistry.sol` (new): Referrer graph with parent-managed child shares, lineage queries.
* `IPriceOracle.sol` (new)/`IRewardOracle.sol` (reuse): USD quote interface; adapters for Chainlink.
* Libraries: Math helpers for bps and scaling decimals.

### Storage (indicative)

`struct ReferralConfig {`

 `uint16 rewardBps;              // total rewards bps`

 `address[] rewardTokens;        // payout tokens`

 `uint16[] tokenBps;             // per-token splits`

 `address[] tokenOracles;        // USD/token`

`}`

`struct Order {`

 `bytes32 orderId;`

 `uint256 priceUsd;              // 8 decimals`

 `address acceptedToken;`

 `address acceptedTokenOracle;   // optional for USD-stables`

 `bytes32 referrerId;            // leaf`

 `uint16 toleranceBps;           // slippage check`

 `uint32 maxOracleAge;           // seconds`

 `ReferralConfig referral;       // optional`

 `uint8 status;                  // 0=Pending,1=Paid,2=Cancelled`

`}`

### Flows

* Create Order: admin → validate inputs and oracles → store `Order` → emit `OrderCreated`.
* Pay: user → approve/permit acceptedToken → call `pay(orderId, amount)` → compute expected amount via oracle → check token and slippage → transferFrom → distribute rewards per registry lineage → send remainder to treasury → mark Paid → emit events.
* Registry Maintenance: admin bootstraps leaders; referrers manage their child shares; lineage traversal at payment time.

## Implementation Plan

* contracts: Update `contracts/Payment.sol`, add `contracts/ReferrerRegistry.sol`, add/adapt `contracts/interfaces/IPriceOracle.sol` (or reuse `IRewardOracle.sol`), update mocks.
* scripts: Update `scripts/deploy.ts` and `scripts/deploy-local.ts` to deploy registry then payment and wire addresses.
* tests: Expand `test/Payment.test.ts` for orders, pricing, multi-token rewards, lineage splits, rounding to leader, insufficient reward token balance (revert), registry updates.

## Open Options (defaults chosen if not specified)

* Reward payout mode: immediate-only; revert if any reward token balance insufficient.
* USD decimals: 8 (Chainlink-style) with careful scaling for token decimals.
* USD-stable allowlist: `USDC`, `USDT` per-chain addresses (configurable).

