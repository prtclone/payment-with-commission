"use client";

import { createConfig, http } from "wagmi";
import { mainnet, sepolia } from "wagmi/chains";
import { createWeb3Modal } from "@web3modal/wagmi/react";
import { walletConnect, injected } from "@wagmi/connectors";
import { defineChain } from "viem";

// Get environment variables
const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "";
const chainId = process.env.NEXT_PUBLIC_CHAIN_ID
  ? parseInt(process.env.NEXT_PUBLIC_CHAIN_ID)
  : 31337; // Default to localhost

// Define localhost chain
const localhost = defineChain({
  id: 31337,
  name: "Localhost",
  nativeCurrency: {
    decimals: 18,
    name: "Ether",
    symbol: "ETH",
  },
  rpcUrls: {
    default: {
      http: [process.env.NEXT_PUBLIC_RPC_URL || "http://localhost:8545"],
    },
  },
});

// Determine which chain to use
const getChain = () => {
  switch (chainId) {
    case 1:
      return mainnet;
    case 11155111:
      return sepolia;
    case 31337:
    default:
      return localhost;
  }
};

const chains = [getChain()] as const;

// Create wagmi config
export const wagmiConfig = createConfig({
  chains,
  connectors: [
    walletConnect({ projectId }),
    injected({ shimDisconnect: true }),
  ],
  transports: {
    [chains[0].id]: http(
      process.env.NEXT_PUBLIC_RPC_URL || "http://localhost:8545"
    ),
  } as Record<typeof chains[number]["id"], ReturnType<typeof http>>,
});

// Create Web3Modal
createWeb3Modal({
  wagmiConfig,
  projectId,
  enableAnalytics: false,
});

export { chains };

