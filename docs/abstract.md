Commission Payments – Abstract (UX, Data Flow, On-Chain Tx)

Context

We need a Solidity commission contract on Ethereum that accepts an ERC‑20 token for purchases, forwards 100% of the payment to the Knowd treasury (multisig), and pays out a reward in a separate token (TRUU) to provided referrers. The reward amount is derived by converting a per-transaction commission-equivalent portion of the payment amount via an oracle. The frontend presents a payment option similar to BCF: user selects the token and completes payment on-chain.

User Experience

1. User checks out in the app, chooses e.g. “Pay by token (commission-enabled)”.
2. App shows a single-call flow: approve/permit the fixed `paymentToken`, then call the contract with the `refId` and `amount`.
3. Transaction mines; funds are split automatically between the referrer and the treasury.
4. App confirms payment and shows on-chain receipt details.

Data Flow

- Inputs: `amount`, `commissionBps`, `referrers[]` (addresses).
- Call: `payWithReward(amount, commissionBps, referrers)` pulls funds of the configured `paymentToken` via `transferFrom` or via Permit2.
- Conversion: compute `commissionEquivalent = amount * commissionBps / 10_000` (in payment token units), then `rewardAmount = oracle.quote(paymentToken, rewardToken, commissionEquivalent)`.
- Transfers: send 100% of payment to `treasury`; split `rewardAmount` in TRUU equally across `referrers`.
- Events emitted for indexing/reconciliation.



On-Chain Transactions

- Primary entrypoint: `pay(refId, amount)` or variants supporting `permit` for the fixed `paymentToken`.
- Admin operations: set/update treasury, set global commission BPS, set/update fixed `paymentToken`, add/update/remove/enable/disable referrer addresses by reference ID.
- Safety: use SafeERC20, ReentrancyGuard, access control via Ownable/roles, pausable emergency stop, rescue of stuck tokens.

Sign-Off Criteria

- Provide the `paymentToken` address per network (local/testnet/mainnet).
- Confirm global commission BPS policy and rounding behavior for reward distribution (last-recipient gets remainder to avoid dust).
- Confirm behavior for missing/disabled `refId` in legacy path (send 100% to treasury, no reward).


