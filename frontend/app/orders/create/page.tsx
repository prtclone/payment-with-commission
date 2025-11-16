"use client";

import { Nav } from "@/components/layout/nav";
import { OrderForm } from "@/components/orders/order-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function CreateOrderPage() {
  return (
    <div className="min-h-screen">
      <Nav />
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <Card>
            <CardHeader>
              <CardTitle>Create Order</CardTitle>
              <CardDescription>
                Create a new payment order (admin only)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <OrderForm />
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

