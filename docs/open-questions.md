Open Questions (v2 TRUU Rewards)

- Oracle semantics: is `quote(paymentToken, rewardToken, paymentAmount)` the correct signature, and who operates the oracle? SLA and update cadence?
- Decimal handling: we assume oracle returns reward amount already normalized for token decimals. If not, define normalization policy.
- Funding source for TRUU rewards: contract currently requires pre-funding with TRUU. Should the contract mint TRUU (if mintable) or pull from a rewards distributor instead?
- Failure mode when insufficient TRUU balance: we currently revert. Do we want partial payouts or buffer management?
- Legacy path: removed in v2. Confirm no integrations depend on it.
- Permit standards: maintain Permit2 only or add EIP-2612 support?
- Rate rounding policy: last-recipient gets remainder. Acceptable?
Open Questions (for Client Sign-Off)

Payment UX

1) How is `refId` formed? Expected format (string/bytes32), charset, and max length. Is it case-sensitive?
2) Can multiple payments use the same `refId` (e.g., partial payments, retries)? If yes, do we need idempotency/nonce semantics?

Token Scope

Resolved: Single fixed ERC‑20 token (e.g., USDC). The contract stores `paymentToken` and rejects any other token.
Open: Provide `paymentToken` address per network (local/testnet/mainnet) and confirm decimals.

Commission Policy

6) Is commission rate global (one `commissionBps`) or per-referrer override needed?
7) Rounding policy: in case of remainder, should excess favor treasury or referrer?
8) Desired default behavior when `refId` is missing/disabled: revert or route 100% to treasury?

Admin & Security

9) Who will own/admin the contract (Safe multisig address)? Any additional operator roles?
10) Do we require pausability? If paused, should payments revert?
11) Upgradability: immutable vs upgradeable proxy? If upgradeable, which pattern (UUPS)?

Integrations & Environments

12) Target testnet(s) for staging (Sepolia)? Mainnet timeline?
13) Event schema expectations for analytics/accounting? Any specific indexer integration?
14) Frontend flow for approvals/permits. Should we integrate EIP‑2612 or Permit2 for 1-tx UX?


