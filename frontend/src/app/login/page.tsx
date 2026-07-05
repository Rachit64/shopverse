"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ADMIN_EMAIL,
  confirmAdminEmailCode,
  signInUser,
  startAdminEmailSignIn,
} from "@/lib/auth";
import { useAuth } from "@/providers/auth-provider";
import {
  confirmSchema,
  loginSchema,
  type ConfirmValues,
  type LoginValues,
} from "@/lib/validations";
import { cn } from "@/lib/utils";

type Mode = "user" | "admin";

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>("user");

  return (
    <div className="mx-auto max-w-sm py-10">
      <Card>
        <CardContent className="p-6">
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-md bg-muted p-1">
            {(["user", "admin"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  "rounded-sm py-1.5 text-sm font-medium transition-colors",
                  mode === m
                    ? "bg-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m === "user" ? "User" : "Admin"}
              </button>
            ))}
          </div>

          {mode === "user" ? <UserSignIn /> : <AdminSignIn />}
        </CardContent>
      </Card>
    </div>
  );
}

function UserSignIn() {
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
    <>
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
          <Input id="password" type="password" {...form.register("password")} />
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
    </>
  );
}

function AdminSignIn() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [step, setStep] = useState<"request" | "verify">("request");
  const [sending, setSending] = useState(false);
  const codeForm = useForm<ConfirmValues>({
    resolver: zodResolver(confirmSchema),
    defaultValues: { code: "" },
  });

  async function sendCode() {
    setSending(true);
    try {
      await startAdminEmailSignIn(ADMIN_EMAIL);
      toast.success(`Verification code sent to ${ADMIN_EMAIL}.`);
      setStep("verify");
    } catch {
      toast.error("Could not start admin sign-in. Check the admin account setup.");
    } finally {
      setSending(false);
    }
  }

  async function onVerify(values: ConfirmValues) {
    try {
      await confirmAdminEmailCode(values.code);
      await refresh();
      toast.success("Admin verified — welcome!");
      router.push("/admin");
    } catch {
      toast.error("Invalid or expired code.");
    }
  }

  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Admin sign in</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        {step === "request"
          ? "Administrator access is verified by email."
          : `Enter the code sent to ${ADMIN_EMAIL}.`}
      </p>

      {step === "request" ? (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="admin-email">Admin email</Label>
            <Input
              id="admin-email"
              type="email"
              value={ADMIN_EMAIL}
              readOnly
              className="bg-muted"
            />
          </div>
          <Button className="w-full" onClick={sendCode} disabled={sending}>
            {sending ? "Sending code…" : "Send verification code"}
          </Button>
        </div>
      ) : (
        <form onSubmit={codeForm.handleSubmit(onVerify)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="code">Verification code</Label>
            <Input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              {...codeForm.register("code")}
            />
            {codeForm.formState.errors.code && (
              <p className="text-xs text-destructive">
                {codeForm.formState.errors.code.message}
              </p>
            )}
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={codeForm.formState.isSubmitting}
          >
            {codeForm.formState.isSubmitting ? "Verifying…" : "Verify & sign in"}
          </Button>
          <button
            type="button"
            onClick={sendCode}
            disabled={sending}
            className="w-full text-center text-sm text-[hsl(var(--amazon-blue))] underline"
          >
            Resend code
          </button>
        </form>
      )}
    </>
  );
}
