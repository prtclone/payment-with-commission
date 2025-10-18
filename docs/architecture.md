Architecture (Draft)

Components

- Frontend (checkout): collects `refId` and amount; orchestrates approve/permit + pay call.
- CommissionContract (Solidity): stores treasury, commissionBps, referrer mapping; processes payments.
- Admin (multisig): manages configuration and referrers.
- Indexer/Analytics (optional): consumes events for reconciliation and reporting.

Storage

- `address treasury`
- `address paymentToken` (fixed ERC‑20 used for payments)
- `uint16 commissionBps` (0..10_000)
- `mapping(bytes32 => Referrer) referrers` where `Referrer { address account; bool enabled; }`

Key Functions (indicative)

- `pay(bytes32 refId, uint256 amount)` nonReentrant
- `payWithPermit(...)` variants (optional)
- `setPaymentToken(address token)` onlyOwner
- `setTreasury(address)` onlyOwner
- `setCommissionBps(uint16)` onlyOwner
- `setReferrer(bytes32 refId, address account)` onlyOwner
- `enableReferrer(bytes32 refId, bool enabled)` onlyOwner
- `removeReferrer(bytes32 refId)` onlyOwner
- `pause()` / `unpause()` onlyOwner (optional)
- `rescueTokens(address token, uint256 amount)` onlyOwner

Events

- `PaymentProcessed(refId, payer, token, amount, commission, treasuryAmount)`
- `CommissionPaid(refId, referrer, token, amount)`
- `TreasuryPaid(token, amount)`
- Admin change events for auditability

Flows

1) Payment
   - Approve/permit → `pay(refId, amount)` (for stored `paymentToken`) → compute split → transfer to referrer & treasury → emit events.

2) Admin
   - Owner updates config and referrers; events emitted; no impact on past payments.

Security Notes

- Use SafeERC20 for all token operations; guard against non-standard returns.
- Checks-effects-interactions order; apply ReentrancyGuard.
- Validate inputs; prevent zero address assignments; fail closed on disabled referrers.
- Prefer multisig ownership.


