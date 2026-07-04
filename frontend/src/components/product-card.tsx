"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatINR } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useUpsertCartItem } from "@/hooks/use-cart";
import { useAuth } from "@/providers/auth-provider";

export function ProductCard({ product }: { product: Product }) {
  const router = useRouter();
  const { user } = useAuth();
  const upsert = useUpsertCartItem();
  const image = product.images[0] ?? "https://picsum.photos/seed/placeholder/700/700";

  async function addToCart() {
    if (!user) {
      toast.info("Please sign in to add items to your cart");
      router.push("/login");
      return;
    }
    try {
      await upsert.mutateAsync({ product_id: product.id, quantity: 1 });
      toast.success("Added to cart");
    } catch {
      toast.error("Could not add to cart");
    }
  }

  return (
    <Card className="flex h-full flex-col overflow-hidden transition-shadow hover:shadow-lg">
      <Link href={`/products/${product.id}`} className="block">
        <div className="relative aspect-square bg-muted">
          <Image
            src={image}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 50vw, 25vw"
            className="object-cover"
          />
        </div>
      </Link>
      <CardContent className="flex flex-1 flex-col gap-2 p-4">
        <Link href={`/products/${product.id}`} className="flex-1">
          <h3 className="line-clamp-2 text-sm font-medium hover:text-[hsl(var(--amazon-blue))]">
            {product.name}
          </h3>
        </Link>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Star className="h-3.5 w-3.5 fill-[hsl(var(--amazon-yellow))] text-[hsl(var(--amazon-yellow))]" />
          <span>{product.rating.toFixed(1)}</span>
          <span className="ml-auto">{product.category}</span>
        </div>
        <p className="text-lg text-price">{formatINR(product.price)}</p>
        {product.stock === 0 ? (
          <p className="text-xs font-medium text-destructive">Out of stock</p>
        ) : (
          <Button
            variant="amazon"
            size="sm"
            onClick={addToCart}
            disabled={upsert.isPending}
          >
            Add to cart
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
