/*
 * =============================================================================
 * AUTHENTICATION API — app/api/auth/route.ts
 * =============================================================================
 *
 * This file is a SERVER-SIDE API endpoint. When the login page sends a request
 * to "/api/auth", Next.js routes it here. This code runs on the server, NOT
 * in the browser.
 *
 * WHAT IT DOES:
 * Handles both LOGIN and SIGNUP in a single endpoint.
 *
 * LOGIN FLOW:
 * 1. Client sends: { action: "login", email: "...", password: "...", locale: "en" }
 * 2. We read the users file (data/users.txt) to get all registered users
 * 3. We hash the provided password and compare it with the stored hash
 * 4. If they match → return { ok: true, email: "..." }
 * 5. If they don't → return { ok: false, error: "Invalid email or password." }
 *
 * SIGNUP FLOW:
 * 1. Client sends: { action: "signup", email: "...", password: "...", locale: "en" }
 * 2. We check if the email is already taken
 * 3. If not → hash the password, save "email:hash" to users.txt, return success
 * 4. If taken → return error "An account with this email already exists."
 *
 * HOW PASSWORDS ARE STORED:
 * We NEVER store the actual password. Instead, we "hash" it using SHA-256.
 * A hash is a one-way transformation: "mypassword123" → "a3f2b8c9d4e5..." (64 hex chars)
 * You can go from password → hash, but NOT from hash → password.
 * To check a login, we hash the provided password and compare it with the stored hash.
 *
 * WHERE ARE USERS STORED?
 * In a simple text file: data/users.txt
 * Each line is: email:passwordHash
 * Example: john@example.com:a3f2b8c9d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1
 *
 * NOTE: This is a simple demo auth system. In a real production app, you'd
 * use a database, bcrypt for password hashing, and proper session tokens/JWT.
 * =============================================================================
 */

import { createHash } from "crypto";
// ^ Node.js built-in module for creating hashes (one-way encryption)

import { mkdir, readFile, appendFile } from "fs/promises";
// ^ Node.js file system functions (async versions):
//   mkdir      → create a directory
//   readFile   → read a file's contents
//   appendFile → add text to the end of a file

import { join } from "path";
// ^ join() combines path segments: join("/home", "data", "users.txt") → "/home/data/users.txt"

import { NextResponse } from "next/server";
// ^ Next.js helper for creating HTTP responses from API routes

import { z } from "zod";
// ^ Zod is a validation library. It lets you define "schemas" that describe
//   what shape the incoming data should have, and then validate against them.

import { DEFAULT_LOCALE, parseLocale, type Locale } from "@/lib/i18n/constants";
import { authApiError } from "@/lib/i18n/api-errors";
// ^ Functions for returning error messages in the user's language

// Tell Next.js this API route needs Node.js features (file system, crypto, etc.)
export const runtime = "nodejs";

// Path to the file where user accounts are stored
// process.cwd() = the project's root directory
const USERS_FILE = join(process.cwd(), "data", "users.txt");

// A regex pattern to validate each line in the users file.
// Expected format: email:64-character-hex-hash
// Example: user@test.com:a1b2c3d4... (64 hex characters)
const LINE_RE = /^(.+):([a-f0-9]{64})$/i;

/*
 * Password strength requirements (applied on SIGNUP only):
 *   - Minimum 8 characters
 *   - At least one uppercase letter (A-Z)
 *   - At least one digit (0-9)
 * We do NOT enforce this at login, so existing users with older/weaker
 * passwords can still sign in.
 */
const PASSWORD_MIN_LENGTH = 8;
function isStrongPassword(password: string): boolean {
  if (password.length < PASSWORD_MIN_LENGTH) return false;
  if (!/[A-Z]/.test(password)) return false;
  if (!/[0-9]/.test(password)) return false;
  return true;
}

/*
 * VALIDATION SCHEMA
 * This defines exactly what the request body should look like.
 * If the client sends anything that doesn't match, Zod will reject it.
 *
 * Required fields:
 * - action:   must be "signup" or "login"
 * - email:    must be a valid email, 1-254 characters
 * - password: must be 1-256 characters
 * - locale:   optional, "en" or "ar" (for translated error messages)
 */
const bodySchema = z.object({
  action: z.enum(["signup", "login"]),
  email: z
    .string()
    .trim() // Remove whitespace from both ends
    .min(1) // Can't be empty
    .max(254) // Max email length per RFC standard
    .email(), // Must look like a valid email
  password: z.string().min(1).max(256),
  locale: z.enum(["en", "ar"]).optional(),
});

/*
 * Hash a password using SHA-256.
 * Takes "mypassword" and returns a 64-character hex string like "a3f2b8c9..."
 * This is a ONE-WAY operation — you cannot reverse it to get the original password.
 */
function hashPassword(password: string): string {
  return createHash("sha256").update(password, "utf8").digest("hex");
}

/*
 * Make sure the "data" directory exists.
 * recursive: true means "create parent directories too if they don't exist"
 * and "don't error if the directory already exists".
 */
async function ensureDataDir(): Promise<void> {
  await mkdir(join(process.cwd(), "data"), { recursive: true });
}

/*
 * Read all users from the users.txt file and return them as a Map.
 * A Map is like a dictionary: email → passwordHash
 *
 * Example:
 *   Map {
 *     "john@test.com" → "a3f2b8c9...",
 *     "jane@test.com" → "d4e5f6a7...",
 *   }
 *
 * If the file doesn't exist yet (no users have signed up), return an empty Map.
 */
async function readUsers(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const raw = await readFile(USERS_FILE, "utf8");
    // Split the file into lines and process each one
    for (const line of raw.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue; // Skip empty lines
      const m = trimmed.match(LINE_RE); // Try to match the email:hash pattern
      if (!m) continue; // Skip malformed lines
      const email = m[1].toLowerCase(); // Group 1 = email
      const hash = m[2].toLowerCase(); // Group 2 = password hash
      map.set(email, hash);
    }
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    // ENOENT = "Error NO ENTry" = file doesn't exist yet — that's fine
    if (err.code !== "ENOENT") throw e;
  }
  return map;
}

/*
 * Add a new user to the users.txt file.
 * Appends a line like "email:hash\n" to the end of the file.
 */
async function appendUser(email: string, passwordHash: string): Promise<void> {
  await ensureDataDir(); // Make sure the data/ folder exists first
  await appendFile(USERS_FILE, `${email}:${passwordHash}\n`, "utf8");
}

/*
 * Convert Zod validation errors into user-friendly error messages.
 * When validation fails, Zod gives us an array of "issues" (what went wrong).
 * This function looks at the first issue and returns an appropriate message.
 */
function zodIssueToAuthError(
  issues: { path: PropertyKey[]; code: string }[],
  locale: Locale
): string {
  const first = issues[0];
  if (!first) return authApiError("server_error", locale);
  const path = String(first.path[0] ?? "");

  if (path === "email") {
    if (first.code === "too_small") return authApiError("email_required", locale);
    return authApiError("invalid_email", locale);
  }
  if (path === "password" && first.code === "too_small") {
    return authApiError("password_required", locale);
  }
  return authApiError("server_error", locale);
}

/*
 * =============================================================================
 * THE MAIN API HANDLER — runs when a POST request hits /api/auth
 * =============================================================================
 */
export async function POST(req: Request) {
  // Start with English as default locale (in case we can't parse the request)
  let locale: Locale = DEFAULT_LOCALE;

  // --- STEP 1: Parse the request body as JSON ---
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    // If the body isn't valid JSON, return an error
    return NextResponse.json(
      { ok: false, error: authApiError("invalid_json", locale) },
      { status: 400 } // 400 = Bad Request
    );
  }

  // --- STEP 2: Extract the locale from the request ---
  // We do this early so error messages can be in the user's language
  locale = parseLocale(
    json && typeof json === "object" && json !== null && "locale" in json
      ? String((json as { locale?: unknown }).locale)
      : null
  );

  // --- STEP 3: Validate the request body against our schema ---
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    // Validation failed — return a descriptive error
    return NextResponse.json(
      {
        ok: false,
        error: zodIssueToAuthError(parsed.error.issues, locale),
      },
      { status: 400 }
    );
  }

  // --- STEP 4: Extract the validated fields ---
  const { action, email, password } = parsed.data;
  const normalizedEmail = email.toLowerCase().trim(); // Normalize email for consistency
  const passwordHash = hashPassword(password); // Hash the password (never store plain text!)

  try {
    // --- SIGNUP ---
    if (action === "signup") {
      // Enforce password strength requirements on signup
      // (must be at least 8 chars and contain an uppercase letter and a digit)
      if (!isStrongPassword(password)) {
        return NextResponse.json(
          { ok: false, error: authApiError("password_weak", locale) },
          { status: 400 }
        );
      }

      const users = await readUsers(); // Load all existing users

      // Check if the email is already taken
      if (users.has(normalizedEmail)) {
        return NextResponse.json(
          { ok: false, error: authApiError("account_exists", locale) },
          { status: 409 } // 409 = Conflict (resource already exists)
        );
      }

      // Add the new user to the file
      await appendUser(normalizedEmail, passwordHash);

      // Return success with the email
      return NextResponse.json({ ok: true, email: normalizedEmail });
    }

    // --- LOGIN ---
    const users = await readUsers(); // Load all existing users
    const stored = users.get(normalizedEmail); // Look up this email's stored hash

    // If the email doesn't exist OR the password hash doesn't match → reject
    if (!stored || stored !== passwordHash) {
      return NextResponse.json(
        { ok: false, error: authApiError("invalid_credentials", locale) },
        { status: 401 } // 401 = Unauthorized
      );
    }

    // Password matches → return success
    return NextResponse.json({ ok: true, email: normalizedEmail });
  } catch (e) {
    // Something unexpected went wrong (file system error, etc.)
    console.error("auth error", e);
    return NextResponse.json(
      { ok: false, error: authApiError("server_error", locale) },
      { status: 500 } // 500 = Internal Server Error
    );
  }
}
