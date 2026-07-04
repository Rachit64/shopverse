"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { productSchema, type ProductValues } from "@/lib/validations";
import type { Product } from "@/lib/types";
import { useProducts } from "@/hooks/use-products";
import { useAuth } from "@/providers/auth-provider";

const EMPTY: ProductValues = {
  name: "",
  description: "",
  category: "",
  price: 0,
  stock: 0,
  rating: 0,
  images: "",
};

export default function AdminPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const { data: products, isLoading } = useProducts({ sort: "name" });
  const [editingId, setEditingId] = useState<string | null>(null);

  const form = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: EMPTY,
  });

  if (loading) return <Skeleton className="h-64 w-full" />;

  if (!user?.isAdmin) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-xl font-semibold">Admin access required</h1>
        <p className="mt-2 text-muted-foreground">
          Your account is not in the <code>admin</code> group.
        </p>
      </div>
    );
  }

  function startEdit(product: Product) {
    setEditingId(product.id);
    form.reset({
      name: product.name,
      description: product.description,
      category: product.category,
      price: product.price,
      stock: product.stock,
      rating: product.rating,
      images: product.images.join(", "),
    });
  }

  function startNew() {
    setEditingId(null);
    form.reset(EMPTY);
  }

  async function onSubmit(values: ProductValues) {
    const images = (values.images ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const body = {
      name: values.name,
      description: values.description,
      category: values.category,
      price: values.price,
      stock: values.stock,
      rating: values.rating,
      images,
    };
    try {
      if (editingId) {
        await apiFetch<Product>(`/admin/products/${editingId}`, {
          method: "PUT",
          body,
          auth: true,
        });
        toast.success("Product updated");
      } else {
        await apiFetch<Product>("/admin/products", {
          method: "POST",
          body,
          auth: true,
        });
        toast.success("Product created");
      }
      await qc.invalidateQueries({ queryKey: ["products"] });
      await qc.invalidateQueries({ queryKey: ["categories"] });
      startNew();
    } catch {
      toast.error("Could not save product");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold">Products</h1>
          <Button variant="outline" size="sm" onClick={startNew}>
            + New product
          </Button>
        </div>
        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <Card>
            <CardContent className="divide-y p-0">
              {(products ?? []).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-3 p-3 text-sm"
                >
                  <div className="flex-1">
                    <p className="font-medium">{p.name}</p>
                    <p className="text-muted-foreground">
                      {p.category} · {formatINR(p.price)} · stock {p.stock}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => startEdit(p)}
                  >
                    Edit
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      <Card className="h-fit">
        <CardContent className="p-6">
          <h2 className="mb-4 font-semibold">
            {editingId ? "Edit product" : "New product"}
          </h2>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
            {(
              [
                { name: "name", label: "Name" },
                { name: "category", label: "Category" },
              ] as const
            ).map((f) => (
              <div key={f.name} className="space-y-1.5">
                <Label htmlFor={f.name}>{f.label}</Label>
                <Input id={f.name} {...form.register(f.name)} />
                {form.formState.errors[f.name] && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors[f.name]?.message}
                  </p>
                )}
              </div>
            ))}

            <div className="space-y-1.5">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" rows={3} {...form.register("description")} />
              {form.formState.errors.description && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.description.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { name: "price", label: "Price ₹" },
                  { name: "stock", label: "Stock" },
                  { name: "rating", label: "Rating" },
                ] as const
              ).map((f) => (
                <div key={f.name} className="space-y-1.5">
                  <Label htmlFor={f.name}>{f.label}</Label>
                  <Input
                    id={f.name}
                    type="number"
                    step={f.name === "rating" ? "0.1" : "1"}
                    {...form.register(f.name)}
                  />
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="images">Image URLs (comma-separated)</Label>
              <Textarea id="images" rows={2} {...form.register("images")} />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={form.formState.isSubmitting}
            >
              {editingId ? "Save changes" : "Create product"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
