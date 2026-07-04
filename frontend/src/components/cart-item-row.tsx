"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/format";
import type { CartItem } from "@/lib/types";
import { useRemoveCartItem, useUpsertCartItem } from "@/hooks/use-cart";

export function CartItemRow({ item }: { item: CartItem }) {
  const upsert = useUpsertCartItem();
  const remove = useRemoveCartItem();
  const image = item.image ?? "https://picsum.photos/seed/placeholder/200/200";
  const busy = upsert.isPending || remove.isPending;

  async function setQuantity(quantity: number) {
    if (quantity < 1 || quantity > item.stock) return;
    try {
      await upsert.mutateAsync({ product_id: item.product_id, quantity });
    } catch {
      toast.error("Could not update quantity");
    }
  }

  async function onRemove() {
    try {
      await remove.mutateAsync(item.product_id);
      toast.success("Removed from cart");
    } catch {
      toast.error("Could not remove item");
    }
  }

  return (
    <div className="flex gap-4 py-4">
      <Link
        href={`/products/${item.product_id}`}
        className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md bg-muted"
      >
        <Image src={image} alt={item.name} fill sizes="96px" className="object-cover" />
      </Link>

      <div className="flex flex-1 flex-col">
        <Link
          href={`/products/${item.product_id}`}
          className="line-clamp-2 text-sm font-medium hover:text-[hsl(var(--amazon-blue))]"
        >
          {item.name}
        </Link>
        <p className="mt-1 text-sm text-price">{formatINR(item.price)}</p>
        {item.stock < 5 && (
          <p className="mt-0.5 text-xs text-destructive">
            Only {item.stock} left in stock
          </p>
        )}

        <div className="mt-auto flex items-center gap-3 pt-2">
          <div className="flex items-center rounded-md border">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              disabled={busy || item.quantity <= 1}
              onClick={() => setQuantity(item.quantity - 1)}
              aria-label="Decrease quantity"
            >
              <Minus className="h-3.5 w-3.5" />
            </Button>
            <span className="w-8 text-center text-sm">{item.quantity}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              disabled={busy || item.quantity >= item.stock}
              onClick={() => setQuantity(item.quantity + 1)}
              aria-label="Increase quantity"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            disabled={busy}
            onClick={onRemove}
          >
            <Trash2 className="h-4 w-4" /> Remove
          </Button>
        </div>
      </div>

      <div className="text-right text-sm font-semibold">
        {formatINR(item.price * item.quantity)}
      </div>
    </div>
  );
}
