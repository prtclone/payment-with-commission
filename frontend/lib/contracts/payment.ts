"use client";

import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { Payment__factory } from "../../typechain-types/factories/contracts/Payment__factory";
import { Payment } from "../../typechain-types/contracts/Payment";
import { useMemo } from "react";
import { Address, encodeFunctionData } from "viem";

const PAYMENT_CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_PAYMENT_CONTRACT as Address;

export function usePaymentContract() {
  return useMemo(() => {
    if (!PAYMENT_CONTRACT_ADDRESS) return null;
    return {
      address: PAYMENT_CONTRACT_ADDRESS,
      abi: Payment__factory.abi,
    } as const;
  }, []);
}

export function useOrder(orderId: `0x${string}` | undefined) {
  const contract = usePaymentContract();

  return useReadContract({
    address: contract?.address,
    abi: contract?.abi,
    functionName: "getOrder",
    args: orderId ? [orderId] : undefined,
    query: {
      enabled: !!orderId && !!contract,
    },
  });
}

export function useCreateOrder() {
  const contract = usePaymentContract();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const createOrder = async (params: {
    orderId: `0x${string}`;
    priceUsd: bigint;
    acceptedToken: Address;
    acceptedTokenOracle: Address;
    referrerId: `0x${string}`;
    toleranceBps: number;
    maxOracleAge: number;
    referral: {
      rewardBps: number;
      rewardTokens: Address[];
      tokenBps: number[];
      tokenOracles: Address[];
    };
  }) => {
    if (!contract) throw new Error("Contract not configured");

    return writeContract({
      address: contract.address,
      abi: contract.abi,
      functionName: "createOrder",
      args: [
        params.orderId,
        params.priceUsd,
        params.acceptedToken,
        params.acceptedTokenOracle,
        params.referrerId,
        params.toleranceBps,
        params.maxOracleAge,
        {
          rewardBps: params.referral.rewardBps,
          rewardTokens: params.referral.rewardTokens,
          tokenBps: params.referral.tokenBps,
          tokenOracles: params.referral.tokenOracles,
        },
      ],
    });
  };

  return {
    createOrder,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

export function usePayOrder() {
  const contract = usePaymentContract();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const payOrder = async (orderId: `0x${string}`, amount: bigint) => {
    if (!contract) throw new Error("Contract not configured");

    return writeContract({
      address: contract.address,
      abi: contract.abi,
      functionName: "pay",
      args: [orderId, amount],
    });
  };

  return {
    payOrder,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

export function useCancelOrder() {
  const contract = usePaymentContract();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const cancelOrder = async (orderId: `0x${string}`) => {
    if (!contract) throw new Error("Contract not configured");

    return writeContract({
      address: contract.address,
      abi: contract.abi,
      functionName: "cancelOrder",
      args: [orderId],
    });
  };

  return {
    cancelOrder,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

export function useTreasury() {
  const contract = usePaymentContract();

  return useReadContract({
    address: contract?.address,
    abi: contract?.abi,
    functionName: "treasury",
    query: {
      enabled: !!contract,
    },
  });
}

export function usePaused() {
  const contract = usePaymentContract();

  return useReadContract({
    address: contract?.address,
    abi: contract?.abi,
    functionName: "paused",
    query: {
      enabled: !!contract,
    },
  });
}

export function useSetTreasury() {
  const contract = usePaymentContract();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const setTreasury = async (treasury: Address) => {
    if (!contract) throw new Error("Contract not configured");

    return writeContract({
      address: contract.address,
      abi: contract.abi,
      functionName: "setTreasury",
      args: [treasury],
    });
  };

  return {
    setTreasury,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

export function usePause() {
  const contract = usePaymentContract();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const pause = async () => {
    if (!contract) throw new Error("Contract not configured");

    return writeContract({
      address: contract.address,
      abi: contract.abi,
      functionName: "pause",
    });
  };

  return {
    pause,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

export function useUnpause() {
  const contract = usePaymentContract();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const unpause = async () => {
    if (!contract) throw new Error("Contract not configured");

    return writeContract({
      address: contract.address,
      abi: contract.abi,
      functionName: "unpause",
    });
  };

  return {
    unpause,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

