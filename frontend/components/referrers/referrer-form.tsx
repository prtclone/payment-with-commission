"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRegisterReferrer } from "@/lib/contracts/registry";
import { useToast } from "@/components/ui/use-toast";
import { useAccount } from "wagmi";
import { Address, isAddress, isHex, toHex, pad } from "viem";
import { useRouter } from "next/navigation";

type FormData = {
  referrerId: string;
  account: string;
  parentId: string;
};

export function ReferrerForm() {
  const { toast } = useToast();
  const { address } = useAccount();
  const router = useRouter();
  const { registerReferrer, isPending, isSuccess, error } = useRegisterReferrer();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>();

  const onSubmit = async (data: FormData) => {
    try {
      // Validate referrerId (must be hex string, 32 bytes = 64 hex chars + 0x)
      let referrerId: `0x${string}`;
      if (data.referrerId.startsWith("0x")) {
        if (!isHex(data.referrerId) || data.referrerId.length !== 66) {
          throw new Error("Referrer ID must be a valid 32-byte hex string (0x followed by 64 hex characters)");
        }
        referrerId = data.referrerId as `0x${string}`;
      } else {
        // Convert string to bytes32
        const hex = toHex(data.referrerId);
        referrerId = pad(hex, { size: 32 }) as `0x${string}`;
      }

      // Validate account address
      if (!isAddress(data.account)) {
        throw new Error("Invalid account address");
      }
      const account = data.account as Address;

      // Validate parentId (0x0 or valid hex)
      let parentId: `0x${string}`;
      if (!data.parentId || data.parentId === "0x0" || data.parentId === "") {
        parentId = "0x0000000000000000000000000000000000000000000000000000000000000000" as `0x${string}`;
      } else {
        if (data.parentId.startsWith("0x")) {
          if (!isHex(data.parentId) || data.parentId.length !== 66) {
            throw new Error("Parent ID must be a valid 32-byte hex string or 0x0");
          }
          parentId = data.parentId as `0x${string}`;
        } else {
          const hex = toHex(data.parentId);
          parentId = pad(hex, { size: 32 }) as `0x${string}`;
        }
      }

      await registerReferrer(referrerId, account, parentId);

      toast({
        title: "Transaction submitted",
        description: "Referrer registration transaction has been submitted.",
      });

      if (isSuccess) {
        router.push("/referrers");
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to register referrer",
        variant: "destructive",
      });
    }
  };

  if (!address) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>Please connect your wallet to register a referrer.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="referrerId">Referrer ID (bytes32)</Label>
        <Input
          id="referrerId"
          placeholder="0x..."
          {...register("referrerId", {
            required: "Referrer ID is required",
          })}
        />
        {errors.referrerId && (
          <p className="text-sm text-destructive">{errors.referrerId.message}</p>
        )}
        <p className="text-xs text-muted-foreground">
          Enter a hex string (0x followed by 64 hex characters) or a string that will be converted to bytes32
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="account">Account Address</Label>
        <Input
          id="account"
          placeholder="0x..."
          {...register("account", {
            required: "Account address is required",
            validate: (value) => {
              if (!isAddress(value)) {
                return "Invalid Ethereum address";
              }
              return true;
            },
          })}
        />
        {errors.account && (
          <p className="text-sm text-destructive">{errors.account.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="parentId">Parent ID (bytes32, optional - use 0x0 for leaders)</Label>
        <Input
          id="parentId"
          placeholder="0x... or 0x0"
          {...register("parentId")}
        />
        {errors.parentId && (
          <p className="text-sm text-destructive">{errors.parentId.message}</p>
        )}
        <p className="text-xs text-muted-foreground">
          Leave empty or use 0x0 for top-level referrers (leaders)
        </p>
      </div>

      {error && (
        <div className="text-sm text-destructive">
          Error: {error.message}
        </div>
      )}

      <Button type="submit" disabled={isPending}>
        {isPending ? "Registering..." : "Register Referrer"}
      </Button>
    </form>
  );
}

