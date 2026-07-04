"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api";
import type { CartView } from "@/lib/types";
import { useAuth } from "@/providers/auth-provider";

const CART_KEY = ["cart"];

export function useCart() {
  const { user } = useAuth();
  return useQuery({
    queryKey: CART_KEY,
    queryFn: () => apiFetch<CartView>("/cart", { auth: true }),
    enabled: Boolean(user),
  });
}

export function useUpsertCartItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { product_id: string; quantity: number }) =>
      apiFetch<CartView>("/cart", { method: "POST", body: input, auth: true }),
    onSuccess: (data) => qc.setQueryData(CART_KEY, data),
  });
}

export function useRemoveCartItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (productId: string) =>
      apiFetch<CartView>(`/cart/${productId}`, {
        method: "DELETE",
        auth: true,
      }),
    onSuccess: (data) => qc.setQueryData(CART_KEY, data),
  });
}
