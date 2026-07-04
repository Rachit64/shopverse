"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { useOrders } from "@/hooks/use-orders";
import { useAuth } from "@/providers/auth-provider";
import { formatDate, formatINR } from "@/lib/format";

export default function OrdersPage() {
  const { user, loading } = useAuth();
  const { data: orders, isLoading } = useOrders();

  if (loading) return <Skeleton className="h-64 w-full" />;

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-xl font-semibold">Your orders</h1>
        <p className="mt-2 text-muted-foreground">
          Please sign in to view your orders.
        </p>
        <Button asChild className="mt-4">
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  const list = orders ?? [];
  if (list.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-xl font-semibold">No orders yet</h1>
        <Button asChild variant="amazon" className="mt-4">
          <Link href="/">Start shopping</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-xl font-semibold">Your orders</h1>
      {list.map((order) => (
        <Card key={order.id}>
          <CardContent className="flex flex-wrap items-center gap-4 p-5">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium">
                  Order #{order.id.slice(0, 8)}
                </span>
                <OrderStatusBadge status={order.status} />
              </div>
              <p className="text-sm text-muted-foreground">
                Placed {formatDate(order.created_at)} · {order.items.length} item
                {order.items.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold">{formatINR(order.total)}</p>
              <Button asChild variant="link" size="sm" className="h-auto p-0">
                <Link href={`/orders/${order.id}`}>View details</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
