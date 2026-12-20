/**
 * POST /api/auth/register
 *
 * Creates an account from a name, email and password.
 *
 * Responses:
 *  - 201 `{ ok: true, email }`             account created
 *  - 400 `{ error }`                        malformed JSON or missing fields
 *  - 409 `{ error, fields: { email } }`     email already registered
 *  - 422 `{ error, fields }`                per-field validation failures
 *
 * NOTE: In this front-end demo the account store is an in-memory Set and the
 * password is validated but not persisted. Replace `registeredEmails` with a
 * DB-backed store that has a unique constraint on the normalised email, and
 * hash the password (argon2id or bcrypt) before storing it.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  normalizeEmail,
  validateSignUp,
  type SignUpErrors,
} from "@/lib/auth/signUpValidation";

// In production replace with a DB-backed store keyed by normalised email.
const registeredEmails = new Set<string>();

const DUPLICATE_EMAIL_MESSAGE = "An account with this email already exists.";

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { name, email, password } = (body ?? {}) as {
    name?: unknown;
    email?: unknown;
    password?: unknown;
  };

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    return NextResponse.json(
      { error: "name, email and password are required" },
      { status: 400 }
    );
  }

  const fields: SignUpErrors = validateSignUp({ name, email, password });
  if (Object.keys(fields).length > 0) {
    return NextResponse.json(
      { error: "Validation failed", fields },
      { status: 422 }
    );
  }

  const normalizedEmail = normalizeEmail(email);
  if (registeredEmails.has(normalizedEmail)) {
    return NextResponse.json(
      {
        error: DUPLICATE_EMAIL_MESSAGE,
        fields: { email: DUPLICATE_EMAIL_MESSAGE },
      },
      { status: 409 }
    );
  }

  registeredEmails.add(normalizedEmail);
  return NextResponse.json({ ok: true, email: normalizedEmail }, { status: 201 });
}
