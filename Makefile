SHELL := /bin/zsh

.PHONY: install build test clean compile husky node-up node-down deploy-local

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

node-up:
	npx --yes hardhat node --hostname 127.0.0.1

node-down:
	pkill -f "hardhat node" || true

deploy-local:
	pnpm run -s compile
	npx --yes hardhat run scripts/deploy-local.ts --network localhost


