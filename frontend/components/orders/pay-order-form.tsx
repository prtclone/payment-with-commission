"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePayOrder } from "@/lib/contracts/payment";
import { useToast } from "@/components/ui/use-toast";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { Address, isAddress, parseUnits, formatUnits } from "viem";
import { usePaymentContract } from "@/lib/contracts/payment";
import type { Payment } from "../../../typechain-types/contracts/Payment";
type OrderStructOutput = Payment.OrderStructOutput;

type FormData = {
  amount: string;
};

interface PayOrderFormProps {
  orderId: `0x${string}`;
  order: OrderStructOutput;
}

export function PayOrderForm({ orderId, order }: PayOrderFormProps) {
  const { toast } = useToast();
  const { address } = useAccount();
  const contract = usePaymentContract();
  const { payOrder, isPending, isSuccess, error } = usePayOrder();
  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<FormData>();

  // Get token decimals
  const { data: decimals } = useReadContract({
    address: order.acceptedToken as Address,
    abi: [
      {
        inputs: [],
        name: "decimals",
        outputs: [{ name: "", type: "uint8" }],
        stateMutability: "view",
        type: "function",
      },
    ],
    functionName: "decimals",
    query: { enabled: !!order.acceptedToken && isAddress(order.acceptedToken) },
  });

  // Check allowance
  const { data: allowance } = useReadContract({
    address: order.acceptedToken as Address,
    abi: [
      {
        inputs: [
          { name: "owner", type: "address" },
          { name: "spender", type: "address" },
        ],
        name: "allowance",
        outputs: [{ name: "", type: "uint256" }],
        stateMutability: "view",
        type: "function",
      },
    ],
    functionName: "allowance",
    args: address && contract ? [address, contract.address] : undefined,
    query: { enabled: !!address && !!contract && isAddress(order.acceptedToken) },
  });

  // Approve token
  const {
    writeContract: approveToken,
    data: approveHash,
    isPending: isApproving,
  } = useWriteContract();
  const { isLoading: isApprovingConfirming } = useWaitForTransactionReceipt({
    hash: approveHash,
  });

  const amount = watch("amount");
  const amountBigInt = amount
    ? parseUnits(amount, decimals || 18)
    : 0n;
  const needsApproval = allowance !== undefined && amountBigInt > allowance;

  const handleApprove = async () => {
    if (!contract || !amount) return;

    try {
      approveToken({
        address: order.acceptedToken as Address,
        abi: [
          {
            inputs: [
              { name: "spender", type: "address" },
              { name: "amount", type: "uint256" },
            ],
            name: "approve",
            outputs: [{ name: "", type: "bool" }],
            stateMutability: "nonpayable",
            type: "function",
          },
        ],
        functionName: "approve",
        args: [contract.address, amountBigInt * 2n], // Approve 2x for safety
      });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to approve token",
        variant: "destructive",
      });
    }
  };

  const onSubmit = async (data: FormData) => {
    try {
      if (!decimals) {
        throw new Error("Token decimals not loaded");
      }

      const amountBigInt = parseUnits(data.amount, decimals);
      await payOrder(orderId, amountBigInt);

      toast({
        title: "Transaction submitted",
        description: "Payment transaction has been submitted.",
      });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to pay order",
        variant: "destructive",
      });
    }
  };

  if (!address) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>Please connect your wallet to pay for this order.</p>
      </div>
    );
  }

  const priceUsd = Number(order.priceUsd) / 1e8;
  const tolerance = Number(order.toleranceBps) / 10000;
  const minAmount = priceUsd * (1 - tolerance);
  const maxAmount = priceUsd * (1 + tolerance);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4">
      <div className="space-y-2">
        <Label htmlFor="amount">Payment Amount</Label>
        <Input
          id="amount"
          type="number"
          step="0.000001"
          placeholder="0.0"
          {...register("amount", {
            required: "Amount is required",
            min: { value: 0.000001, message: "Amount must be greater than 0" },
            validate: (value) => {
              if (!decimals) return true;
              const numValue = parseFloat(value);
              if (numValue < minAmount || numValue > maxAmount) {
                return `Amount must be between $${minAmount.toFixed(2)} and $${maxAmount.toFixed(2)} USD equivalent`;
              }
              return true;
            },
          })}
        />
        {errors.amount && (
          <p className="text-sm text-destructive">{errors.amount.message}</p>
        )}
        <p className="text-xs text-muted-foreground">
          Expected: ${priceUsd.toFixed(2)} USD (tolerance: ±{tolerance * 100}%)
        </p>
      </div>

      {needsApproval && (
        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded">
          <p className="text-sm mb-2">
            Token approval required. Please approve the token before paying.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={handleApprove}
            disabled={isApproving || isApprovingConfirming}
          >
            {isApproving || isApprovingConfirming
              ? "Approving..."
              : "Approve Token"}
          </Button>
        </div>
      )}

      {error && (
        <div className="text-sm text-destructive">
          Error: {error.message}
        </div>
      )}

      <Button
        type="submit"
        disabled={isPending || needsApproval || isApproving || isApprovingConfirming}
        className="w-full"
      >
        {isPending ? "Paying..." : "Pay Order"}
      </Button>
    </form>
  );
}

