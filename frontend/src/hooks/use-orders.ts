"use client";

import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api";
import type { Order } from "@/lib/types";
import { useAuth } from "@/providers/auth-provider";

export function useOrders() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["orders"],
    queryFn: () => apiFetch<Order[]>("/orders", { auth: true }),
    enabled: Boolean(user),
  });
}

export function useOrder(id: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["order", id],
    queryFn: () => apiFetch<Order>(`/orders/${id}`, { auth: true }),
    enabled: Boolean(user) && Boolean(id),
  });
}
