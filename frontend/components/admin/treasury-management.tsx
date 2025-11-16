"use client";

import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTreasury, useSetTreasury } from "@/lib/contracts/payment";
import { useToast } from "@/components/ui/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatAddress } from "@/lib/utils";
import { Address, isAddress } from "viem";

type FormData = {
  treasury: string;
};

export function TreasuryManagement() {
  const { toast } = useToast();
  const { data: treasury, isLoading } = useTreasury();
  const { setTreasury, isPending, isSuccess, error } = useSetTreasury();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    defaultValues: {
      treasury: (typeof treasury === "string" ? treasury : "") || "",
    },
  });

  const onSubmit = async (data: FormData) => {
    try {
      if (!isAddress(data.treasury)) {
        throw new Error("Invalid treasury address");
      }

      await setTreasury(data.treasury as Address);

      toast({
        title: "Transaction submitted",
        description: "Treasury update transaction has been submitted.",
      });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to set treasury",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Current Treasury</CardTitle>
          <CardDescription>
            The address that receives payments after rewards are distributed
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : (
            <p className="font-mono text-sm">{treasury && typeof treasury === "string" ? formatAddress(treasury) : "Not set"}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Update Treasury</CardTitle>
          <CardDescription>
            Set a new treasury address (admin only)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="treasury">Treasury Address</Label>
              <Input
                id="treasury"
                placeholder="0x..."
                {...register("treasury", {
                  required: "Treasury address is required",
                  validate: (value) => {
                    if (!isAddress(value)) {
                      return "Invalid Ethereum address";
                    }
                    return true;
                  },
                })}
              />
              {errors.treasury && (
                <p className="text-sm text-destructive">{errors.treasury.message}</p>
              )}
            </div>

            {error && (
              <div className="text-sm text-destructive">
                Error: {error.message}
              </div>
            )}

            <Button type="submit" disabled={isPending}>
              {isPending ? "Updating..." : "Update Treasury"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

