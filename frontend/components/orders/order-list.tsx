"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useOrder } from "@/lib/contracts/payment";
import { formatBytes32 } from "@/lib/utils";
import { isHex, pad, toHex } from "viem";
import Link from "next/link";
import { Loading } from "@/components/ui/loading";
import { ErrorMessage } from "@/components/ui/error-message";

export function OrderList() {
  const [orderIdInput, setOrderIdInput] = useState("");
  const [orderId, setOrderId] = useState<`0x${string}` | undefined>();

  const handleSearch = () => {
    if (!orderIdInput) {
      setOrderId(undefined);
      return;
    }

    try {
      let id: `0x${string}`;
      if (orderIdInput.startsWith("0x")) {
        if (!isHex(orderIdInput) || orderIdInput.length !== 66) {
          alert("Invalid order ID format. Must be 0x followed by 64 hex characters.");
          return;
        }
        id = orderIdInput as `0x${string}`;
      } else {
        const hex = toHex(orderIdInput);
        id = pad(hex, { size: 32 }) as `0x${string}`;
      }
      setOrderId(id);
    } catch (err) {
      alert("Invalid order ID format");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Orders</CardTitle>
        <CardDescription>
          Search for orders by order ID
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <div className="flex-1 space-y-2">
            <Label htmlFor="orderId">Order ID (bytes32)</Label>
            <Input
              id="orderId"
              placeholder="0x..."
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleSearch();
                }
              }}
            />
          </div>
          <div className="flex items-end">
            <Button onClick={handleSearch}>Search</Button>
          </div>
        </div>

        {orderId && <OrderCard orderId={orderId} />}

        <div className="text-center py-8 text-muted-foreground">
          <p className="mb-4">
            Order list requires event indexing or off-chain tracking.
          </p>
          <p className="text-sm">
            To view orders, search by order ID above or use the order detail page.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function OrderCard({ orderId }: { orderId: `0x${string}` }) {
  const { data: order, isLoading, error } = useOrder(orderId);

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loading size="sm" />
      </div>
    );
  }

  if (error) {
    return <ErrorMessage message={error.message || "Failed to load order"} />;
  }

  if (!order || typeof order !== "object" || !("status" in order)) {
    return (
      <div className="text-center py-4 text-muted-foreground">
        Order not found
      </div>
    );
  }

  const orderData = order as { status: bigint; orderId: string; priceUsd: bigint; acceptedToken: string; referrerId: string; toleranceBps: bigint };
  const statusLabels = ["Pending", "Paid", "Cancelled"];
  const status = statusLabels[Number(orderData.status)] || "Unknown";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Order {formatBytes32(orderData.orderId)}</CardTitle>
          <span
            className={`px-2 py-1 rounded text-xs ${
              status === "Paid"
                ? "bg-green-100 text-green-800"
                : status === "Cancelled"
                ? "bg-red-100 text-red-800"
                : "bg-yellow-100 text-yellow-800"
            }`}
          >
            {status}
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-2 text-sm">
        <div>
          <span className="font-semibold">Price (USD):</span>{" "}
          {(Number(orderData.priceUsd) / 1e8).toFixed(2)}
        </div>
        <div>
          <span className="font-semibold">Accepted Token:</span>{" "}
          <span className="font-mono">{orderData.acceptedToken}</span>
        </div>
        <div>
          <span className="font-semibold">Referrer ID:</span>{" "}
          <span className="font-mono">{formatBytes32(orderData.referrerId)}</span>
        </div>
        <div>
          <span className="font-semibold">Tolerance:</span>{" "}
          {Number(orderData.toleranceBps) / 100}%
        </div>
      </div>
      <div className="mt-4">
        <Link href={`/orders/${orderId}`}>
            <Button variant="outline" size="sm">
              View Details
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

