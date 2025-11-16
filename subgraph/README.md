# Payment Commission Subgraph

This subgraph indexes events from the Payment and ReferrerRegistry contracts to provide efficient querying for the frontend.

## Setup

1. Install dependencies:
```bash
cd subgraph
pnpm install
```

2. Configure network addresses:
   - Update `networks.json` with deployed contract addresses for each network
   - Run `pnpm prepare` (or `pnpm prepare:sepolia` / `pnpm prepare:mainnet`) to generate `subgraph.yaml`

3. Generate code:
```bash
pnpm codegen
```

4. Build:
```bash
pnpm build
```

## Deployment

### The Graph Studio (Hosted)

1. Create a subgraph in [The Graph Studio](https://thegraph.com/studio/)
2. Get your deployment key
3. Update the deploy script in `package.json` with your subgraph name
4. Deploy:
```bash
pnpm deploy
```

### Local Node

1. Start a local graph node (see [The Graph docs](https://thegraph.com/docs/en/developer/quick-start/))
2. Create the subgraph:
```bash
pnpm create:local
```
3. Deploy:
```bash
pnpm deploy:local
```

## Network Configuration

Contract addresses are configured in `networks.json`. Update the addresses and start blocks for each network you deploy to.

Alternatively, you can use environment variables and a build script to generate `subgraph.yaml` dynamically.

## Schema

The subgraph indexes:
- **Orders**: Full order lifecycle (created, paid, cancelled)
- **Payments**: All payment transactions
- **Rewards**: Hierarchical reward distributions
- **Referrers**: Referrer registry with parent-child relationships
- **Treasury Payments**: Treasury payouts per order
- **Admin Actions**: Audit trail of admin operations
- **Tokens**: Token metadata and usage statistics

## Querying

Once deployed, you can query the subgraph using GraphQL. Example queries:

```graphql
# Get all orders
{
  orders {
    id
    priceUsd
    status
    referrer {
      account
    }
    payments {
      payer
      acceptedAmount
    }
  }
}

# Get referrer with rewards
{
  referrer(id: "0x...") {
    account
    totalRewards
    rewards {
      amount
      token {
        id
      }
    }
  }
}
```

