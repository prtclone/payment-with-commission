"use client";

import { useOrder, useCancelOrder } from "@/lib/contracts/payment";
import { formatAddress, formatBytes32, formatTokenAmount } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PayOrderForm } from "./pay-order-form";
import { useAccount } from "wagmi";
import { usePaymentContract } from "@/lib/contracts/payment";
import { useReadContract } from "wagmi";
import { Address } from "viem";
import { Loading } from "@/components/ui/loading";
import { ErrorMessage } from "@/components/ui/error-message";
import type { Payment } from "../../typechain-types/contracts/Payment";
type OrderStructOutput = Payment.OrderStructOutput;

interface OrderDetailsProps {
  orderId: `0x${string}`;
}

export function OrderDetails({ orderId }: OrderDetailsProps) {
  const { data: order, isLoading, error } = useOrder(orderId);
  const { address } = useAccount();
  const contract = usePaymentContract();
  const { data: owner } = useReadContract({
    address: contract?.address,
    abi: contract?.abi,
    functionName: "owner",
    query: { enabled: !!contract },
  });

  const isAdmin = Boolean(address && owner && typeof owner === "string" && address.toLowerCase() === owner.toLowerCase());
  const { cancelOrder, isPending: isCancelling } = useCancelOrder();

  const handleCancel = async () => {
    if (!confirm("Are you sure you want to cancel this order?")) {
      return;
    }
    try {
      await cancelOrder(orderId);
    } catch (err: any) {
      console.error("Failed to cancel order:", err);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loading />
      </div>
    );
  }

  if (error) {
    return <ErrorMessage message={error.message || "Failed to load order"} />;
  }

  if (!order || typeof order !== "object" || !("status" in order)) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Order not found
      </div>
    );
  }

  const orderData = order as OrderStructOutput;
  const statusLabels = ["Pending", "Paid", "Cancelled"];
  const status = statusLabels[Number(orderData.status)] || "Unknown";
  const isPending = BigInt(orderData.status) === 0n;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Order {formatBytes32(orderData.orderId)}</h2>
          <span
            className={`inline-block mt-2 px-3 py-1 rounded text-sm ${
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
        {isAdmin && isPending && (
          <Button variant="destructive" onClick={handleCancel} disabled={isCancelling}>
            {isCancelling ? "Cancelling..." : "Cancel Order"}
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Price</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              ${(Number(orderData.priceUsd) / 1e8).toFixed(2)} USD
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Accepted Token</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-sm break-all">{orderData.acceptedToken}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Referrer ID</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-sm break-all">{formatBytes32(orderData.referrerId)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Tolerance</CardTitle>
          </CardHeader>
          <CardContent>
            <p>{Number(orderData.toleranceBps) / 100}%</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Max Oracle Age</CardTitle>
          </CardHeader>
          <CardContent>
            <p>{Number(orderData.maxOracleAge)} seconds</p>
          </CardContent>
        </Card>

        {orderData.acceptedTokenOracle !== "0x0000000000000000000000000000000000000000" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Accepted Token Oracle</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-sm break-all">{orderData.acceptedTokenOracle}</p>
            </CardContent>
          </Card>
        )}
      </div>

      {orderData.referral.rewardBps > 0n && (
        <Card>
          <CardHeader>
            <CardTitle>Referral Configuration</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <p>
                <span className="font-semibold">Reward BPS:</span> {Number(orderData.referral.rewardBps)} ({Number(orderData.referral.rewardBps) / 100}%)
              </p>
              <div className="space-y-2">
                <p className="font-semibold">Reward Tokens:</p>
                {orderData.referral.rewardTokens.map((token, index) => (
                  <div key={index} className="pl-4 border-l-2">
                    <p className="font-mono text-sm">{token}</p>
                    <p className="text-sm text-muted-foreground">
                      Share: {Number(orderData.referral.tokenBps[index]) / 100}% | Oracle:{" "}
                      {orderData.referral.tokenOracles[index] === "0x0000000000000000000000000000000000000000"
                        ? "USD-stable (no oracle)"
                        : orderData.referral.tokenOracles[index]}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {isPending && (
        <Card>
          <CardHeader>
            <CardTitle>Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="pay">
              <TabsList>
                <TabsTrigger value="pay">Pay Order</TabsTrigger>
              </TabsList>
              <TabsContent value="pay">
                <PayOrderForm orderId={orderId} order={orderData} />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

