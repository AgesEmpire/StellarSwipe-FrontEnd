"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { FormField, useFormValidation } from "@/components/FormField";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LOGIN_VALIDATORS = {
  email: (value: string) => {
    if (!value.trim()) return "Email is required";
    if (!EMAIL_RE.test(value.trim())) return "Enter a valid email address";
    return null;
  },
  password: (value: string) => (value ? null : "Password is required"),
};

export default function LoginPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const { values, errors, setValue, setFieldTouched, validateAll } =
    useFormValidation({
      initialValues: { email: "", password: "" },
      validate: LOGIN_VALIDATORS,
    });

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setApiError(null);

    if (!validateAll()) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: values.email.trim(),
          password: values.password,
        }),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setApiError(body?.error ?? "Login failed. Please try again.");
        return;
      }

      router.push("/app");
    } catch {
      setApiError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md items-center px-4 py-12">
      <Card className="w-full">
        <CardHeader className="space-y-1">
          <h1 className="text-xl font-semibold text-foreground">Log in</h1>
          <p className="text-sm text-foreground-muted">
            Sign in to continue to your dashboard.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField
              label="Email"
              name="email"
              type="email"
              required
              placeholder="you@example.com"
              value={values.email}
              error={errors.email}
              onChange={(v) => setValue("email", v)}
              onBlur={() => setFieldTouched("email")}
            />

            <FormField
              label="Password"
              name="password"
              type="password"
              required
              value={values.password}
              error={errors.password}
              onChange={(v) => setValue("password", v)}
              onBlur={() => setFieldTouched("password")}
            />

            {apiError && (
              <p
                role="alert"
                className="flex items-center gap-1 text-sm text-destructive"
              >
                <AlertCircle size={14} aria-hidden="true" />
                {apiError}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Logging in…" : "Log in"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
