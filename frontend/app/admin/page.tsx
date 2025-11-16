"use client";

import { Nav } from "@/components/layout/nav";
import { AdminPanel } from "@/components/admin/admin-panel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminPage() {
  return (
    <div className="min-h-screen">
      <Nav />
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <Card>
            <CardHeader>
              <CardTitle>Admin Dashboard</CardTitle>
              <CardDescription>
                Manage system settings and configurations (admin only)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AdminPanel />
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

