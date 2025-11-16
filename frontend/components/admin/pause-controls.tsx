"use client";

import { Button } from "@/components/ui/button";
import { usePaused, usePause, useUnpause } from "@/lib/contracts/payment";
import { useToast } from "@/components/ui/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function PauseControls() {
  const { toast } = useToast();
  const { data: paused, isLoading } = usePaused();
  const { pause, isPending: isPausing, isSuccess: pauseSuccess } = usePause();
  const { unpause, isPending: isUnpausing, isSuccess: unpauseSuccess } = useUnpause();

  const handlePause = async () => {
    if (!confirm("Are you sure you want to pause the contract? This will prevent all payments.")) {
      return;
    }
    try {
      await pause();
      toast({
        title: "Transaction submitted",
        description: "Contract pause transaction has been submitted.",
      });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to pause contract",
        variant: "destructive",
      });
    }
  };

  const handleUnpause = async () => {
    if (!confirm("Are you sure you want to unpause the contract?")) {
      return;
    }
    try {
      await unpause();
      toast({
        title: "Transaction submitted",
        description: "Contract unpause transaction has been submitted.",
      });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to unpause contract",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Contract Status</CardTitle>
          <CardDescription>
            Current pause state of the payment contract
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : (
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded text-sm ${
                  paused
                    ? "bg-red-100 text-red-800"
                    : "bg-green-100 text-green-800"
                }`}
              >
                {paused ? "Paused" : "Active"}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pause Controls</CardTitle>
          <CardDescription>
            Pause or unpause the contract to control payments
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Button
              variant="destructive"
              onClick={handlePause}
              disabled={isPausing || (paused === true) || isLoading}
            >
              {isPausing ? "Pausing..." : "Pause Contract"}
            </Button>
            <Button
              onClick={handleUnpause}
              disabled={isUnpausing || (paused !== true) || isLoading}
            >
              {isUnpausing ? "Unpausing..." : "Unpause Contract"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            When paused, all payment functions will be disabled. Only the contract owner can pause/unpause.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

