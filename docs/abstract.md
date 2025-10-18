Commission Payments – Abstract (UX, Data Flow, On-Chain Tx)

Context

We need a Solidity commission contract on Ethereum that accepts an ERC‑20 token for purchases, takes a reference ID per payment, and automatically forwards funds between the referrer (looked up by the reference ID) and the Knowd treasury (multisig). The frontend presents a payment option similar to BCF: user selects the token and provides a reference ID originating from the e‑commerce flow, then completes payment on-chain.

User Experience

1. User checks out in the app, chooses e.g. “Pay by token (commission-enabled)”.
2. App shows a single-call flow: approve/permit the fixed `paymentToken`, then call the contract with the `refId` and `amount`.
3. Transaction mines; funds are split automatically between the referrer and the treasury.
4. App confirms payment and shows on-chain receipt details.

Data Flow

- Inputs: `refId`, `amount` (frontend already knows price → `amount`).
- Call: `pay(refId, amount)` pulls funds of the configured `paymentToken` via `transferFrom` (user must `approve` first) or via `permit` when supported.
- Contract resolves `referrer = referrers[refId]` (must be enabled).
- Split: `commissionAmount = amount * commissionBps / 10_000`, `treasuryAmount = amount - commissionAmount`.
- Transfers: send `commissionAmount` to `referrer`, `treasuryAmount` to `treasury`.
- Events emitted for indexing/reconciliation.



On-Chain Transactions

- Primary entrypoint: `pay(refId, amount)` or variants supporting `permit` for the fixed `paymentToken`.
- Admin operations: set/update treasury, set global commission BPS, set/update fixed `paymentToken`, add/update/remove/enable/disable referrer addresses by reference ID.
- Safety: use SafeERC20, ReentrancyGuard, access control via Ownable/roles, pausable emergency stop, rescue of stuck tokens.

Sign-Off Criteria

- Provide the `paymentToken` address per network (local/testnet/mainnet).
- Confirm global commission BPS policy and rounding behavior.
- Confirm behavior for missing/disabled `refId` (reject vs send 100% to treasury).


