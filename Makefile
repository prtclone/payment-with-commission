SHELL := /bin/zsh

.PHONY: install build test clean compile husky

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


