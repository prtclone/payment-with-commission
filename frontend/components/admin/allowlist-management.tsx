"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePaymentContract } from "@/lib/contracts/payment";
import { useWriteContract, useWaitForTransactionReceipt, useReadContract } from "wagmi";
import { useToast } from "@/components/ui/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Address, isAddress } from "viem";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type FormData = {
  address: string;
};

export function AllowlistManagement() {
  const contract = usePaymentContract();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });
  const { toast } = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<FormData>();

  const handleSetUsdStable = async (data: FormData, allowed: boolean) => {
    try {
      if (!contract) throw new Error("Contract not configured");
      if (!isAddress(data.address)) {
        throw new Error("Invalid address");
      }

      writeContract({
        address: contract.address,
        abi: contract.abi,
        functionName: "setUsdStable",
        args: [data.address as Address, allowed],
      });

      toast({
        title: "Transaction submitted",
        description: `USD stable ${allowed ? "added to" : "removed from"} allowlist.`,
      });

      if (isSuccess) {
        reset();
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to update allowlist",
        variant: "destructive",
      });
    }
  };

  const handleSetOracleAllowed = async (data: FormData, allowed: boolean) => {
    try {
      if (!contract) throw new Error("Contract not configured");
      if (!isAddress(data.address)) {
        throw new Error("Invalid address");
      }

      writeContract({
        address: contract.address,
        abi: contract.abi,
        functionName: "setOracleAllowed",
        args: [data.address as Address, allowed],
      });

      toast({
        title: "Transaction submitted",
        description: `Oracle ${allowed ? "added to" : "removed from"} allowlist.`,
      });

      if (isSuccess) {
        reset();
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to update allowlist",
        variant: "destructive",
      });
    }
  };

  return (
    <Tabs defaultValue="usd-stable" className="w-full">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="usd-stable">USD Stable Tokens</TabsTrigger>
        <TabsTrigger value="oracles">Oracles</TabsTrigger>
      </TabsList>
      <TabsContent value="usd-stable">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>USD Stable Token Allowlist</CardTitle>
              <CardDescription>
                Add or remove tokens from the USD stable allowlist
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSubmit((data) => handleSetUsdStable(data, true))}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <Label htmlFor="usd-stable-address">Token Address</Label>
                  <Input
                    id="usd-stable-address"
                    placeholder="0x..."
                    {...register("address", {
                      required: "Address is required",
                      validate: (value) => {
                        if (!isAddress(value)) {
                          return "Invalid Ethereum address";
                        }
                        return true;
                      },
                    })}
                  />
                  {errors.address && (
                    <p className="text-sm text-destructive">{errors.address.message}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={isPending || isConfirming}>
                    {isPending || isConfirming ? "Processing..." : "Add to Allowlist"}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={handleSubmit((data) => handleSetUsdStable(data, false))}
                    disabled={isPending || isConfirming}
                  >
                    Remove from Allowlist
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </TabsContent>
      <TabsContent value="oracles">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Oracle Allowlist</CardTitle>
              <CardDescription>
                Add or remove oracles from the allowlist
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSubmit((data) => handleSetOracleAllowed(data, true))}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <Label htmlFor="oracle-address">Oracle Address</Label>
                  <Input
                    id="oracle-address"
                    placeholder="0x..."
                    {...register("address", {
                      required: "Address is required",
                      validate: (value) => {
                        if (!isAddress(value)) {
                          return "Invalid Ethereum address";
                        }
                        return true;
                      },
                    })}
                  />
                  {errors.address && (
                    <p className="text-sm text-destructive">{errors.address.message}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={isPending || isConfirming}>
                    {isPending || isConfirming ? "Processing..." : "Add to Allowlist"}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={handleSubmit((data) => handleSetOracleAllowed(data, false))}
                    disabled={isPending || isConfirming}
                  >
                    Remove from Allowlist
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </TabsContent>
      {error && (
        <div className="text-sm text-destructive mt-4">
          Error: {error.message}
        </div>
      )}
    </Tabs>
  );
}

