import { Nav } from "@/components/layout/nav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="min-h-screen">
      <Nav />
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl font-bold mb-4">Payment & Commission System</h1>
          <p className="text-muted-foreground mb-8">
            Manage orders and referrer registry for the payment system.
          </p>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Orders</CardTitle>
                <CardDescription>
                  View, create, and manage payment orders
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Link href="/orders">
                  <Button>View Orders</Button>
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Referrers</CardTitle>
                <CardDescription>
                  Manage referrer registry and hierarchy
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Link href="/referrers">
                  <Button>View Referrers</Button>
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Admin</CardTitle>
                <CardDescription>
                  Admin functions for system management
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Link href="/admin">
                  <Button variant="outline">Admin Panel</Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

