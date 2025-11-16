SHELL := /bin/zsh

.PHONY: install build test clean compile husky node node-down deploy deploy-local frontend frontend-install setup-env all help subgraph-install subgraph-codegen subgraph-build subgraph-deploy subgraph-deploy-local

# Default target
help:
	@echo "Available targets:"
	@echo "  make install          - Install all dependencies"
	@echo "  make compile          - Compile contracts"
	@echo "  make test             - Run tests"
	@echo "  make clean            - Clean build artifacts"
	@echo "  make node             - Start local Hardhat node (background)"
	@echo "  make node-down        - Stop local Hardhat node"
	@echo "  make deploy           - Deploy contracts to localhost"
	@echo "  make deploy-local     - Deploy contracts with mocks to localhost"
	@echo "  make frontend         - Start frontend dev server"
	@echo "  make frontend-install - Install frontend dependencies"
	@echo "  make setup-env        - Setup frontend environment file"
	@echo "  make subgraph-install - Install subgraph dependencies"
	@echo "  make subgraph-codegen - Generate subgraph code"
	@echo "  make subgraph-build   - Build subgraph"
	@echo "  make subgraph-deploy  - Deploy subgraph to The Graph Studio"
	@echo "  make subgraph-deploy-local - Deploy subgraph to local node"
	@echo "  make all              - Run node, deploy, and frontend (in sequence)"

install:
	pnpm install

compile:
	pnpm compile

test:
	pnpm test

clean:
	pnpm clean

husky:
	pnpm dlx husky init
	echo "pnpm lint:commits" > .husky/commit-msg
	chmod +x .husky/commit-msg

# Start Hardhat node in background
node:
	@echo "Starting Hardhat node..."
	@npx --yes hardhat node --hostname 127.0.0.1 > /tmp/hardhat-node.log 2>&1 &
	@echo "Hardhat node started in background (PID: $$!)"
	@echo "Logs: tail -f /tmp/hardhat-node.log"
	@echo "Waiting for node to be ready..."
	@sleep 3
	@echo "Node should be ready at http://127.0.0.1:8545"

node-down:
	@echo "Stopping Hardhat node..."
	@pkill -f "hardhat node" || true
	@echo "Hardhat node stopped"

# Deploy to localhost (requires node to be running)
deploy:
	@echo "Deploying contracts to localhost..."
	pnpm run -s compile
	npx --yes hardhat run scripts/deploy.ts --network localhost

# Deploy with mocks to localhost and update frontend env
deploy-local:
	@echo "Deploying contracts with mocks to localhost..."
	pnpm run -s compile
	@npx --yes hardhat run scripts/deploy-local.ts --network localhost | tee /tmp/deploy-output.log
	@echo ""
	@echo "Updating frontend environment..."
	@./scripts/update-frontend-env.sh /tmp/deploy-output.log || echo "Warning: Could not auto-update frontend env. Please update frontend/.env.local manually with contract addresses."
	@echo ""
	@echo "Deployment addresses:"
	@grep -E "(Payment|ReferrerRegistry):" /tmp/deploy-output.log || true

# Install frontend dependencies
frontend-install:
	@echo "Installing frontend dependencies..."
	cd frontend && pnpm install

# Setup frontend environment file
setup-env:
	@echo "Setting up frontend environment..."
	@./scripts/update-frontend-env.sh || echo "Warning: Could not setup frontend env automatically"
	@echo "Please update frontend/.env.local with contract addresses if needed"

# Start frontend dev server
frontend:
	@echo "Starting frontend dev server..."
	@if [ ! -f "frontend/.env.local" ]; then \
		echo "Warning: frontend/.env.local not found. Run 'make setup-env' first."; \
	fi
	cd frontend && pnpm dev

# Run everything: install deps, node, deploy, and frontend
all: frontend-install node deploy-local
	@echo ""
	@echo "=== Setup Complete ==="
	@echo "Hardhat node is running in background"
	@echo "Contracts deployed to localhost"
	@echo ""
	@echo "Starting frontend..."
	@echo "Frontend will be available at http://localhost:3000"
	@echo ""
	@echo "To stop the node, run: make node-down"
	@echo ""
	cd frontend && pnpm dev

# Subgraph commands
subgraph-install:
	@echo "Installing subgraph dependencies..."
	cd subgraph && pnpm install

subgraph-prepare:
	@echo "Preparing subgraph.yaml for localhost..."
	cd subgraph && pnpm prepare

subgraph-codegen: subgraph-prepare
	@echo "Generating subgraph code..."
	cd subgraph && pnpm codegen

subgraph-build:
	@echo "Building subgraph..."
	cd subgraph && pnpm build

subgraph-deploy:
	@echo "Deploying subgraph to The Graph Studio..."
	@echo "Note: Update subgraph/package.json with your subgraph name first"
	cd subgraph && pnpm deploy

subgraph-deploy-local:
	@echo "Deploying subgraph to local node..."
	@echo "Note: Update subgraph/package.json with your subgraph name first"
	cd subgraph && pnpm deploy:local


