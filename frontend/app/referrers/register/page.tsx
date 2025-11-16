"use client";

import { Nav } from "@/components/layout/nav";
import { ReferrerForm } from "@/components/referrers/referrer-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function RegisterReferrerPage() {
  return (
    <div className="min-h-screen">
      <Nav />
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <Card>
            <CardHeader>
              <CardTitle>Register Referrer</CardTitle>
              <CardDescription>
                Register a new referrer in the registry (admin only)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ReferrerForm />
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

