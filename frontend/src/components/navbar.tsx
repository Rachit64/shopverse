"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ShoppingCart, Search, Package, Shield, LogOut } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/providers/auth-provider";
import { useCart } from "@/hooks/use-cart";

export function Navbar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, logout } = useAuth();
  const { data: cart } = useCart();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");

  const itemCount = cart?.item_count ?? 0;

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    router.push(`/?${params.toString()}`);
  }

  async function onLogout() {
    await logout();
    toast.success("Signed out");
    router.push("/");
  }

  return (
    <header className="bg-amazon-navy sticky top-0 z-40">
      <div className="container flex items-center gap-4 py-2.5">
        <Link href="/" className="flex items-center gap-1 text-white">
          <ShoppingCart className="h-6 w-6 text-[hsl(var(--amazon-yellow))]" />
          <span className="text-xl font-bold tracking-tight">shopverse</span>
        </Link>

        <form onSubmit={onSearch} className="relative flex-1 max-w-2xl">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, brands and more"
            className="h-10 bg-white pr-11 text-black"
          />
          <button
            type="submit"
            aria-label="Search"
            className="absolute right-0 top-0 flex h-10 w-11 items-center justify-center rounded-r-md bg-[hsl(var(--amazon-yellow))] text-black"
          >
            <Search className="h-5 w-5" />
          </button>
        </form>

        <nav className="flex items-center gap-1 text-sm text-white">
          {user?.isAdmin && (
            <Button asChild variant="ghost" size="sm" className="text-white hover:bg-white/10">
              <Link href="/admin">
                <Shield className="h-4 w-4" /> Admin
              </Link>
            </Button>
          )}
          {user ? (
            <>
              <Button asChild variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <Link href="/orders">
                  <Package className="h-4 w-4" /> Orders
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onLogout}
                className="text-white hover:bg-white/10"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </Button>
            </>
          ) : (
            <Button asChild variant="ghost" size="sm" className="text-white hover:bg-white/10">
              <Link href="/login">Sign in</Link>
            </Button>
          )}

          <Button asChild variant="ghost" size="sm" className="relative text-white hover:bg-white/10">
            <Link href="/cart">
              <ShoppingCart className="h-5 w-5" />
              <span className="hidden sm:inline">Cart</span>
              {itemCount > 0 && (
                <Badge className="absolute -right-1 -top-1 h-5 min-w-5 justify-center bg-[hsl(var(--amazon-orange))] px-1 text-black">
                  {itemCount}
                </Badge>
              )}
            </Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
