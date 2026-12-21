"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { FormField } from "@/components/FormField";
import { Button } from "@/components/ui/button";
import {
  normalizeEmail,
  validateEmail,
  validateName,
  validatePassword,
  validateSignUp,
  type SignUpErrors,
  type SignUpField,
} from "@/lib/auth/signUpValidation";

const FIELD_VALIDATORS: Record<SignUpField, (value: string) => string | null> = {
  name: validateName,
  email: validateEmail,
  password: validatePassword,
};

const NETWORK_ERROR_MESSAGE =
  "Network error — check your connection and try again.";

function withFieldError(
  errors: SignUpErrors,
  field: SignUpField,
  message: string | null
): SignUpErrors {
  const next = { ...errors };
  if (message) next[field] = message;
  else delete next[field];
  return next;
}

export default function SignUpPage() {
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<SignUpErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  const handleChange = (field: SignUpField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    // Once a field has an error, re-check it as the user types so the
    // message clears as soon as the problem is fixed.
    if (errors[field]) {
      setErrors((prev) =>
        withFieldError(prev, field, FIELD_VALIDATORS[field](value))
      );
    }
    setFormError(null);
  };

  const handleBlur = (field: SignUpField) => {
    setErrors((prev) =>
      withFieldError(prev, field, FIELD_VALIDATORS[field](values[field]))
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const validation = validateSignUp(values);
    setErrors(validation);
    setFormError(null);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
        }),
      });

      if (res.ok) {
        setRegisteredEmail(normalizeEmail(values.email));
        return;
      }

      const data = (await res.json().catch(() => null)) as {
        error?: string;
        fields?: SignUpErrors;
      } | null;

      if (data?.fields && Object.keys(data.fields).length > 0) {
        setErrors(data.fields);
      } else {
        setFormError(
          data?.error ?? "Something went wrong. Please try again later."
        );
      }
    } catch {
      setFormError(NETWORK_ERROR_MESSAGE);
    } finally {
      setSubmitting(false);
    }
  };

  if (registeredEmail) {
    return (
      <main className="mx-auto max-w-md space-y-4 px-4 py-10">
        <h1 className="text-2xl font-semibold text-foreground">
          Account created
        </h1>
        <p className="text-sm text-foreground-muted">
          Your account for <span className="font-medium">{registeredEmail}</span>{" "}
          is ready.
        </p>
        <Link
          href="/"
          className="inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Continue to StellarSwipe
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <h1 className="mb-6 text-2xl font-semibold text-foreground">
        Create your account
      </h1>

      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        <FormField
          label="Name"
          name="name"
          required
          value={values.name}
          placeholder="Ada Lovelace"
          error={errors.name}
          onChange={(value) => handleChange("name", value)}
          onBlur={() => handleBlur("name")}
          disabled={submitting}
        />

        <FormField
          label="Email"
          name="email"
          type="email"
          required
          value={values.email}
          placeholder="you@example.com"
          error={errors.email}
          onChange={(value) => handleChange("email", value)}
          onBlur={() => handleBlur("email")}
          disabled={submitting}
        />

        <FormField
          label="Password"
          name="password"
          type="password"
          required
          value={values.password}
          error={errors.password}
          helperText="At least 8 characters, with a letter and a number."
          onChange={(value) => handleChange("password", value)}
          onBlur={() => handleBlur("password")}
          disabled={submitting}
        />

        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}

        <Button
          type="submit"
          className="w-full"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </main>
  );
}
