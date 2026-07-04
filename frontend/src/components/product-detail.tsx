"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Star, Minus, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR } from "@/lib/format";
import { useProduct } from "@/hooks/use-products";
import { useUpsertCartItem } from "@/hooks/use-cart";
import { useAuth } from "@/providers/auth-provider";

export function ProductDetail({ id }: { id: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const { data: product, isLoading, isError } = useProduct(id);
  const upsert = useUpsertCartItem();
  const [selected, setSelected] = useState(0);
  const [quantity, setQuantity] = useState(1);

  if (isLoading) {
    return (
      <div className="grid gap-8 md:grid-cols-2">
        <Skeleton className="aspect-square w-full rounded-xl" />
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-6 w-1/4" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return <p className="text-destructive">Product not found.</p>;
  }

  const images =
    product.images.length > 0
      ? product.images
      : ["https://picsum.photos/seed/placeholder/800/800"];

  async function ensureInCart(): Promise<boolean> {
    if (!user) {
      toast.info("Please sign in to continue");
      router.push("/login");
      return false;
    }
    await upsert.mutateAsync({ product_id: product!.id, quantity });
    return true;
  }

  async function addToCart() {
    try {
      if (await ensureInCart()) toast.success("Added to cart");
    } catch {
      toast.error("Could not add to cart");
    }
  }

  async function buyNow() {
    try {
      if (await ensureInCart()) router.push("/checkout");
    } catch {
      toast.error("Could not proceed to checkout");
    }
  }

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="space-y-3">
        <div className="relative aspect-square overflow-hidden rounded-xl border bg-muted">
          <Image
            src={images[selected] ?? images[0]!}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover"
            priority
          />
        </div>
        {images.length > 1 && (
          <div className="flex gap-2">
            {images.map((img, i) => (
              <button
                key={img}
                onClick={() => setSelected(i)}
                className={`relative h-16 w-16 overflow-hidden rounded-md border ${
                  i === selected ? "ring-2 ring-[hsl(var(--amazon-blue))]" : ""
                }`}
              >
                <Image src={img} alt="" fill sizes="64px" className="object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <Badge variant="secondary">{product.category}</Badge>
        <h1 className="text-2xl font-semibold">{product.name}</h1>
        <div className="flex items-center gap-1 text-sm">
          <Star className="h-4 w-4 fill-[hsl(var(--amazon-yellow))] text-[hsl(var(--amazon-yellow))]" />
          <span>{product.rating.toFixed(1)} out of 5</span>
        </div>
        <Separator />
        <p className="text-3xl text-price">{formatINR(product.price)}</p>
        <p
          className={
            product.stock > 0
              ? "text-sm font-medium text-green-600"
              : "text-sm font-medium text-destructive"
          }
        >
          {product.stock > 0 ? `In stock (${product.stock} available)` : "Out of stock"}
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {product.description}
        </p>

        {product.stock > 0 && (
          <>
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium">Quantity</span>
              <div className="flex items-center rounded-md border">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <span className="w-8 text-center text-sm">{quantity}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  disabled={quantity >= product.stock}
                  onClick={() =>
                    setQuantity((q) => Math.min(product.stock, q + 1))
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                variant="amazon"
                size="lg"
                className="flex-1"
                onClick={addToCart}
                disabled={upsert.isPending}
              >
                Add to cart
              </Button>
              <Button
                size="lg"
                className="flex-1"
                onClick={buyNow}
                disabled={upsert.isPending}
              >
                Buy now
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
