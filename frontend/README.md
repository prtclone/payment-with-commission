# Payment & Commission System Frontend

Next.js frontend for managing the payment and commission system, including referrer registry and order management.

## Features

- **Referrer Registry Management**: Register, update, and manage referrers with hierarchical structure
- **Order Management**: Create, view, and pay orders
- **Admin Functions**: Treasury management, allowlist controls, and pause/unpause functionality
- **Wallet Integration**: Connect with Web3Modal/WalletConnect

## Setup

1. Install dependencies:
```bash
pnpm install
```

2. Copy `.env.example` to `.env.local` and configure:
```bash
cp .env.example .env.local
```

3. Update environment variables:
- `NEXT_PUBLIC_CHAIN_ID`: Chain ID (31337 for localhost, 1 for mainnet, 11155111 for Sepolia)
- `NEXT_PUBLIC_RPC_URL`: RPC endpoint URL
- `NEXT_PUBLIC_PAYMENT_CONTRACT`: Payment contract address
- `NEXT_PUBLIC_REGISTRY_CONTRACT`: ReferrerRegistry contract address
- `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`: WalletConnect project ID (optional)

4. Run the development server:
```bash
pnpm dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
frontend/
├── app/                    # Next.js App Router pages
│   ├── orders/            # Order management pages
│   ├── referrers/          # Referrer registry pages
│   └── admin/              # Admin dashboard
├── components/             # React components
│   ├── orders/            # Order-related components
│   ├── referrers/          # Referrer-related components
│   ├── admin/              # Admin components
│   ├── wallet/             # Wallet connection components
│   ├── layout/             # Layout components
│   └── ui/                 # shadcn/ui components
├── lib/                    # Utilities and configurations
│   ├── contracts/         # Contract hooks and types
│   ├── wagmi.ts           # wagmi configuration
│   └── utils.ts           # Utility functions
└── typechain-types/        # Generated contract types (symlinked from parent)
```

## Usage

### Referrer Registry

- **View Referrers**: Navigate to `/referrers` to view the referrer list
- **Register Referrer**: Click "Register Referrer" (admin only)
- **View Details**: Click on a referrer ID to view details and lineage
- **Update Account**: Referrers can update their own account address
- **Set Child Share**: Parents can set the share percentage for their children

### Orders

- **View Orders**: Navigate to `/orders` to search for orders
- **Create Order**: Click "Create Order" (admin only)
- **Pay Order**: View order details and use the payment form
- **Cancel Order**: Admins can cancel pending orders

### Admin

- **Treasury Management**: Update the treasury address
- **Allowlists**: Manage USD stable token and oracle allowlists
- **Pause Controls**: Pause/unpause the contract

## Development

The frontend uses:
- **Next.js 14** with App Router
- **wagmi** and **viem** for Web3 interactions
- **Web3Modal** for wallet connection
- **Tailwind CSS** and **shadcn/ui** for styling
- **TypeScript** for type safety
- **react-hook-form** for form management

## Notes

- Contract types are imported from the parent `typechain-types` directory
- The frontend supports read-only mode (viewing without wallet connection)
- Admin functions require the connected wallet to be the contract owner
- Event indexing is not implemented - order/referrer lists require off-chain tracking or event indexing

