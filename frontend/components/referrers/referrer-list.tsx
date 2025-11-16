"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { formatAddress, formatBytes32 } from "@/lib/utils";
import { useAccount } from "wagmi";
import { useRegistryOwner } from "@/lib/contracts/registry";
import { Address } from "viem";

// This is a placeholder - in a real app, you'd need to track referrer IDs
// For now, we'll show a message that referrers need to be tracked off-chain
// or you'd need to emit events and index them
export function ReferrerList() {
  const { address } = useAccount();
  const { data: owner } = useRegistryOwner();

  const isAdmin = address && owner && typeof owner === "string" && address.toLowerCase() === owner.toLowerCase();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Referrer Registry</CardTitle>
        <CardDescription>
          View and manage referrers in the registry
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="text-center py-8 text-muted-foreground">
          <p className="mb-4">
            Referrer list requires event indexing or off-chain tracking.
          </p>
          <p className="text-sm">
            To view referrers, you can query by referrer ID on the detail page.
          </p>
          <div className="mt-4">
            <Link href="/referrers/register">
              <Button variant="outline">Register New Referrer</Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

