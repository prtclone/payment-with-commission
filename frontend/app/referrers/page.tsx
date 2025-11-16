"use client";

import { Nav } from "@/components/layout/nav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ReferrerList } from "@/components/referrers/referrer-list";

export default function ReferrersPage() {
  return (
    <div className="min-h-screen">
      <Nav />
      <main className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">Referrers</h1>
            <p className="text-muted-foreground">
              Manage referrer registry and hierarchy
            </p>
          </div>
          <Link href="/referrers/register">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Register Referrer
            </Button>
          </Link>
        </div>

        <ReferrerList />
      </main>
    </div>
  );
}

