import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatAddress(address: string): string {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function formatBytes32(bytes32: string): string {
  if (!bytes32) return "";
  return `${bytes32.slice(0, 10)}...${bytes32.slice(-8)}`;
}

export function formatTokenAmount(amount: bigint, decimals: number = 18): string {
  const divisor = BigInt(10 ** decimals);
  const whole = amount / divisor;
  const fraction = amount % divisor;
  if (fraction === 0n) {
    return whole.toString();
  }
  const fractionStr = fraction.toString().padStart(decimals, "0");
  const trimmed = fractionStr.replace(/0+$/, "");
  return `${whole}.${trimmed}`;
}

export function parseTokenAmount(amount: string, decimals: number = 18): bigint {
  const [whole, fraction = ""] = amount.split(".");
  const wholePart = BigInt(whole || "0");
  const fractionPart = BigInt((fraction || "0").padEnd(decimals, "0").slice(0, decimals));
  return wholePart * BigInt(10 ** decimals) + fractionPart;
}

