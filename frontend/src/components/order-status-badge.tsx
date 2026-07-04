import { Badge } from "@/components/ui/badge";
import type { OrderStatus } from "@/lib/types";

const VARIANT: Record<
  OrderStatus,
  "default" | "secondary" | "destructive" | "success"
> = {
  PENDING: "secondary",
  PAID: "success",
  SHIPPED: "default",
  DELIVERED: "success",
  CANCELLED: "destructive",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={VARIANT[status]}>{status}</Badge>;
}
