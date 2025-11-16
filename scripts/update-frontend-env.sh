#!/bin/bash

# Script to update frontend .env.local with contract addresses from deployment output
# Usage: ./scripts/update-frontend-env.sh <deployment_output>

set -e

FRONTEND_ENV="frontend/.env.local"
FRONTEND_ENV_EXAMPLE="frontend/.env.example"

# Create .env.local from .env.example if it doesn't exist
if [ ! -f "$FRONTEND_ENV" ]; then
  if [ -f "$FRONTEND_ENV_EXAMPLE" ]; then
    cp "$FRONTEND_ENV_EXAMPLE" "$FRONTEND_ENV"
    echo "Created $FRONTEND_ENV from example"
  else
    # Create basic .env.local
    cat > "$FRONTEND_ENV" << EOF
# Chain Configuration
NEXT_PUBLIC_CHAIN_ID=31337
NEXT_PUBLIC_RPC_URL=http://localhost:8545

# Contract Addresses
NEXT_PUBLIC_PAYMENT_CONTRACT=
NEXT_PUBLIC_REGISTRY_CONTRACT=

# WalletConnect (optional, for production)
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=
EOF
    echo "Created $FRONTEND_ENV"
  fi
fi

# Function to update or add env variable
update_env() {
  local key=$1
  local value=$2

  if grep -q "^${key}=" "$FRONTEND_ENV"; then
    # Update existing value
    if [[ "$OSTYPE" == "darwin"* ]]; then
      # macOS
      sed -i '' "s|^${key}=.*|${key}=${value}|" "$FRONTEND_ENV"
    else
      # Linux
      sed -i "s|^${key}=.*|${key}=${value}|" "$FRONTEND_ENV"
    fi
  else
    # Add new value
    echo "${key}=${value}" >> "$FRONTEND_ENV"
  fi
}

# Set defaults
update_env "NEXT_PUBLIC_CHAIN_ID" "31337"
update_env "NEXT_PUBLIC_RPC_URL" "http://localhost:8545"

# Try to extract addresses from deployment output if provided
if [ -n "$1" ] && [ -f "$1" ]; then
  DEPLOYMENT_OUTPUT="$1"

  # Extract Payment contract address (handles "Payment: 0x..." format)
  PAYMENT_ADDR=$(grep -iE "Payment:" "$DEPLOYMENT_OUTPUT" 2>/dev/null | grep -oE "0x[a-fA-F0-9]{40}" | head -1 || echo "")
  if [ -n "$PAYMENT_ADDR" ]; then
    update_env "NEXT_PUBLIC_PAYMENT_CONTRACT" "$PAYMENT_ADDR"
    echo "✓ Updated NEXT_PUBLIC_PAYMENT_CONTRACT=$PAYMENT_ADDR"
  fi

  # Extract Registry contract address (handles "ReferrerRegistry: 0x..." format)
  REGISTRY_ADDR=$(grep -iE "ReferrerRegistry:" "$DEPLOYMENT_OUTPUT" 2>/dev/null | grep -oE "0x[a-fA-F0-9]{40}" | head -1 || echo "")
  if [ -n "$REGISTRY_ADDR" ]; then
    update_env "NEXT_PUBLIC_REGISTRY_CONTRACT" "$REGISTRY_ADDR"
    echo "✓ Updated NEXT_PUBLIC_REGISTRY_CONTRACT=$REGISTRY_ADDR"
  fi

  if [ -z "$PAYMENT_ADDR" ] || [ -z "$REGISTRY_ADDR" ]; then
    echo "⚠ Warning: Could not extract all contract addresses from deployment output"
    echo "  Please update frontend/.env.local manually with the addresses shown above"
  fi
fi

echo "Frontend environment file updated: $FRONTEND_ENV"

