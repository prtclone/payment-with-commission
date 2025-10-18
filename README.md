## Payment Contract (with optional commission split)

Minimal guide to build, test, and deploy the payment contract.

### Prerequisites

- Node.js LTS (>= 22)
- pnpm

### Install

```bash
pnpm install
(pnpm approve-builds)
```

### Compile

```bash
pnpm compile
```

### Test

```bash
pnpm test
```

### Local node and deploy (localhost)

In one terminal:

```bash
make node-up
```

In another terminal (same project directory):

```bash
make deploy-local
```

This deploys a mock USDC and the payment contract, then seeds a sample referrer.

### Sepolia/Mainnet deploy

Set environment variables (e.g., in `.env`):

```bash
PRIVATE_KEY=0x...
SEPOLIA_RPC_URL=https://...
MAINNET_RPC_URL=https://...

# business params
TREASURY_ADDRESS=0x...
PAYMENT_TOKEN_ADDRESS=0x...   # USDC
COMMISSION_BPS=1000            # default 10%
PERMIT2_ADDRESS=0x...          # optional
```

Deploy:

```bash
# Sepolia
hardhat run scripts/deploy.ts --network sepolia

# Mainnet
hardhat run scripts/deploy.ts --network mainnet
```

On success an artifact is written to `deployments/commission.<network>.json` with the address and tx info.

### Notes

- Permit2 is optional; if not provided at deploy, you can set it later via the owner-only `setPermit2(address)`.
- Commit messages are checked with commitlint; use Conventional Commits (e.g., `feat:`, `fix:`, `docs:`).

### Frontend usage (ethers v6)

Amounts are in token units (USDC has 6 decimals). `refId` is `bytes32`.

Approve + pay (primary flow):

```ts
import { ethers } from 'ethers';

const provider = new ethers.BrowserProvider(window.ethereum);
const signer = await provider.getSigner();

const usdc = new ethers.Contract(usdcAddress, erc20Abi, signer);
const payment = new ethers.Contract(paymentContractAddress, paymentAbi, signer);

const refId = ethers.encodeBytes32String(orderId);
await usdc.approve(paymentContractAddress, amount);
await payment.pay(refId, amount);
```

Permit2 + payWithPermit2 (optional):

```ts
// 1) Build and sign a Permit2 PermitSingle using the Permit2 SDK (client-side)
// permitted.token = usdcAddress, permitted.amount >= amount
// spender = paymentContractAddress

const permit = {
  permitted: { token: usdcAddress, amount },
  nonce: 0n,
  deadline: BigInt(Math.floor(Date.now()/1000) + 3600),
  spender: paymentContractAddress,
  sigDeadline: BigInt(Math.floor(Date.now()/1000) + 3600),
};

// signature = await signPermit2(permit) // via Permit2 SDK/util

await payment.payWithPermit2(refId, amount, permit, signature);
```


