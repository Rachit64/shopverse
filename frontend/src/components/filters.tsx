"use client";

import { useEffect, useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { ProductFilters, ProductSort } from "@/lib/types";

const ALL = "__all__";

const SORT_LABELS: Record<ProductSort, string> = {
  newest: "Newest",
  price_asc: "Price: Low to High",
  price_desc: "Price: High to Low",
  rating: "Avg. Customer Review",
  name: "Name (A–Z)",
};

interface Props {
  filters: ProductFilters;
  categories: string[];
  onChange: (next: ProductFilters) => void;
}

export function Filters({ filters, categories, onChange }: Props) {
  const [min, setMin] = useState(filters.min_price?.toString() ?? "");
  const [max, setMax] = useState(filters.max_price?.toString() ?? "");

  useEffect(() => {
    setMin(filters.min_price?.toString() ?? "");
    setMax(filters.max_price?.toString() ?? "");
  }, [filters.min_price, filters.max_price]);

  function applyPrice() {
    onChange({
      ...filters,
      min_price: min ? Number(min) : undefined,
      max_price: max ? Number(max) : undefined,
    });
  }

  return (
    <aside className="space-y-6">
      <div className="space-y-2">
        <Label>Category</Label>
        <Select
          value={filters.category ?? ALL}
          onValueChange={(v) =>
            onChange({ ...filters, category: v === ALL ? undefined : v })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Sort by</Label>
        <Select
          value={filters.sort ?? "newest"}
          onValueChange={(v) =>
            onChange({ ...filters, sort: v as ProductSort })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(SORT_LABELS) as ProductSort[]).map((s) => (
              <SelectItem key={s} value={s}>
                {SORT_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Price range (₹)</Label>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            inputMode="numeric"
            placeholder="Min"
            value={min}
            onChange={(e) => setMin(e.target.value)}
          />
          <span className="text-muted-foreground">–</span>
          <Input
            type="number"
            inputMode="numeric"
            placeholder="Max"
            value={max}
            onChange={(e) => setMax(e.target.value)}
          />
        </div>
        <Button variant="outline" size="sm" onClick={applyPrice} className="w-full">
          Apply
        </Button>
      </div>
    </aside>
  );
}
