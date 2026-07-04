"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { apiFetch, ApiError } from "@/lib/api";
import type { Address, CreateOrderResponse, Order } from "@/lib/types";
import type {
  RazorpayOptions,
  RazorpaySuccessResponse,
} from "@/types/razorpay";

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface Props {
  address: Address;
  email?: string | null;
  disabled?: boolean;
}

export function RazorpayCheckoutButton({ address, email, disabled }: Props) {
  const router = useRouter();
  const qc = useQueryClient();
  const [loading, setLoading] = useState(false);

  async function pay() {
    setLoading(true);
    try {
      const ok = await loadRazorpay();
      if (!ok) {
        toast.error("Failed to load Razorpay. Check your connection.");
        return;
      }

      // 1. Create the Razorpay order server-side (total is recomputed there).
      const order = await apiFetch<CreateOrderResponse>(
        "/payments/create-order",
        { method: "POST", body: { address }, auth: true },
      );

      // 2. Open Razorpay Checkout (supports UPI; use test VPA success@razorpay).
      const options: RazorpayOptions = {
        key: order.razorpay_key_id,
        amount: order.amount,
        currency: order.currency,
        name: "Shopverse",
        description: "Order payment",
        order_id: order.razorpay_order_id,
        prefill: {
          name: address.full_name,
          email: email ?? undefined,
          contact: address.phone,
        },
        notes: { order_ref: order.order_ref },
        theme: { color: "#146eb4" },
        handler: (response: RazorpaySuccessResponse) => {
          void verify(order.order_ref, response);
        },
        modal: {
          ondismiss: () => {
            toast.info("Payment cancelled");
            setLoading(false);
          },
        },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not start payment";
      toast.error(message);
      setLoading(false);
    }
  }

  async function verify(
    orderRef: string,
    response: RazorpaySuccessResponse,
  ) {
    try {
      // 3. Verify signature server-side; the order is only created if valid.
      const created = await apiFetch<Order>("/payments/verify", {
        method: "POST",
        auth: true,
        body: {
          order_ref: orderRef,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        },
      });
      await qc.invalidateQueries({ queryKey: ["cart"] });
      await qc.invalidateQueries({ queryKey: ["orders"] });
      toast.success("Payment successful! Order placed.");
      router.push(`/orders/${created.id}`);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Payment verification failed";
      toast.error(message);
      setLoading(false);
    }
  }

  return (
    <Button
      variant="amazon"
      size="lg"
      className="w-full"
      disabled={disabled || loading}
      onClick={pay}
    >
      {loading ? "Processing…" : "Pay with UPI / Card"}
    </Button>
  );
}
