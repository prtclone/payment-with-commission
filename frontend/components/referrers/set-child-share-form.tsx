"use client";

import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSetChildShare } from "@/lib/contracts/registry";
import { useToast } from "@/components/ui/use-toast";
import { isHex, pad, toHex } from "viem";

type FormData = {
  childId: string;
  shareBps: string;
};

interface SetChildShareFormProps {
  referrerId: `0x${string}`;
}

export function SetChildShareForm({ referrerId }: SetChildShareFormProps) {
  const { toast } = useToast();
  const { setChildShare, isPending, isSuccess, error } = useSetChildShare();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>();

  const onSubmit = async (data: FormData) => {
    try {
      // Validate childId
      let childId: `0x${string}`;
      if (data.childId.startsWith("0x")) {
        if (!isHex(data.childId) || data.childId.length !== 66) {
          throw new Error("Child ID must be a valid 32-byte hex string");
        }
        childId = data.childId as `0x${string}`;
      } else {
        const hex = toHex(data.childId);
        childId = pad(hex, { size: 32 }) as `0x${string}`;
      }

      // Validate shareBps (0-10000)
      const shareBps = parseInt(data.shareBps);
      if (isNaN(shareBps) || shareBps < 0 || shareBps > 10000) {
        throw new Error("Share must be between 0 and 10000 basis points");
      }

      await setChildShare(childId, shareBps);

      toast({
        title: "Transaction submitted",
        description: "Child share update transaction has been submitted.",
      });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to set child share",
        variant: "destructive",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4">
      <div className="space-y-2">
        <Label htmlFor="childId">Child Referrer ID (bytes32)</Label>
        <Input
          id="childId"
          placeholder="0x..."
          {...register("childId", {
            required: "Child ID is required",
          })}
        />
        {errors.childId && (
          <p className="text-sm text-destructive">{errors.childId.message}</p>
        )}
        <p className="text-xs text-muted-foreground">
          The child referrer for which you want to set the share percentage
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="shareBps">Child Share (basis points, 0-10000)</Label>
        <Input
          id="shareBps"
          type="number"
          min="0"
          max="10000"
          placeholder="5000"
          {...register("shareBps", {
            required: "Share is required",
            min: { value: 0, message: "Share must be at least 0" },
            max: { value: 10000, message: "Share must be at most 10000" },
          })}
        />
        {errors.shareBps && (
          <p className="text-sm text-destructive">{errors.shareBps.message}</p>
        )}
        <p className="text-xs text-muted-foreground">
          Percentage the child keeps (e.g., 5000 = 50%)
        </p>
      </div>

      {error && (
        <div className="text-sm text-destructive">
          Error: {error.message}
        </div>
      )}

      <Button type="submit" disabled={isPending}>
        {isPending ? "Setting..." : "Set Child Share"}
      </Button>
    </form>
  );
}

