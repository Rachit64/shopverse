"use client";

import Image from "next/image";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { useOrder } from "@/hooks/use-orders";
import { formatDate, formatINR } from "@/lib/format";

export function OrderDetail({ id }: { id: string }) {
  const { data: order, isLoading, isError } = useOrder(id);

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (isError || !order) {
    return (
      <div className="py-16 text-center">
        <p className="text-destructive">Order not found.</p>
        <Button asChild variant="link" className="mt-2">
          <Link href="/orders">Back to orders</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {order.status === "PAID" && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-green-800">
          <CheckCircle2 className="h-5 w-5" />
          <span className="font-medium">
            Payment successful — your order is confirmed.
          </span>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Order #{order.id.slice(0, 8)}</h1>
          <p className="text-sm text-muted-foreground">
            Placed {formatDate(order.created_at)}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <Card>
        <CardContent className="divide-y p-6">
          {order.items.map((item) => (
            <div key={item.product_id} className="flex gap-4 py-3">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
                <Image
                  src={item.image ?? "https://picsum.photos/seed/placeholder/200/200"}
                  alt={item.name}
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">{item.name}</p>
                <p className="text-sm text-muted-foreground">
                  Qty {item.quantity} · {formatINR(item.price)}
                </p>
              </div>
              <span className="text-sm font-semibold">
                {formatINR(item.price * item.quantity)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardContent className="space-y-1 p-6 text-sm">
            <h2 className="mb-2 font-semibold">Shipping address</h2>
            <p>{order.address.full_name}</p>
            <p>{order.address.line1}</p>
            {order.address.line2 && <p>{order.address.line2}</p>}
            <p>
              {order.address.city}, {order.address.state} {order.address.pincode}
            </p>
            <p>Phone: {order.address.phone}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-2 p-6 text-sm">
            <h2 className="mb-2 font-semibold">Payment summary</h2>
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatINR(order.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Shipping</span>
              <span>
                {order.shipping_fee === 0
                  ? "FREE"
                  : formatINR(order.shipping_fee)}
              </span>
            </div>
            <Separator />
            <div className="flex justify-between font-semibold">
              <span>Total</span>
              <span>{formatINR(order.total)}</span>
            </div>
            {order.razorpay_payment_id && (
              <p className="pt-2 text-xs text-muted-foreground">
                Payment id: {order.razorpay_payment_id}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
