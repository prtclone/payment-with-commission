"use client";

import { Nav } from "@/components/layout/nav";
import { useParams } from "next/navigation";
import { OrderDetails } from "@/components/orders/order-details";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isHex, pad, toHex } from "viem";

export default function OrderDetailPage() {
  const params = useParams();
  const orderIdParam = params.orderId as string;

  // Convert string to bytes32 if needed
  let orderId: `0x${string}`;
  if (orderIdParam.startsWith("0x")) {
    if (!isHex(orderIdParam) || orderIdParam.length !== 66) {
      return (
        <div className="min-h-screen">
          <Nav />
          <main className="container mx-auto px-4 py-8">
            <div className="text-center text-destructive">
              Invalid order ID format
            </div>
          </main>
        </div>
      );
    }
    orderId = orderIdParam as `0x${string}`;
  } else {
    const hex = toHex(orderIdParam);
    orderId = pad(hex, { size: 32 }) as `0x${string}`;
  }

  return (
    <div className="min-h-screen">
      <Nav />
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <Card>
            <CardHeader>
              <CardTitle>Order Details</CardTitle>
              <CardDescription>
                View order information and payment status
              </CardDescription>
            </CardHeader>
            <CardContent>
              <OrderDetails orderId={orderId} />
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

