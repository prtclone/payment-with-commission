"use client";

import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ReferrerRegistry__factory } from "../../typechain-types/factories/contracts/ReferrerRegistry__factory";
import { useMemo } from "react";
import { Address } from "viem";

const REGISTRY_CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_REGISTRY_CONTRACT as Address;

export function useRegistryContract() {
  return useMemo(() => {
    if (!REGISTRY_CONTRACT_ADDRESS) return null;
    return {
      address: REGISTRY_CONTRACT_ADDRESS,
      abi: ReferrerRegistry__factory.abi,
    } as const;
  }, []);
}

export function useReferrer(referrerId: `0x${string}` | undefined) {
  const contract = useRegistryContract();

  return useReadContract({
    address: contract?.address,
    abi: contract?.abi,
    functionName: "getReferrer",
    args: referrerId ? [referrerId] : undefined,
    query: {
      enabled: !!referrerId && !!contract,
    },
  });
}

export function useLineage(leafId: `0x${string}` | undefined) {
  const contract = useRegistryContract();

  return useReadContract({
    address: contract?.address,
    abi: contract?.abi,
    functionName: "getLineage",
    args: leafId ? [leafId] : undefined,
    query: {
      enabled: !!leafId && !!contract,
    },
  });
}

export function useChildShare(parentId: `0x${string}` | undefined, childId: `0x${string}` | undefined) {
  const contract = useRegistryContract();

  return useReadContract({
    address: contract?.address,
    abi: contract?.abi,
    functionName: "getChildShare",
    args: parentId && childId ? [parentId, childId] : undefined,
    query: {
      enabled: !!parentId && !!childId && !!contract,
    },
  });
}

export function useRegisterReferrer() {
  const contract = useRegistryContract();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const registerReferrer = async (
    referrerId: `0x${string}`,
    account: Address,
    parentId: `0x${string}`
  ) => {
    if (!contract) throw new Error("Contract not configured");

    return writeContract({
      address: contract.address,
      abi: contract.abi,
      functionName: "registerReferrer",
      args: [referrerId, account, parentId],
    });
  };

  return {
    registerReferrer,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

export function useUpdateReferrer() {
  const contract = useRegistryContract();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const updateReferrer = async (referrerId: `0x${string}`, account: Address) => {
    if (!contract) throw new Error("Contract not configured");

    return writeContract({
      address: contract.address,
      abi: contract.abi,
      functionName: "updateReferrer",
      args: [referrerId, account],
    });
  };

  return {
    updateReferrer,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

export function useSetChildShare() {
  const contract = useRegistryContract();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const setChildShare = async (childId: `0x${string}`, shareBps: number) => {
    if (!contract) throw new Error("Contract not configured");

    return writeContract({
      address: contract.address,
      abi: contract.abi,
      functionName: "setChildShare",
      args: [childId, shareBps],
    });
  };

  return {
    setChildShare,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

export function useRegistryOwner() {
  const contract = useRegistryContract();

  return useReadContract({
    address: contract?.address,
    abi: contract?.abi,
    functionName: "owner",
    query: {
      enabled: !!contract,
    },
  });
}

