"use client";

import { Nav } from "@/components/layout/nav";
import { useParams } from "next/navigation";
import { ReferrerDetails } from "@/components/referrers/referrer-details";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ReferrerDetailPage() {
  const params = useParams();
  const referrerId = params.referrerId as string;

  // Convert string to bytes32 if needed
  let referrerIdBytes32: `0x${string}`;
  if (referrerId.startsWith("0x")) {
    referrerIdBytes32 = referrerId as `0x${string}`;
  } else {
    // This is a simplified conversion - in production you'd want proper padding
    referrerIdBytes32 = `0x${referrerId.padStart(64, "0")}` as `0x${string}`;
  }

  return (
    <div className="min-h-screen">
      <Nav />
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <Card>
            <CardHeader>
              <CardTitle>Referrer Details</CardTitle>
              <CardDescription>
                View referrer information and lineage
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ReferrerDetails referrerId={referrerIdBytes32} />
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

