"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { RazorpayCheckoutButton } from "@/components/razorpay-checkout-button";
import { useCart } from "@/hooks/use-cart";
import { useAuth } from "@/providers/auth-provider";
import { formatINR } from "@/lib/format";
import { addressSchema, type AddressValues } from "@/lib/validations";
import type { Address } from "@/lib/types";

const FREE_SHIPPING = 500;
const FLAT_SHIPPING = 40;

export default function CheckoutPage() {
  const { user, loading } = useAuth();
  const { data: cart, isLoading } = useCart();

  const form = useForm<AddressValues>({
    resolver: zodResolver(addressSchema),
    mode: "onChange",
    defaultValues: {
      full_name: "",
      phone: "",
      line1: "",
      line2: "",
      city: "",
      state: "",
      pincode: "",
    },
  });

  if (loading || isLoading) return <Skeleton className="h-96 w-full" />;

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-xl font-semibold">Checkout</h1>
        <p className="mt-2 text-muted-foreground">Please sign in to check out.</p>
        <Button asChild className="mt-4">
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  const items = cart?.items ?? [];
  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-xl font-semibold">Your cart is empty</h1>
        <Button asChild variant="amazon" className="mt-4">
          <Link href="/">Continue shopping</Link>
        </Button>
      </div>
    );
  }

  const subtotal = cart?.subtotal ?? 0;
  const shipping = subtotal >= FREE_SHIPPING ? 0 : FLAT_SHIPPING;
  const total = subtotal + shipping;
  const address = form.watch() as Address;

  const fields: { name: keyof AddressValues; label: string; full?: boolean }[] = [
    { name: "full_name", label: "Full name" },
    { name: "phone", label: "Phone" },
    { name: "line1", label: "Address line 1", full: true },
    { name: "line2", label: "Address line 2 (optional)", full: true },
    { name: "city", label: "City" },
    { name: "state", label: "State" },
    { name: "pincode", label: "PIN code" },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card>
        <CardContent className="p-6">
          <h1 className="mb-4 text-xl font-semibold">Shipping address</h1>
          <form className="grid grid-cols-2 gap-4">
            {fields.map((f) => (
              <div
                key={f.name}
                className={`space-y-1.5 ${f.full ? "col-span-2" : ""}`}
              >
                <Label htmlFor={f.name}>{f.label}</Label>
                <Input id={f.name} {...form.register(f.name)} />
                {form.formState.errors[f.name] && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors[f.name]?.message}
                  </p>
                )}
              </div>
            ))}
          </form>
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardContent className="space-y-3 p-6">
          <h2 className="font-semibold">Order summary</h2>
          {items.map((item) => (
            <div key={item.product_id} className="flex justify-between text-sm">
              <span className="line-clamp-1 pr-2">
                {item.name} × {item.quantity}
              </span>
              <span>{formatINR(item.price * item.quantity)}</span>
            </div>
          ))}
          <Separator />
          <div className="flex justify-between text-sm">
            <span>Subtotal</span>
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

          <RazorpayCheckoutButton
            address={address}
            email={user.email}
            disabled={!form.formState.isValid}
          />
          <p className="text-center text-xs text-muted-foreground">
            Test mode — use UPI id <span className="font-mono">success@razorpay</span>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
