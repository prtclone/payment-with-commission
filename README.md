## Payment V2 Contract

Order-based payment processor with USD pricing, multi-token rewards, and hierarchical referrer distribution.

### Prerequisites

- Node.js LTS (>= 22)
- pnpm

### Install

```bash
pnpm install
```

### Compile

```bash
pnpm compile
```

### Test

```bash
pnpm test
```

### Local Deployment

In one terminal:

```bash
make node-up
```

In another terminal:

```bash
make deploy-local
```

This deploys:
- Mock tokens (USDC, TRUU, ETH)
- Mock price oracle
- ReferrerRegistry with sample hierarchy
- Payment contract with allowlists configured

### Production Deployment

Set environment variables (e.g., in `.env`):

```bash
PRIVATE_KEY=0x...
SEPOLIA_RPC_URL=https://...
MAINNET_RPC_URL=https://...

# business params
OWNER_ADDRESS=0x...          # Contract owner (multisig recommended)
TREASURY_ADDRESS=0x...        # Treasury address
USDC_ADDRESS=0x...           # USDC token address (optional, for allowlist)
USDT_ADDRESS=0x...           # USDT token address (optional, for allowlist)
```

Deploy:

```bash
# Sepolia
NETWORK=sepolia pnpm deploy

# Mainnet
NETWORK=mainnet pnpm deploy
```

On success, an artifact is written to `deployments/payment-v2.<network>.json` with addresses and transaction info.

### Architecture

See [docs/architecture-v2.md](./docs/architecture-v2.md) for system architecture and [docs/process-flow.md](./docs/process-flow.md) for detailed process flows.

### Key Features

- **Order-based payments**: Create orders with USD pricing and per-order configuration
- **USD pricing**: All orders priced in USD with oracle validation
- **Multi-token rewards**: Support multiple reward tokens per order with configurable splits
- **Hierarchical referrers**: On-chain registry with parent-managed child shares
- **Oracle integration**: Chainlink-compatible price oracle interface
- **USD-stable support**: Configurable allowlist for stablecoins (no oracle required)

### Frontend Usage (ethers v6)

#### Create Order (Admin)

```ts
import { ethers } from 'ethers';

const payment = new ethers.Contract(paymentAddress, paymentAbi, signer);

const orderId = ethers.id("order-123"); // or ethers.encodeBytes32String("order-123")
const priceUsd = ethers.parseUnits("100", 8); // $100 with 8 decimals
const referrerId = ethers.encodeBytes32String("leaf-referrer");

const referralConfig = {
  rewardBps: 1000, // 10%
  rewardTokens: [truuAddress],
  tokenBps: [10000], // 100% to TRUU
  tokenOracles: [priceOracleAddress]
};

await payment.createOrder(
  orderId,
  priceUsd,
  usdcAddress,
  ethers.ZeroAddress, // No oracle for USDC (stable)
  referrerId,
  100, // 1% tolerance
  3600, // 1 hour max oracle age
  referralConfig
);
```

#### Pay Order

```ts
const usdc = new ethers.Contract(usdcAddress, erc20Abi, signer);
const amount = ethers.parseUnits("100", 6); // 100 USDC (6 decimals)

// Approve
await usdc.approve(paymentAddress, amount);

// Pay
await payment.pay(orderId, amount);
```

#### Register Referrer (Admin)

```ts
const registry = new ethers.Contract(registryAddress, registryAbi, signer);

const referrerId = ethers.encodeBytes32String("referrer-1");
const parentId = ethers.ZeroHash; // Leader has no parent

await registry.registerReferrer(referrerId, referrerAddress, parentId);
```

#### Set Child Share (Parent)

```ts
// Parent sets how much their child keeps (in basis points)
await registry.setChildShare(childId, 3000); // Child keeps 30%
```

### Events

- `OrderCreated(orderId, priceUsd, acceptedToken, referrerId)`
- `OrderCancelled(orderId)`
- `OrderPaid(orderId, payer, acceptedToken, acceptedAmount)`
- `RewardPaid(orderId, token, referrer, amount)`
- `TreasuryPaid(orderId, token, amount)`

### Security

- ReentrancyGuard on all payment functions
- SafeERC20 for all token operations
- Oracle allowlist validation
- Oracle age validation (maxOracleAge)
- Slippage tolerance checks (toleranceBps)
- Pausable for emergency stops
- Ownable for access control

### Notes

- All USD amounts use 8 decimals (Chainlink standard)
- Token amounts use native token decimals
- Referrer hierarchy has maximum depth of 50 levels
- Empty referral config routes 100% to treasury
- Reward tokens must be pre-funded unless reward token == accepted token
