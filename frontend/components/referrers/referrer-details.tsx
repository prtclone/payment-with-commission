"use client";

import { useReferrer, useLineage, useRegistryOwner } from "@/lib/contracts/registry";
import { formatAddress, formatBytes32 } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UpdateReferrerForm } from "./update-referrer-form";
import { SetChildShareForm } from "./set-child-share-form";
import { useAccount } from "wagmi";
import { Address } from "viem";
import { Loading } from "@/components/ui/loading";
import { ErrorMessage } from "@/components/ui/error-message";

interface ReferrerDetailsProps {
  referrerId: `0x${string}`;
}

export function ReferrerDetails({ referrerId }: ReferrerDetailsProps) {
  const { data: referrer, isLoading, error } = useReferrer(referrerId);
  const { data: lineage } = useLineage(referrerId);
  const { address } = useAccount();
  const { data: owner } = useRegistryOwner();

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loading />
      </div>
    );
  }

  if (error) {
    return <ErrorMessage message={error.message || "Failed to load referrer"} />;
  }

  if (!referrer || typeof referrer !== "object" || !("account" in referrer) || !("parentId" in referrer) || !referrer.account || referrer.account === "0x0000000000000000000000000000000000000000") {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>Referrer not found</p>
      </div>
    );
  }

  const account: Address = referrer.account as Address;
  const parentId: `0x${string}` = (referrer.parentId as string) as `0x${string}`;
  const ownerAddress = typeof owner === "string" ? owner : null;
  const isAdmin = Boolean(address && ownerAddress && address.toLowerCase() === ownerAddress.toLowerCase());
  const isSelf = Boolean(address && account && address.toLowerCase() === account.toLowerCase());

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Referrer ID</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-sm break-all">{formatBytes32(referrerId)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Account</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-sm">{formatAddress(account)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Parent ID</CardTitle>
          </CardHeader>
          <CardContent>
            {parentId === "0x0000000000000000000000000000000000000000000000000000000000000000" ? (
              <p className="text-muted-foreground">Leader (no parent)</p>
            ) : (
              <p className="font-mono text-sm break-all">{formatBytes32(parentId)}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {lineage && Array.isArray(lineage) && lineage.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Lineage</CardTitle>
            <CardDescription>
              Hierarchical path from this referrer to the leader
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {lineage.map((id, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span className="text-sm font-mono">{formatBytes32(String(id))}</span>
                  {index < lineage.length - 1 && (
                    <span className="text-muted-foreground">→</span>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {(isAdmin || isSelf) && (
        <Card>
          <CardHeader>
            <CardTitle>Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="update">
              <TabsList>
                <TabsTrigger value="update">Update Account</TabsTrigger>
                {isAdmin && (
                  <TabsTrigger value="childShare">Set Child Share</TabsTrigger>
                )}
              </TabsList>
              <TabsContent value="update">
                <UpdateReferrerForm referrerId={referrerId} currentAccount={account} />
              </TabsContent>
              {isAdmin && (
                <TabsContent value="childShare">
                  <SetChildShareForm referrerId={referrerId} />
                </TabsContent>
              )}
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
