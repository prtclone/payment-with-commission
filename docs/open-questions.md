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


