"use client";

import { useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateOrder } from "@/lib/contracts/payment";
import { useToast } from "@/components/ui/use-toast";
import { useAccount } from "wagmi";
import { Address, isAddress, isHex, toHex, pad } from "viem";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";

type FormData = {
  orderId: string;
  priceUsd: string;
  acceptedToken: string;
  acceptedTokenOracle: string;
  referrerId: string;
  toleranceBps: string;
  maxOracleAge: string;
  rewardBps: string;
  rewardTokens: { token: string; tokenBps: string; oracle: string }[];
};

export function OrderForm() {
  const { toast } = useToast();
  const { address } = useAccount();
  const router = useRouter();
  const { createOrder, isPending, isSuccess, error } = useCreateOrder();
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    watch,
  } = useForm<FormData>({
    defaultValues: {
      rewardTokens: [{ token: "", tokenBps: "", oracle: "" }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "rewardTokens",
  });

  const acceptedToken = watch("acceptedToken");
  const rewardBps = watch("rewardBps");

  const onSubmit = async (data: FormData) => {
    try {
      // Validate orderId
      let orderId: `0x${string}`;
      if (data.orderId.startsWith("0x")) {
        if (!isHex(data.orderId) || data.orderId.length !== 66) {
          throw new Error("Order ID must be a valid 32-byte hex string");
        }
        orderId = data.orderId as `0x${string}`;
      } else {
        const hex = toHex(data.orderId);
        orderId = pad(hex, { size: 32 }) as `0x${string}`;
      }

      // Validate acceptedToken
      if (!isAddress(data.acceptedToken)) {
        throw new Error("Invalid accepted token address");
      }
      const acceptedTokenAddr = data.acceptedToken as Address;

      // Validate acceptedTokenOracle (can be 0x0 for USD-stables)
      let acceptedTokenOracle: Address;
      if (!data.acceptedTokenOracle || data.acceptedTokenOracle === "0x0") {
        acceptedTokenOracle = "0x0000000000000000000000000000000000000000" as Address;
      } else {
        if (!isAddress(data.acceptedTokenOracle)) {
          throw new Error("Invalid accepted token oracle address");
        }
        acceptedTokenOracle = data.acceptedTokenOracle as Address;
      }

      // Validate referrerId
      let referrerId: `0x${string}`;
      if (data.referrerId.startsWith("0x")) {
        if (!isHex(data.referrerId) || data.referrerId.length !== 66) {
          throw new Error("Referrer ID must be a valid 32-byte hex string");
        }
        referrerId = data.referrerId as `0x${string}`;
      } else {
        const hex = toHex(data.referrerId);
        referrerId = pad(hex, { size: 32 }) as `0x${string}`;
      }

      // Validate priceUsd (8 decimals)
      const priceUsd = BigInt(Math.floor(parseFloat(data.priceUsd) * 1e8));
      if (priceUsd <= 0n) {
        throw new Error("Price must be greater than 0");
      }

      // Validate toleranceBps
      const toleranceBps = parseInt(data.toleranceBps);
      if (isNaN(toleranceBps) || toleranceBps < 0 || toleranceBps > 10000) {
        throw new Error("Tolerance must be between 0 and 10000 basis points");
      }

      // Validate maxOracleAge
      const maxOracleAge = parseInt(data.maxOracleAge);
      if (isNaN(maxOracleAge) || maxOracleAge <= 0) {
        throw new Error("Max oracle age must be greater than 0");
      }

      // Validate referral config
      const rewardBpsNum = parseInt(data.rewardBps);
      let referralConfig = {
        rewardBps: 0,
        rewardTokens: [] as Address[],
        tokenBps: [] as number[],
        tokenOracles: [] as Address[],
      };

      if (rewardBpsNum > 0) {
        if (rewardBpsNum > 10000) {
          throw new Error("Reward BPS must be between 0 and 10000");
        }

        if (data.rewardTokens.length === 0) {
          throw new Error("At least one reward token is required when rewardBps > 0");
        }

        const tokens: Address[] = [];
        const tokenBps: number[] = [];
        const oracles: Address[] = [];
        let totalBps = 0;

        for (const rewardToken of data.rewardTokens) {
          if (!isAddress(rewardToken.token)) {
            throw new Error(`Invalid reward token address: ${rewardToken.token}`);
          }
          tokens.push(rewardToken.token as Address);

          const bps = parseInt(rewardToken.tokenBps);
          if (isNaN(bps) || bps < 0 || bps > 10000) {
            throw new Error(`Token BPS must be between 0 and 10000: ${rewardToken.tokenBps}`);
          }
          tokenBps.push(bps);
          totalBps += bps;

          // Oracle can be 0x0 for USD-stables
          if (!rewardToken.oracle || rewardToken.oracle === "0x0") {
            oracles.push("0x0000000000000000000000000000000000000000" as Address);
          } else {
            if (!isAddress(rewardToken.oracle)) {
              throw new Error(`Invalid oracle address: ${rewardToken.oracle}`);
            }
            oracles.push(rewardToken.oracle as Address);
          }
        }

        if (totalBps !== 10000) {
          throw new Error(`Token BPS must sum to 10000, got ${totalBps}`);
        }

        referralConfig = {
          rewardBps: rewardBpsNum,
          rewardTokens: tokens,
          tokenBps,
          tokenOracles: oracles,
        };
      }

      await createOrder({
        orderId,
        priceUsd,
        acceptedToken: acceptedTokenAddr,
        acceptedTokenOracle,
        referrerId,
        toleranceBps,
        maxOracleAge,
        referral: referralConfig,
      });

      toast({
        title: "Transaction submitted",
        description: "Order creation transaction has been submitted.",
      });

      if (isSuccess) {
        router.push("/orders");
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to create order",
        variant: "destructive",
      });
    }
  };

  if (!address) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>Please connect your wallet to create an order.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="orderId">Order ID (bytes32)</Label>
          <Input
            id="orderId"
            placeholder="0x..."
            {...register("orderId", {
              required: "Order ID is required",
            })}
          />
          {errors.orderId && (
            <p className="text-sm text-destructive">{errors.orderId.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="priceUsd">Price (USD)</Label>
          <Input
            id="priceUsd"
            type="number"
            step="0.01"
            placeholder="100.00"
            {...register("priceUsd", {
              required: "Price is required",
              min: { value: 0.01, message: "Price must be greater than 0" },
            })}
          />
          {errors.priceUsd && (
            <p className="text-sm text-destructive">{errors.priceUsd.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="acceptedToken">Accepted Token Address</Label>
          <Input
            id="acceptedToken"
            placeholder="0x..."
            {...register("acceptedToken", {
              required: "Accepted token is required",
              validate: (value) => {
                if (!isAddress(value)) {
                  return "Invalid Ethereum address";
                }
                return true;
              },
            })}
          />
          {errors.acceptedToken && (
            <p className="text-sm text-destructive">{errors.acceptedToken.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="acceptedTokenOracle">Accepted Token Oracle (0x0 for USD-stables)</Label>
          <Input
            id="acceptedTokenOracle"
            placeholder="0x... or 0x0"
            {...register("acceptedTokenOracle")}
          />
          {errors.acceptedTokenOracle && (
            <p className="text-sm text-destructive">{errors.acceptedTokenOracle.message}</p>
          )}
        </div>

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
        </div>

        <div className="space-y-2">
          <Label htmlFor="toleranceBps">Tolerance (basis points, 0-10000)</Label>
          <Input
            id="toleranceBps"
            type="number"
            min="0"
            max="10000"
            placeholder="100"
            {...register("toleranceBps", {
              required: "Tolerance is required",
              min: { value: 0, message: "Tolerance must be at least 0" },
              max: { value: 10000, message: "Tolerance must be at most 10000" },
            })}
          />
          {errors.toleranceBps && (
            <p className="text-sm text-destructive">{errors.toleranceBps.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="maxOracleAge">Max Oracle Age (seconds)</Label>
          <Input
            id="maxOracleAge"
            type="number"
            min="1"
            placeholder="3600"
            {...register("maxOracleAge", {
              required: "Max oracle age is required",
              min: { value: 1, message: "Max oracle age must be at least 1" },
            })}
          />
          {errors.maxOracleAge && (
            <p className="text-sm text-destructive">{errors.maxOracleAge.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-4 border-t pt-4">
        <div className="space-y-2">
          <Label htmlFor="rewardBps">Reward BPS (0-10000, 0 = no rewards)</Label>
          <Input
            id="rewardBps"
            type="number"
            min="0"
            max="10000"
            placeholder="1000"
            {...register("rewardBps", {
              required: "Reward BPS is required",
              min: { value: 0, message: "Reward BPS must be at least 0" },
              max: { value: 10000, message: "Reward BPS must be at most 10000" },
            })}
          />
          {errors.rewardBps && (
            <p className="text-sm text-destructive">{errors.rewardBps.message}</p>
          )}
        </div>

        {parseInt(rewardBps || "0") > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Reward Tokens</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ token: "", tokenBps: "", oracle: "" })}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Token
              </Button>
            </div>

            {fields.map((field, index) => (
              <div key={field.id} className="grid gap-4 md:grid-cols-4 border p-4 rounded">
                <div className="space-y-2">
                  <Label>Token Address</Label>
                  <Input
                    placeholder="0x..."
                    {...register(`rewardTokens.${index}.token`, {
                      required: "Token address is required",
                      validate: (value) => {
                        if (!isAddress(value)) {
                          return "Invalid address";
                        }
                        return true;
                      },
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Token BPS</Label>
                  <Input
                    type="number"
                    min="0"
                    max="10000"
                    placeholder="5000"
                    {...register(`rewardTokens.${index}.tokenBps`, {
                      required: "Token BPS is required",
                      min: { value: 0, message: "Must be >= 0" },
                      max: { value: 10000, message: "Must be <= 10000" },
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Oracle (0x0 for USD-stables)</Label>
                  <Input
                    placeholder="0x... or 0x0"
                    {...register(`rewardTokens.${index}.oracle`)}
                  />
                </div>
                <div className="flex items-end">
                  {fields.length > 1 && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => remove(index)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}

            <p className="text-xs text-muted-foreground">
              Token BPS values must sum to 10000
            </p>
          </div>
        )}
      </div>

      {error && (
        <div className="text-sm text-destructive">
          Error: {error.message}
        </div>
      )}

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? "Creating..." : "Create Order"}
      </Button>
    </form>
  );
}

