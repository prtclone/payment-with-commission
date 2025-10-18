## Commission Contract

Minimal guide to build, test, and deploy the commission contract.

### Prerequisites

- Node.js LTS (>= 22)
- pnpm

### Install

```bash
pnpm install
pnpm approve-builds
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

This deploys a mock USDC and the `Commission` contract, then seeds a sample referrer.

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


