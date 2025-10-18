Requirements

Functional

- Accept ERC‑20 token payments with a `refId` and split funds automatically.
- Maintain mapping: `refId -> {referrerAddress, enabled}` with add/update/enable/disable/remove.
- Set treasury address (Knowd multisig) and update it.
- Set global commission rate in basis points (`commissionBps`, e.g., 1000 = 10%).
- Set a single fixed `paymentToken` address (e.g., USDC). Attempts to pay with any other token MUST revert.
- Payment entrypoint: `pay(refId, amount)` supporting approval or permit variants for the fixed `paymentToken`.
- Emit events: `PaymentProcessed`, `CommissionPaid`, `TreasuryPaid`, and admin change events.
- Admin-only maintenance endpoints and pausable emergency stop.
- Rescue mistakenly sent tokens by owner to treasury.

Non-Functional

- Gas-efficient and simple; avoid unnecessary storage writes.
- Basis points arithmetic with explicit rounding policy (floor to treasury by default).
- Clear revert reasons; guarded external calls; checks-effects-interactions.
- Compatibility with major wallets; consider EIP‑2612 and/or Permit2 for UX.
- Deployed to local, testnet, mainnet with reproducible Hardhat scripts.
- Token decimals handled per `paymentToken` metadata; amounts are passed in token units.

Security

- Use OpenZeppelin `SafeERC20`, `ReentrancyGuard`, `Ownable` (or AccessControl).
- Input validation: nonzero addresses, nonempty `refId`, token must equal stored `paymentToken`.
- Reentrancy-safe transfers, no untrusted external calls before state changes.
- Owner should be a multisig; support `transferOwnership`.
- Pausable circuit breaker for incident response.

Admin & Operations

- Role: Owner (multisig) manages `paymentToken`, treasury, commissionBps, and referrer mapping.
- Observability: well-structured events to support indexing/accounting.
- Upgradability: TBD (non-upgradeable by default unless client requests otherwise).


