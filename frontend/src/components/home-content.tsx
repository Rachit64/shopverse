"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import { Filters } from "@/components/filters";
import { ProductCard } from "@/components/product-card";
import { ProductGridSkeleton } from "@/components/product-grid-skeleton";
import { useCategories, useProducts } from "@/hooks/use-products";
import type { ProductFilters } from "@/lib/types";

export function HomeContent() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? undefined;

  const [filters, setFilters] = useState<ProductFilters>({ q, sort: "newest" });

  // Keep the search term in sync when the navbar pushes a new ?q=.
  useEffect(() => {
    setFilters((prev) => ({ ...prev, q }));
  }, [q]);

  const { data: products, isLoading, isError } = useProducts(filters);
  const { data: categories = [] } = useCategories();

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <div className="rounded-xl border bg-card p-5">
        <Filters
          filters={filters}
          categories={categories}
          onChange={setFilters}
        />
      </div>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h1 className="text-xl font-semibold">
            {filters.q ? `Results for “${filters.q}”` : "All products"}
          </h1>
          {products && (
            <span className="text-sm text-muted-foreground">
              {products.length} item{products.length === 1 ? "" : "s"}
            </span>
          )}
        </div>

        {isLoading && <ProductGridSkeleton />}
        {isError && (
          <p className="text-destructive">
            Could not load products. Is the API reachable?
          </p>
        )}
        {products && products.length === 0 && (
          <p className="text-muted-foreground">
            No products match your filters.
          </p>
        )}
        {products && products.length > 0 && (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
