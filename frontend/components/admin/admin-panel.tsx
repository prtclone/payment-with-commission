"use client";

import { useAccount } from "wagmi";
import { usePaymentContract } from "@/lib/contracts/payment";
import { useReadContract } from "wagmi";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TreasuryManagement } from "./treasury-management";
import { AllowlistManagement } from "./allowlist-management";
import { PauseControls } from "./pause-controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AdminPanel() {
  const { address } = useAccount();
  const contract = usePaymentContract();
  const { data: owner } = useReadContract({
    address: contract?.address,
    abi: contract?.abi,
    functionName: "owner",
    query: { enabled: !!contract },
  });

  const isAdmin = address && owner && typeof owner === "string" && address.toLowerCase() === owner.toLowerCase();

  if (!address) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>Please connect your wallet to access admin functions.</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="text-center py-8 text-destructive">
        <p>You are not authorized to access admin functions.</p>
        <p className="text-sm text-muted-foreground mt-2">
          Only the contract owner can access this page.
        </p>
      </div>
    );
  }

  return (
    <Tabs defaultValue="treasury" className="w-full">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="treasury">Treasury</TabsTrigger>
        <TabsTrigger value="allowlists">Allowlists</TabsTrigger>
        <TabsTrigger value="pause">Pause Controls</TabsTrigger>
      </TabsList>
      <TabsContent value="treasury">
        <TreasuryManagement />
      </TabsContent>
      <TabsContent value="allowlists">
        <AllowlistManagement />
      </TabsContent>
      <TabsContent value="pause">
        <PauseControls />
      </TabsContent>
    </Tabs>
  );
}

