"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  confirmSignUpUser,
  resendCode,
  signInUser,
  signUpUser,
} from "@/lib/auth";
import { useAuth } from "@/providers/auth-provider";
import {
  confirmSchema,
  signupSchema,
  type ConfirmValues,
  type SignupValues,
} from "@/lib/validations";

export function SignupContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { refresh } = useAuth();
  const [step, setStep] = useState<"details" | "confirm">(
    params.get("email") ? "confirm" : "details",
  );
  const [creds, setCreds] = useState({
    email: params.get("email") ?? "",
    password: "",
  });

  const detailsForm = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: params.get("email") ?? "",
      password: "",
      confirmPassword: "",
    },
  });
  const confirmForm = useForm<ConfirmValues>({
    resolver: zodResolver(confirmSchema),
    defaultValues: { code: "" },
  });

  async function onDetails(values: SignupValues) {
    try {
      await signUpUser(values.email, values.password);
      setCreds({ email: values.email, password: values.password });
      toast.success("We sent a verification code to your email.");
      setStep("confirm");
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "UsernameExistsException") {
        toast.error("An account with this email already exists.");
        return;
      }
      toast.error("Could not create account. Try again.");
    }
  }

  async function onConfirm(values: ConfirmValues) {
    try {
      await confirmSignUpUser(creds.email, values.code);
      // Auto sign-in when we still hold the password (single-session flow).
      if (creds.password) {
        await signInUser(creds.email, creds.password);
        await refresh();
        toast.success("Account verified — you're signed in!");
        router.push("/");
      } else {
        toast.success("Email verified — please sign in.");
        router.push("/login");
      }
    } catch {
      toast.error("Invalid or expired code.");
    }
  }

  return (
    <div className="mx-auto max-w-sm py-10">
      <Card>
        <CardContent className="p-6">
          {step === "details" ? (
            <>
              <h1 className="mb-1 text-2xl font-semibold">Create account</h1>
              <p className="mb-6 text-sm text-muted-foreground">
                Join Shopverse in a few seconds.
              </p>
              <form
                onSubmit={detailsForm.handleSubmit(onDetails)}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" {...detailsForm.register("email")} />
                  {detailsForm.formState.errors.email && (
                    <p className="text-xs text-destructive">
                      {detailsForm.formState.errors.email.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    {...detailsForm.register("password")}
                  />
                  {detailsForm.formState.errors.password && (
                    <p className="text-xs text-destructive">
                      {detailsForm.formState.errors.password.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    {...detailsForm.register("confirmPassword")}
                  />
                  {detailsForm.formState.errors.confirmPassword && (
                    <p className="text-xs text-destructive">
                      {detailsForm.formState.errors.confirmPassword.message}
                    </p>
                  )}
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={detailsForm.formState.isSubmitting}
                >
                  Create account
                </Button>
              </form>
              <p className="mt-4 text-center text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link href="/login" className="text-[hsl(var(--amazon-blue))] underline">
                  Sign in
                </Link>
              </p>
            </>
          ) : (
            <>
              <h1 className="mb-1 text-2xl font-semibold">Verify your email</h1>
              <p className="mb-6 text-sm text-muted-foreground">
                Enter the code sent to {creds.email || "your email"}.
              </p>
              <form
                onSubmit={confirmForm.handleSubmit(onConfirm)}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="code">Verification code</Label>
                  <Input
                    id="code"
                    inputMode="numeric"
                    {...confirmForm.register("code")}
                  />
                  {confirmForm.formState.errors.code && (
                    <p className="text-xs text-destructive">
                      {confirmForm.formState.errors.code.message}
                    </p>
                  )}
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={confirmForm.formState.isSubmitting}
                >
                  Verify
                </Button>
              </form>
              <button
                onClick={async () => {
                  try {
                    await resendCode(creds.email);
                    toast.success("Code resent.");
                  } catch {
                    toast.error("Could not resend code.");
                  }
                }}
                className="mt-4 w-full text-center text-sm text-[hsl(var(--amazon-blue))] underline"
              >
                Resend code
              </button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
