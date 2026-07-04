"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { CartItemRow } from "@/components/cart-item-row";
import { useCart } from "@/hooks/use-cart";
import { useAuth } from "@/providers/auth-provider";
import { formatINR } from "@/lib/format";

const FREE_SHIPPING = 500;
const FLAT_SHIPPING = 40;

export default function CartPage() {
  const { user, loading } = useAuth();
  const { data: cart, isLoading } = useCart();

  if (loading) return <Skeleton className="h-64 w-full" />;

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-xl font-semibold">Your cart</h1>
        <p className="mt-2 text-muted-foreground">
          Please sign in to view your cart.
        </p>
        <Button asChild className="mt-4">
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  const items = cart?.items ?? [];
  const subtotal = cart?.subtotal ?? 0;
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING ? 0 : FLAT_SHIPPING;
  const total = subtotal + shipping;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-xl font-semibold">Your cart is empty</h1>
        <p className="mt-2 text-muted-foreground">
          Browse our products and add something you like.
        </p>
        <Button asChild variant="amazon" className="mt-4">
          <Link href="/">Continue shopping</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardContent className="divide-y p-6">
          <h1 className="pb-4 text-xl font-semibold">Shopping cart</h1>
          {items.map((item) => (
            <CartItemRow key={item.product_id} item={item} />
          ))}
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardContent className="space-y-3 p-6">
          <h2 className="font-semibold">Order summary</h2>
          <div className="flex justify-between text-sm">
            <span>Subtotal ({cart?.item_count} items)</span>
            <span>{formatINR(subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span>Shipping</span>
            <span>{shipping === 0 ? "FREE" : formatINR(shipping)}</span>
          </div>
          <Separator />
          <div className="flex justify-between font-semibold">
            <span>Total</span>
            <span>{formatINR(total)}</span>
          </div>
          <Button asChild variant="amazon" size="lg" className="w-full">
            <Link href="/checkout">Proceed to checkout</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
