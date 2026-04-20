/*
 * =============================================================================
 * LOGIN PAGE — app/login/page.tsx
 * =============================================================================
 *
 * This is the login/signup page for Clear Policy.
 * Users MUST sign in before they can use the main summarization tool.
 *
 * HOW IT WORKS:
 * 1. The page shows a form with two tabs: "Log in" and "Sign up"
 * 2. When "Log in" is selected:
 *    - User enters email + password
 *    - We send these to /api/auth with action: "login"
 *    - If credentials match → save session to localStorage and redirect to home
 * 3. When "Sign up" is selected:
 *    - User enters email + password + confirm password
 *    - We send these to /api/auth with action: "signup"
 *    - If the email isn't taken → account is created, session saved, redirect to home
 *
 * SESSION MANAGEMENT:
 * - Sessions are stored in the browser's localStorage under the key "clearpolicy_session"
 * - The session is just a JSON object like: { email: "user@example.com" }
 * - There are no tokens or cookies — this is a simple demo-style auth system
 *
 * VALIDATION:
 * - Email and password are required (enforced by HTML `required` attribute)
 * - On signup, passwords must match (checked before sending to the server)
 * - The server does additional validation (email format, etc.)
 * =============================================================================
 */

"use client";
// ^ This page uses useState, event handlers, and localStorage — all browser-only features

import { useState } from "react";
import { LanguageSwitcher, useLocale } from "../providers";
// ^ LanguageSwitcher → the EN/عربي toggle
//   useLocale        → gives us the current language and translation function

// The key used to store session data in localStorage
// Must match the same key used in the home page (app/page.tsx)
const SESSION_KEY = "clearpolicy_session";

// The user can be in one of two modes: logging in or signing up
type Mode = "login" | "signup";

// Password strength requirements — must match the server rules in
// app/api/auth/route.ts (isStrongPassword). Applied on SIGNUP only.
const PASSWORD_MIN_LENGTH = 8;
function isStrongPassword(pw: string): boolean {
  return (
    pw.length >= PASSWORD_MIN_LENGTH &&
    /[A-Z]/.test(pw) &&
    /[0-9]/.test(pw)
  );
}

export default function LoginPage() {
  // --- Get language tools ---
  const { locale, t } = useLocale();

  // --- State variables ---
  const [mode, setMode] = useState<Mode>("login");
  // Which tab is active: "login" or "signup"

  const [email, setEmail] = useState("");
  // The email the user typed

  const [password, setPassword] = useState("");
  // The password the user typed

  const [confirmPassword, setConfirmPassword] = useState("");
  // The "confirm password" field (only shown during signup)

  const [error, setError] = useState<string | null>(null);
  // Error message to show if something goes wrong

  const [isLoading, setIsLoading] = useState(false);
  // Whether we're currently waiting for the server to respond

  // --- FUNCTION: Handle form submission ---
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); // Don't reload the page (default form behavior)
    setError(null); // Clear any previous error

    // SIGNUP ONLY: Enforce password strength before sending to the server.
    // The server also validates this, but checking here gives instant feedback.
    if (mode === "signup" && !isStrongPassword(password)) {
      setError(t("login.errPasswordWeak"));
      return;
    }

    // SIGNUP ONLY: Make sure both password fields match
    if (mode === "signup" && password !== confirmPassword) {
      setError(t("login.errPasswordMismatch"));
      return; // Stop here — don't send the request
    }

    setIsLoading(true); // Show loading state on the button
    try {
      // Send login/signup request to our authentication API
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode, // "login" or "signup"
          email,
          password,
          locale, // Tell the server our language so error messages come back translated
        }),
      });

      // Parse the response
      const data = (await res.json()) as { ok?: boolean; email?: string; error?: string };

      // If the server said it's not OK, show the error
      if (!res.ok || !data.ok || !data.email) {
        setError(data.error ?? t("login.errNetwork"));
        return;
      }

      // SUCCESS! Save the session to localStorage and go to the home page
      localStorage.setItem(SESSION_KEY, JSON.stringify({ email: data.email }));
      window.location.href = "/";
    } catch {
      // Network error (server is down, no internet, etc.)
      setError(t("login.errNetwork"));
    } finally {
      // Always stop the loading spinner, whether it succeeded or failed
      setIsLoading(false);
    }
  }

  // ==========================================================================
  // THE LOGIN PAGE UI
  // ==========================================================================
  return (
    <div className="min-h-screen bg-[radial-gradient(1200px_500px_at_20%_-10%,var(--accent-soft),transparent),radial-gradient(900px_500px_at_100%_0%,var(--accent-2-soft),transparent),var(--background)] text-[var(--foreground)]">
      {/* Centered container — max-w-md keeps the form narrow and readable */}
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-10 sm:px-6">

        {/* Language switcher in the top-right corner */}
        <div className="mb-6 flex w-full items-center justify-end">
          <LanguageSwitcher />
        </div>

        {/* Logo and welcome text */}
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <img
            src="/logo.svg"
            alt={t("brand.logoAlt")}
            className="h-12 w-auto sm:h-14"
          />
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {/* Show different title depending on login vs signup */}
            {mode === "login" ? t("login.welcomeBack") : t("login.createAccount")}
          </h1>
          <p className="text-sm text-slate-600">
            {mode === "login"
              ? t("login.subtitleLogin")
              : t("login.subtitleSignup")}
          </p>
        </div>

        {/* ===== THE LOGIN/SIGNUP CARD ===== */}
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-white/90 p-6 shadow-sm backdrop-blur-sm sm:p-8">

          {/* ===== TAB SELECTOR: Log in / Sign up ===== */}
          <div className="mb-6 flex rounded-full border border-[var(--border-subtle)] bg-white/80 p-1 text-sm font-medium">
            {/* Log in tab */}
            <button
              type="button"
              className={`flex-1 rounded-full py-2 transition-colors ${
                mode === "login"
                  ? "bg-[var(--accent)] text-white shadow-sm" // Active: green
                  : "text-slate-600 hover:text-slate-900" // Inactive: gray
              }`}
              onClick={() => {
                setMode("login");
                setError(null); // Clear errors when switching tabs
              }}
            >
              {t("login.tabLogin")}
            </button>
            {/* Sign up tab */}
            <button
              type="button"
              className={`flex-1 rounded-full py-2 transition-colors ${
                mode === "signup"
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
            >
              {t("login.tabSignup")}
            </button>
          </div>

          {/* ===== THE FORM ===== */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Email field — always visible */}
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                {t("login.email")}
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-3 text-[var(--foreground)] outline-none ring-[var(--accent)]/30 transition-shadow focus:ring-2"
                placeholder={t("login.placeholderEmail")}
              />
            </div>

            {/* Password field — always visible */}
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                {t("login.password")}
              </label>
              <input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-3 text-[var(--foreground)] outline-none ring-[var(--accent)]/30 transition-shadow focus:ring-2"
                placeholder="••••••••"
              />
              {/* Show password requirements on signup so users know the rules upfront */}
              {mode === "signup" && (
                <p className="mt-1.5 text-xs text-slate-500">
                  {t("login.passwordHint")}
                </p>
              )}
            </div>

            {/* Confirm password field — ONLY shown during signup */}
            {mode === "signup" && (
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  {t("login.confirmPassword")}
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-3 text-[var(--foreground)] outline-none ring-[var(--accent)]/30 transition-shadow focus:ring-2"
                  placeholder="••••••••"
                />
              </div>
            )}

            {/* Error message (shown in a red box) */}
            {error && (
              <p
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                role="alert"
              >
                {error}
              </p>
            )}

            {/* Submit button — changes text based on mode and loading state */}
            <button
              type="submit"
              disabled={isLoading}
              className="mt-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading
                ? t("login.submitWait") // "Please wait…"
                : mode === "login"
                  ? t("login.submitLogin") // "Log in"
                  : t("login.submitSignup") // "Create account"
              }
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
