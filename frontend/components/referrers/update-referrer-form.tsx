"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpdateReferrer } from "@/lib/contracts/registry";
import { useToast } from "@/components/ui/use-toast";
import { Address, isAddress } from "viem";

type FormData = {
  account: string;
};

interface UpdateReferrerFormProps {
  referrerId: `0x${string}`;
  currentAccount: Address;
}

export function UpdateReferrerForm({ referrerId, currentAccount }: UpdateReferrerFormProps) {
  const { toast } = useToast();
  const { updateReferrer, isPending, isSuccess, error } = useUpdateReferrer();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    defaultValues: {
      account: currentAccount,
    },
  });

  const onSubmit = async (data: FormData) => {
    try {
      if (!isAddress(data.account)) {
        throw new Error("Invalid account address");
      }

      await updateReferrer(referrerId, data.account as Address);

      toast({
        title: "Transaction submitted",
        description: "Referrer update transaction has been submitted.",
      });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to update referrer",
        variant: "destructive",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4">
      <div className="space-y-2">
        <Label htmlFor="account">New Account Address</Label>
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

      {error && (
        <div className="text-sm text-destructive">
          Error: {error.message}
        </div>
      )}

      <Button type="submit" disabled={isPending}>
        {isPending ? "Updating..." : "Update Referrer"}
      </Button>
    </form>
  );
}

