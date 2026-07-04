"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInUser } from "@/lib/auth";
import { useAuth } from "@/providers/auth-provider";
import { loginSchema, type LoginValues } from "@/lib/validations";

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginValues) {
    try {
      await signInUser(values.email, values.password);
      await refresh();
      toast.success("Welcome back!");
      router.push("/");
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "UserNotConfirmedException") {
        toast.error("Please confirm your email first.");
        router.push(`/signup?email=${encodeURIComponent(values.email)}`);
        return;
      }
      toast.error("Invalid email or password");
    }
  }

  return (
    <div className="mx-auto max-w-sm py-10">
      <Card>
        <CardContent className="p-6">
          <h1 className="mb-1 text-2xl font-semibold">Sign in</h1>
          <p className="mb-6 text-sm text-muted-foreground">
            Welcome back to Shopverse.
          </p>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" {...form.register("email")} />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                {...form.register("password")}
              />
              {form.formState.errors.password && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.password.message}
                </p>
              )}
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            New to Shopverse?{" "}
            <Link href="/signup" className="text-[hsl(var(--amazon-blue))] underline">
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
