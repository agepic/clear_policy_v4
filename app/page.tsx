/*
 * =============================================================================
 * HOME PAGE — app/page.tsx
 * =============================================================================
 *
 * This is the MAIN PAGE of the Clear Policy app. When a user visits "/",
 * this is what they see.
 *
 * WHAT DOES THIS APP DO?
 * ----------------------
 * Clear Policy takes long, confusing Terms & Conditions or Privacy Policies
 * and uses AI to turn them into a simple, easy-to-read summary.
 *
 * HOW THIS PAGE WORKS:
 * --------------------
 * 1. First, it checks if the user is logged in (by looking at localStorage).
 *    If not logged in → redirect them to the /login page.
 *
 * 2. The user picks ONE of three modes:
 *    - "app"  → type the name of an app (e.g. "Instagram") and we find its T&C
 *    - "link" → paste a URL directly to a terms page
 *    - "file" → upload a PDF or .txt file that contains a policy
 *
 * 3. When they click "Summarize", the form sends the data to /api/summarize
 *    which does the heavy lifting (fetching the policy text, calling the AI).
 *
 * 4. The summary is displayed on the right side of the page, with:
 *    - A risk badge (Low / Medium / High depending on warnings count)
 *    - Main bullet points
 *    - Key clauses (important sections explained simply)
 *    - Warnings / red flags
 *    - Copy-to-clipboard and download buttons
 *
 * 5. Recent searches are saved to localStorage so the user can quickly
 *    re-run a past search.
 *
 * COMPONENTS IN THIS FILE:
 * - Home()              → the main page layout and logic
 * - SkeletonLoader()    → fake placeholder while loading (the gray bars you see)
 * - ModeSelector()      → the three tabs: "Search app", "Upload file", "Paste link"
 * - SummaryResults()    → displays the AI summary once it's ready
 * - ServiceShortcuts()  → the grid of popular apps (YouTube, Snapchat, etc.)
 * - Icon components     → small SVG icons for each app shortcut
 * =============================================================================
 */

"use client";
// ^ "use client" tells Next.js: "this file runs in the BROWSER, not on the server."
//   We need this because we use React hooks like useState and useEffect, which
//   only work in the browser.

import { useState, useEffect } from "react";
// ^ useState  → lets us store and update data that the UI reacts to (like form inputs)
//   useEffect → lets us run code when the page first loads or when something changes

import { LanguageSwitcher, useLocale } from "./providers";
// ^ LanguageSwitcher → the EN/عربي toggle button
//   useLocale        → a custom hook that gives us the current language and a
//                      translation function t() so we can show text in English or Arabic

import type { Locale } from "@/lib/i18n/constants";
// ^ Locale is a TypeScript type. It can only be "en" or "ar".
//   We use it to know which language the user has picked.

// ---------- TYPE DEFINITIONS ----------

// "Mode" represents which of the 3 input methods the user chose.
// It can only be one of these three strings.
type Mode = "app" | "file" | "link";

// This is the shape of the data we get back from the /api/summarize endpoint.
// Think of it like a "contract" — the API promises to send us data that looks like this.
type SummaryResponse = {
  summaryBullets: string[]; // Array of plain-language bullet points
  keyClauses: { label: string; text: string }[]; // Important sections with a title and explanation
  warnings: string[]; // Red flags the user should know about
  analyzedChars?: number; // How many characters of text the AI actually read (optional)
};

// ---------- CONSTANTS ----------

// Keys for storing data in the browser's localStorage (like a mini database in your browser)
const RECENT_KEY = "clearpolicy_recent"; // Key for recent searches list
const RECENT_MAX = 5; // We only keep the last 5 searches
const SESSION_KEY = "clearpolicy_session"; // Key for the logged-in user's session

// =============================================================================
// HOME COMPONENT — the main page
// =============================================================================
export default function Home() {
  // --- Get translation tools ---
  const { locale, t } = useLocale();
  // locale → current language ("en" or "ar")
  // t()    → translation function. t("home.heroTitle") returns the title in the right language.

  // --- State variables ---
  // Think of each useState as a "box" that holds a value. When the value changes,
  // React automatically re-renders (redraws) the parts of the page that use it.

  const [authChecked, setAuthChecked] = useState(false);
  // Have we finished checking if the user is logged in? Starts as false.

  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  // The logged-in user's email. null means "not logged in yet".

  const [mode, setMode] = useState<Mode>("app");
  // Which input mode is selected: "app", "file", or "link". Starts on "app".

  const [appName, setAppName] = useState("");
  // The app name the user typed (only used in "app" mode).

  const [url, setUrl] = useState("");
  // The URL the user pasted (only used in "link" mode).

  const [file, setFile] = useState<File | null>(null);
  // The file the user uploaded (only used in "file" mode).

  const [isLoading, setIsLoading] = useState(false);
  // Are we currently waiting for the AI to respond? Shows a loading spinner when true.

  const [error, setError] = useState<string | null>(null);
  // If something goes wrong, this holds the error message to show the user.

  const [result, setResult] = useState<SummaryResponse | null>(null);
  // The summary data from the API. null means "no results yet".

  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  // A list of the user's last few searches (app names or URLs).

  const [lastSummaryLocale, setLastSummaryLocale] = useState<Locale | null>(
    null
  );
  // Which language was the last summary generated in?
  // We use this to show a hint if the user changes language after generating a summary.

  // --- EFFECT: Check if the user is logged in ---
  // useEffect with [] runs ONCE when the page first loads.
  useEffect(() => {
    try {
      // Try to read the session from localStorage
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) {
        // No session found → send them to the login page
        window.location.href = "/login";
        return;
      }
      // Parse the JSON string back into an object
      const parsed = JSON.parse(raw) as unknown;
      // Make sure it's an object with an "email" string property
      if (
        parsed &&
        typeof parsed === "object" &&
        "email" in parsed &&
        typeof (parsed as { email: unknown }).email === "string"
      ) {
        // Session is valid → save the email and mark auth as checked
        setSessionEmail((parsed as { email: string }).email);
        setAuthChecked(true);
      } else {
        // Session data is corrupted → go to login
        window.location.href = "/login";
      }
    } catch {
      // If anything goes wrong (e.g. JSON is broken) → go to login
      window.location.href = "/login";
    }
  }, []);

  // --- EFFECT: Load recent searches from localStorage ---
  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        // Make sure it's an array of strings before using it
        if (Array.isArray(parsed) && parsed.every((x) => typeof x === "string")) {
          setRecentSearches(parsed.slice(0, RECENT_MAX));
        }
      }
    } catch {
      // If localStorage is broken or empty, just ignore it
    }
  }, []);

  // --- FUNCTION: Log the user out ---
  function logout() {
    // Remove their session from the browser and redirect to login
    localStorage.removeItem(SESSION_KEY);
    window.location.href = "/login";
  }

  // --- FUNCTION: When user clicks a service shortcut (like "YouTube") ---
  function pickService(name: string) {
    setMode("app"); // Switch to "app" mode
    setAppName(name); // Fill in the app name
    setUrl(""); // Clear the URL field
    setFile(null); // Clear any uploaded file
    setResult(null); // Clear any previous summary
    setLastSummaryLocale(null);
    setError(null); // Clear any error
  }

  // --- FUNCTION: Handle form submission (when user clicks "Summarize") ---
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); // Prevent the browser from reloading the page (default form behavior)
    setError(null); // Clear old errors
    setResult(null); // Clear old results
    setLastSummaryLocale(null);

    // --- Validation: make sure the user filled in the right field ---
    if (mode === "link" && !url) {
      setError(t("home.errLinkRequired"));
      return; // Stop here, don't send the request
    }
    if (mode === "app" && !appName.trim()) {
      setError(t("home.errAppRequired"));
      return;
    }
    if (mode === "file" && !file) {
      setError(t("home.errFileRequired"));
      return;
    }

    // --- Send the request to our API ---
    setIsLoading(true); // Show loading state
    try {
      let response: Response;

      if (mode === "file") {
        // For file uploads, we use FormData (like how a normal HTML form sends files)
        const formData = new FormData();
        formData.append("mode", "file");
        formData.append("locale", locale);
        if (file) {
          formData.append("file", file);
        }
        response = await fetch("/api/summarize", {
          method: "POST",
          body: formData,
        });
      } else {
        // For "app" and "link" modes, we send JSON (a text-based format)
        const body =
          mode === "link"
            ? { mode: "link" as const, url, locale }
            : { mode: "app" as const, appName: appName.trim(), locale };
        response = await fetch("/api/summarize", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body), // Convert the object to a JSON string
        });
      }

      // --- Handle errors from the API ---
      if (!response.ok) {
        // response.ok is false when the server returns an error status (like 400, 500, etc.)
        let message = t("home.errGeneric");
        try {
          const text = await response.text();
          const data = text
            ? (JSON.parse(text) as { error?: string; detail?: string })
            : null;
          if (data?.error) {
            // Use the specific error message from the server
            message = data.detail ? `${data.error} ${data.detail}` : data.error;
          } else if (text && response.status >= 500)
            message = t("home.errServer").replace(
              "{status}",
              String(response.status)
            );
        } catch {
          if (response.status >= 500)
            message = t("home.errServer").replace(
              "{status}",
              String(response.status)
            );
        }
        throw new Error(message);
      }

      // --- Success! Parse the summary data ---
      const data = (await response.json()) as SummaryResponse;
      setResult(data); // Store the results so the UI displays them
      setLastSummaryLocale(locale); // Remember which language this summary is in

      // --- Save this search to recent searches ---
      const query = mode === "app" ? appName.trim() : mode === "link" ? url : "";
      if (query) {
        setRecentSearches((prev) => {
          // Put the new search at the top, remove duplicates, keep max 5
          const next = [query, ...prev.filter((q) => q !== query)].slice(0, RECENT_MAX);
          try {
            localStorage.setItem(RECENT_KEY, JSON.stringify(next));
          } catch {
            // localStorage might be full or disabled — just ignore
          }
          return next;
        });
      }
    } catch (err) {
      // If anything went wrong, show the error message
      setError(err instanceof Error ? err.message : t("home.errUnexpected"));
    } finally {
      // This runs whether the request succeeded or failed — stop the loading spinner
      setIsLoading(false);
    }
  }

  // --- LOADING STATE: Show a simple message while checking auth ---
  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(1200px_500px_at_20%_-10%,var(--accent-soft),transparent),radial-gradient(900px_500px_at_100%_0%,var(--accent-2-soft),transparent),var(--background)] text-[var(--foreground)]">
        <p className="text-sm text-slate-600">{t("common.loading")}</p>
      </div>
    );
  }

  // If the user changed the interface language AFTER generating a summary,
  // show a hint telling them to regenerate to get the summary in the new language.
  const showSummaryLocaleHint =
    result &&
    lastSummaryLocale !== null &&
    locale !== lastSummaryLocale;

  // ==========================================================================
  // THE ACTUAL PAGE LAYOUT (what the user sees)
  // ==========================================================================
  return (
    <div className="min-h-screen bg-[radial-gradient(1200px_500px_at_20%_-10%,var(--accent-soft),transparent),radial-gradient(900px_500px_at_100%_0%,var(--accent-2-soft),transparent),var(--background)] text-[var(--foreground)]">
      {/* The entire page is wrapped in a gradient background */}

      <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
        {/* mx-auto centers the content. max-w-6xl limits the width so it doesn't stretch too wide on big screens. */}

        {/* ===== HEADER: Logo, language switcher, user email, logout, AI badge ===== */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4 sm:mb-8">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <img
              src="/logo.svg"
              alt={t("brand.logoAlt")}
              className="h-11 w-auto sm:h-14"
            />
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
            {/* Language toggle: EN / عربي */}
            <LanguageSwitcher />

            {/* Show the logged-in user's email */}
            {sessionEmail ? (
              <span
                className="max-w-[160px] truncate text-xs text-slate-600 sm:max-w-[220px]"
                title={sessionEmail}
              >
                {sessionEmail}
              </span>
            ) : null}

            {/* Logout button */}
            <button
              type="button"
              onClick={logout}
              className="rounded-full border border-[var(--border-subtle)] bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-sm transition-colors hover:bg-white"
            >
              {t("home.logout")}
            </button>

            {/* "AI policy assistant" badge — just a label, not a button */}
            <span className="rounded-full border border-[var(--border-subtle)] bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm backdrop-blur-sm">
              {t("home.aiBadge")}
            </span>
          </div>
        </header>

        {/* ===== MAIN CONTENT: Two columns on desktop, stacked on mobile ===== */}
        <section className="grid flex-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-8">

          {/* ===== LEFT COLUMN: Input form ===== */}
          <div className="flex flex-col gap-8">
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-8">
              {/* Hero title and subtitle */}
              <h2 className="mb-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                {t("home.heroTitle")}
              </h2>
              <p className="mb-6 text-sm leading-relaxed text-slate-600 sm:text-base">
                {t("home.heroSubtitle")}
              </p>

              {/* Mode selector tabs: "Search app" / "Upload file" / "Paste link" */}
              <ModeSelector mode={mode} onChange={setMode} t={t} />

              {/* Popular service shortcut buttons (YouTube, Snapchat, etc.) */}
              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-2)]">
                  {t("home.shortcutsTitle")}
                </p>
                <ServiceShortcuts onPick={pickService} />
              </div>

              {/* ===== THE FORM ===== */}
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">

                {/* --- APP MODE: Text input for app name --- */}
                {mode === "app" && (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-slate-700">
                      {t("home.labelApp")}
                    </label>
                    <input
                      type="text"
                      value={appName}
                      onChange={(e) => setAppName(e.target.value)}
                      placeholder={t("home.placeholderApp")}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-slate-50/80 px-3 py-2.5 text-sm outline-none ring-[var(--accent)]/0 transition focus:border-[var(--accent)]/70 focus:bg-white focus:ring-2 sm:text-base"
                    />
                    <p className="text-xs text-slate-500">{t("home.hintApp")}</p>
                  </div>
                )}

                {/* --- LINK MODE: URL input --- */}
                {mode === "link" && (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-slate-700">
                      {t("home.labelLink")}
                    </label>
                    <input
                      type="url"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder={t("home.placeholderLink")}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-slate-50/80 px-3 py-2.5 text-sm outline-none ring-[var(--accent)]/0 transition focus:border-[var(--accent)]/70 focus:bg-white focus:ring-2 sm:text-base"
                    />
                    <p className="text-xs text-slate-500">{t("home.hintLink")}</p>
                  </div>
                )}

                {/* --- FILE MODE: File upload --- */}
                {mode === "file" && (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-slate-700">
                      {t("home.labelFile")}
                    </label>
                    <div className="flex flex-col gap-3 rounded-xl border border-dashed border-[var(--border-subtle)] bg-slate-50/70 p-4">
                      <input
                        type="file"
                        accept=".pdf,.txt"
                        onChange={(e) =>
                          setFile(e.target.files ? e.target.files[0] : null)
                        }
                        className="text-sm file:me-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[var(--accent)] file:px-3 file:py-2 file:text-xs file:font-medium file:text-white hover:file:bg-emerald-700"
                      />
                      <p className="text-xs text-slate-500">{t("home.hintFile")}</p>
                      {/* Show the selected file name */}
                      {file && (
                        <p className="text-xs font-medium text-slate-600">
                          {t("home.selectedFile")} {file.name}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* --- RECENT SEARCHES: Clickable pills for past searches --- */}
                {recentSearches.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                      {t("home.recent")}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {recentSearches.map((query) => (
                        <button
                          key={query}
                          type="button"
                          onClick={() => {
                            // If the recent search looks like a URL, switch to link mode
                            if (/^https?:\/\//i.test(query)) {
                              setMode("link");
                              setUrl(query);
                              setAppName("");
                              setFile(null);
                            } else {
                              // Otherwise it's an app name
                              setMode("app");
                              setAppName(query);
                              setUrl("");
                              setFile(null);
                            }
                            setResult(null);
                            setLastSummaryLocale(null);
                            setError(null);
                          }}
                          className="rounded-full border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:border-[var(--accent)]/50 hover:bg-[var(--accent-soft)]/50"
                        >
                          {/* Truncate long queries to 32 chars with "…" */}
                          {query.length > 32 ? query.slice(0, 32) + "…" : query}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* --- ERROR MESSAGE: Red box shown when something goes wrong --- */}
                {error && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                  </p>
                )}

                {/* --- SUBMIT BUTTON and disclaimer --- */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex w-full items-center justify-center rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-emerald-400 disabled:opacity-80 sm:w-auto sm:px-6 sm:text-base"
                  >
                    {isLoading ? t("home.submitting") : t("home.submit")}
                  </button>
                  <span className="hidden text-xs text-slate-500 sm:inline sm:text-sm">
                    {t("home.llmDisclaimer")}
                  </span>
                </div>
              </form>
            </div>
          </div>

          {/* ===== RIGHT COLUMN: "Why Clear Policy?" info + Summary results ===== */}
          <aside className="flex flex-col gap-4">
            {/* "Why Clear Policy?" informational card */}
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6">
              <h3 className="mb-1 text-sm font-semibold uppercase tracking-[0.18em] text-[var(--accent-2)]">
                {t("home.whyTitle")}
              </h3>
              <p className="mb-4 text-sm leading-relaxed text-slate-600">
                {t("home.whyIntro")}
              </p>
              <ul className="space-y-2 text-sm text-slate-700">
                <li className="flex gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                  <span>{t("home.whyBullet1")}</span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                  <span>{t("home.whyBullet2")}</span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                  <span>{t("home.whyBullet3")}</span>
                </li>
              </ul>
            </div>

            {/* ===== SUMMARY PANEL: Shows loading skeleton, empty state, or results ===== */}
            <div className="flex-1 rounded-3xl border border-[var(--border-subtle)] bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-[var(--accent-2)]">
                {t("home.summaryTitle")}
              </h3>

              {/* Hint: "You changed the language — click Regenerate to update the summary" */}
              {showSummaryLocaleHint && (
                <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                  {t("home.summaryLocaleHint")}
                </p>
              )}

              {/* Empty state: no results yet and not loading */}
              {!result && !isLoading && (
                <p className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--accent-soft)]/40 p-3 text-sm leading-relaxed text-slate-500">
                  {t("home.summaryEmpty")}
                </p>
              )}

              {/* Loading: show animated gray bars as a placeholder */}
              {isLoading && <SkeletonLoader />}

              {/* Results: show the actual AI summary */}
              {result && (
                <SummaryResults
                  result={result}
                  onRegenerate={() =>
                    handleSubmit({ preventDefault: () => {} } as React.FormEvent)
                  }
                  isRegenerating={isLoading}
                />
              )}
            </div>
          </aside>
        </section>

        {/* ===== FOOTER: Legal disclaimer ===== */}
        <footer className="mt-8 border-t border-[var(--border-subtle)] pt-4 text-xs text-slate-500">
          {t("home.footer")}
        </footer>
      </main>
    </div>
  );
}

/*
 * =============================================================================
 * SKELETON LOADER
 * =============================================================================
 * This shows a "fake" summary while the real one is loading.
 * It uses gray animated bars (Tailwind's animate-pulse) to mimic
 * the layout of the actual summary. This is called a "skeleton screen"
 * and it's a common UX pattern — it tells the user "content is coming".
 * =============================================================================
 */
function SkeletonLoader() {
  return (
    <div className="space-y-5 text-sm">
      {/* Fake risk badge */}
      <div className="h-8 w-24 animate-pulse rounded-full bg-slate-200" />

      {/* Fake "main points" section */}
      <section>
        <div className="mb-2 h-3 w-24 animate-pulse rounded bg-slate-200" />
        <ul className="space-y-2 ps-4">
          {/* Create 5 fake bullet point bars, each slightly shorter than the last */}
          {[1, 2, 3, 4, 5].map((i) => (
            <li
              key={i}
              className="h-4 animate-pulse rounded bg-slate-100"
              style={{ width: `${80 - i * 5}%` }}
            />
          ))}
        </ul>
      </section>

      {/* Fake "key clauses" section */}
      <section>
        <div className="mb-2 h-3 w-28 animate-pulse rounded bg-slate-200" />
        <div className="space-y-2">
          <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
        </div>
      </section>

      {/* Fake "warnings" section */}
      <section>
        <div className="mb-2 h-3 w-32 animate-pulse rounded bg-slate-200" />
        <ul className="space-y-2 ps-4">
          <li className="h-4 w-[85%] animate-pulse rounded bg-slate-100" />
          <li className="h-4 w-[75%] animate-pulse rounded bg-slate-100" />
        </ul>
      </section>
    </div>
  );
}

/*
 * =============================================================================
 * MODE SELECTOR
 * =============================================================================
 * The three-tab selector at the top of the form:
 *   [Search for an app] [Upload a file] [Paste a link]
 *
 * Props:
 * - mode     → which tab is currently active
 * - onChange → callback to switch tabs
 * - t        → translation function
 * =============================================================================
 */
type ModeSelectorProps = {
  mode: Mode;
  onChange: (mode: Mode) => void;
  t: (path: string) => string;
};

function ModeSelector({ mode, onChange, t }: ModeSelectorProps) {
  // Each option has an id ("app", "file", "link") and keys for looking up translated text
  const options: { id: Mode; labelKey: string; descKey: string }[] = [
    {
      id: "app",
      labelKey: "home.modeAppLabel",
      descKey: "home.modeAppDesc",
    },
    {
      id: "file",
      labelKey: "home.modeFileLabel",
      descKey: "home.modeFileDesc",
    },
    {
      id: "link",
      labelKey: "home.modeLinkLabel",
      descKey: "home.modeLinkDesc",
    },
  ];

  return (
    <div className="inline-grid w-full gap-2 rounded-2xl bg-slate-50/80 p-1.5 sm:grid-cols-3">
      {options.map((opt) => {
        const isActive = opt.id === mode; // Is this the currently selected tab?
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`flex flex-col items-start rounded-xl px-3 py-2.5 text-start text-xs transition sm:px-4 sm:py-3 sm:text-sm ${
              isActive
                ? "bg-white text-slate-900 shadow-sm ring-1 ring-[var(--accent)]/70" // Active tab styling
                : "text-slate-600 hover:bg-white/80 hover:text-slate-900" // Inactive tab styling
            }`}
          >
            <span className="mb-0.5 font-semibold">{t(opt.labelKey)}</span>
            <span className="text-[11px] text-slate-500 sm:text-xs">
              {t(opt.descKey)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/*
 * =============================================================================
 * SUMMARY RESULTS
 * =============================================================================
 * This component displays the AI-generated summary after the API responds.
 * It includes:
 * - A risk badge (Low / Medium / High based on how many warnings there are)
 * - Regenerate button (to re-run the summary)
 * - Copy All and Download buttons
 * - Three collapsible sections: Main Points, Key Clauses, Warnings
 * - Each section can be collapsed/expanded by clicking its header
 * - Each section has its own "Copy" button
 *
 * Props:
 * - result         → the summary data from the API
 * - onRegenerate   → function to call when user clicks "Regenerate"
 * - isRegenerating → whether a regeneration is in progress
 * =============================================================================
 */
function SummaryResults({
  result,
  onRegenerate,
  isRegenerating,
}: {
  result: SummaryResponse;
  onRegenerate: () => void;
  isRegenerating: boolean;
}) {
  const { locale, t } = useLocale();

  // Track which sections are collapsed (hidden). We use a Set to store section names.
  type SectionKey = "bullets" | "clauses" | "warnings";
  const [collapsed, setCollapsed] = useState<Set<SectionKey>>(new Set());
  // Track which copy button was just clicked (to show "Copied!" feedback)
  const [copied, setCopied] = useState<string | null>(null);

  // Toggle a section open/closed
  const toggle = (key: SectionKey) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); // Was collapsed → open it
      else next.add(key); // Was open → collapse it
      return next;
    });
  };

  // Copy text to the user's clipboard
  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key); // Show "Copied!" on this specific button
      window.setTimeout(() => setCopied(null), 2000); // Reset after 2 seconds
    } catch {
      // Some browsers block clipboard access — just ignore
    }
  };

  // --- Prepare plain-text versions of each section (for copy/download) ---
  const bulletsText = result.summaryBullets.map((b) => `• ${b}`).join("\n");
  const clausesText = result.keyClauses
    .map((c) => `${c.label}\n${c.text}`)
    .join("\n\n");
  const warningsText = result.warnings.map((w) => `• ${w}`).join("\n");
  // Combine everything into one big text block
  const fullText = [
    t("home.exportMainPoints"),
    bulletsText,
    "",
    t("home.exportKeyClauses"),
    clausesText,
    "",
    t("home.exportWarnings"),
    warningsText,
  ]
    .filter(Boolean) // Remove empty strings
    .join("\n\n");

  // --- Download the summary as a .txt file ---
  const downloadTxt = () => {
    // Create a "blob" (a chunk of data) with our text
    const blob = new Blob([fullText], { type: "text/plain;charset=utf-8" });
    // Create an invisible link element, point it at the blob, and "click" it
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "policy-summary.txt";
    a.click();
    // Clean up the temporary URL
    URL.revokeObjectURL(a.href);
  };

  // --- Determine risk level based on the number of warnings ---
  // 0 warnings → Low Risk, 1-2 warnings → Medium Risk, 3+ warnings → High Risk
  const riskLevel =
    result.warnings.length === 0
      ? "low"
      : result.warnings.length <= 2
        ? "medium"
        : "high";

  // Get the translated label and CSS classes for the risk badge
  const riskLabel =
    riskLevel === "low"
      ? t("home.riskLow")
      : riskLevel === "medium"
        ? t("home.riskMedium")
        : t("home.riskHigh");
  const riskClass =
    riskLevel === "low"
      ? "bg-emerald-100 text-emerald-800 ring-emerald-200" // Green
      : riskLevel === "medium"
        ? "bg-amber-100 text-amber-800 ring-amber-200" // Yellow/amber
        : "bg-red-100 text-red-800 ring-red-200"; // Red

  // For formatting numbers (e.g. "12,345" in English or "١٢٬٣٤٥" in Arabic)
  const numLocale = locale === "ar" ? "ar" : "en";

  return (
    <div className="space-y-5 text-sm text-slate-700">
      {/* --- Top bar: Risk badge + action buttons --- */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Risk badge */}
        <span
          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${riskClass}`}
        >
          {riskLabel}
        </span>

        {/* Regenerate button */}
        <button
          type="button"
          onClick={onRegenerate}
          disabled={isRegenerating}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          aria-label={t("home.regenerateAria")}
        >
          <RefreshIcon className="h-3.5 w-3.5" />
          {t("home.regenerate")}
        </button>

        {/* Copy all button */}
        <button
          type="button"
          onClick={() => copyToClipboard(fullText, "all")}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50"
        >
          {copied === "all" ? t("common.copied") : t("home.copyAll")}
        </button>

        {/* Download button */}
        <button
          type="button"
          onClick={downloadTxt}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50"
        >
          {t("home.downloadSummary")}
        </button>
      </div>

      {/* --- MAIN POINTS section (collapsible bullet list) --- */}
      {result.summaryBullets.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => toggle("bullets")}
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 hover:text-slate-700"
            >
              {/* Arrow icon that rotates when collapsed/expanded */}
              <ChevronIcon
                className={`h-4 w-4 transition rtl:scale-x-[-1] ${collapsed.has("bullets") ? "" : "-rotate-90"}`}
              />
              {t("home.sectionMainPoints")}
            </button>
            <button
              type="button"
              onClick={() => copyToClipboard(bulletsText, "bullets")}
              className="text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              {copied === "bullets" ? t("common.copied") : t("common.copy")}
            </button>
          </div>
          {/* The content slides open/closed using max-height + overflow-hidden */}
          <div
            className={`overflow-hidden transition-[height] duration-200 ${
              collapsed.has("bullets") ? "max-h-0 opacity-0" : "max-h-[2000px] opacity-100"
            }`}
          >
            <ul className="list-disc space-y-1 ps-4 marker:text-[var(--accent)]">
              {result.summaryBullets.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* --- KEY CLAUSES section (collapsible cards) --- */}
      {result.keyClauses.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => toggle("clauses")}
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-2)] hover:opacity-90"
            >
              <ChevronIcon
                className={`h-4 w-4 transition rtl:scale-x-[-1] ${collapsed.has("clauses") ? "" : "-rotate-90"}`}
              />
              {t("home.sectionKeyClauses")}
            </button>
            <button
              type="button"
              onClick={() => copyToClipboard(clausesText, "clauses")}
              className="text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              {copied === "clauses" ? t("common.copied") : t("common.copy")}
            </button>
          </div>
          <div
            className={`overflow-hidden transition-[height] duration-200 ${
              collapsed.has("clauses") ? "max-h-0 opacity-0" : "max-h-[3000px] opacity-100"
            }`}
          >
            <div className="space-y-2">
              {/* Each clause is a card with a label (title) and explanation text */}
              {result.keyClauses.map((clause, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/80 p-3"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-2)]">
                    {clause.label}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">
                    {clause.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* --- WARNINGS section (collapsible red-text bullet list) --- */}
      {result.warnings.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => toggle("warnings")}
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-red-600 hover:opacity-90"
            >
              <ChevronIcon
                className={`h-4 w-4 transition rtl:scale-x-[-1] ${collapsed.has("warnings") ? "" : "-rotate-90"}`}
              />
              {t("home.sectionWarnings")}
            </button>
            <button
              type="button"
              onClick={() => copyToClipboard(warningsText, "warnings")}
              className="text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              {copied === "warnings" ? t("common.copied") : t("common.copy")}
            </button>
          </div>
          <div
            className={`overflow-hidden transition-[height] duration-200 ${
              collapsed.has("warnings") ? "max-h-0 opacity-0" : "max-h-[1000px] opacity-100"
            }`}
          >
            <ul className="list-disc space-y-1 ps-4 text-red-700">
              {result.warnings.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* --- Footer: How many characters were analyzed --- */}
      {typeof result.analyzedChars === "number" && (
        <p className="text-xs text-slate-500">
          {t("home.analyzedChars").replace(
            "{n}",
            result.analyzedChars.toLocaleString(numLocale)
          )}
        </p>
      )}
    </div>
  );
}

/*
 * =============================================================================
 * ICON COMPONENTS
 * =============================================================================
 * These are small SVG icons used throughout the page.
 * SVG = Scalable Vector Graphics — a way to draw shapes with code instead of
 * using image files. They stay sharp at any size.
 * =============================================================================
 */

// A small ">" chevron arrow — used to show collapse/expand state
function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

// A circular arrow icon — used on the "Regenerate" button
function RefreshIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 21h5v-5" />
    </svg>
  );
}

/*
 * =============================================================================
 * SERVICE SHORTCUTS
 * =============================================================================
 * A grid of popular app/service buttons. When clicked, they fill in the
 * app name automatically so the user doesn't have to type it.
 * =============================================================================
 */
function ServiceShortcuts({ onPick }: { onPick: (name: string) => void }) {
  // List of popular services with their icons
  const services: { name: string; icon: React.ReactNode }[] = [
    { name: "YouTube", icon: <YoutubeIcon /> },
    { name: "Snapchat", icon: <SnapchatIcon /> },
    { name: "Instagram", icon: <InstagramIcon /> },
    { name: "Netflix", icon: <NetflixIcon /> },
    { name: "Spotify", icon: <SpotifyIcon /> },
    { name: "TikTok", icon: <TikTokIcon /> },
    { name: "X (Twitter)", icon: <XIcon /> },
    { name: "Absher", icon: <AbsherIcon /> },
    { name: "OpenAI", icon: <OpenAIIcon /> },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {services.map((service) => (
        <button
          key={service.name}
          type="button"
          onClick={() => onPick(service.name)}
          className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-2 text-start text-xs font-medium text-slate-700 shadow-sm transition hover:border-[var(--accent)]/50 hover:bg-[var(--accent-soft)]/50 sm:text-sm"
        >
          {/* Small icon in a rounded box */}
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 ring-1 ring-black/5">
            {service.icon}
          </span>
          <span className="truncate">{service.name}</span>
        </button>
      ))}
    </div>
  );
}

/*
 * The following are SVG icon components for each service.
 * Each one draws the service's logo using SVG paths.
 * They're all the same pattern: a small function that returns an <svg> element.
 */

function YoutubeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M23.5 7.3a3 3 0 0 0-2.1-2.1C19.5 4.7 12 4.7 12 4.7s-7.5 0-9.4.5A3 3 0 0 0 .5 7.3 31 31 0 0 0 0 12a31 31 0 0 0 .5 4.7 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-4.7ZM9.6 15.3V8.7l6 3.3-6 3.3Z" />
    </svg>
  );
}

function SnapchatIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M12 2c3.4 0 6 2.6 6 6v2.2c0 .8.4 1.5 1.1 1.9l1 .5c.7.3.7 1.4 0 1.7l-1 .5c-.4.2-.7.5-.9.9-.6 1.1-1.6 1.8-2.8 2.1-.6.1-1 .7-1.1 1.3-.1.5-.5.9-1 .9h-2.6c-.5 0-.9-.4-1-.9-.1-.6-.5-1.2-1.1-1.3-1.2-.3-2.2-1-2.8-2.1-.2-.4-.5-.7-.9-.9l-1-.5c-.7-.3-.7-1.4 0-1.7l1-.5c.7-.4 1.1-1.1 1.1-1.9V8c0-3.4 2.6-6 6-6Zm0 1.8C9.5 3.8 7.8 5.5 7.8 8v2.2a4 4 0 0 1-2.2 3.6l-.2.1.2.1c.9.5 1.6 1.2 2 2.1.3.5.8.9 1.3 1 .7.2 1.3.6 1.8 1.2h2.6c.5-.6 1.1-1 1.8-1.2.6-.1 1-.5 1.3-1 .5-.9 1.1-1.6 2-2.1l.2-.1-.2-.1a4 4 0 0 1-2.2-3.6V8c0-2.5-1.7-4.2-4.2-4.2Z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 1.8A3.2 3.2 0 0 0 3.8 7v10A3.2 3.2 0 0 0 7 20.2h10A3.2 3.2 0 0 0 20.2 17V7A3.2 3.2 0 0 0 17 3.8H7Zm5 3.4A4.8 4.8 0 1 1 7.2 12 4.8 4.8 0 0 1 12 7.2Zm0 1.8A3 3 0 1 0 15 12a3 3 0 0 0-3-3Zm5.2-2.2a1.1 1.1 0 1 1-1.1 1.1 1.1 1.1 0 0 1 1.1-1.1Z" />
    </svg>
  );
}

function NetflixIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M8 2h3l5 14V2h3v20l-3-.6-5-14V22l-3-.6V2Z" />
    </svg>
  );
}

function SpotifyIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.4 14.3a.8.8 0 0 1-1.1.2c-2.9-1.8-6.5-2.2-10.6-1.4a.8.8 0 1 1-.3-1.6c4.5-.9 8.5-.4 11.8 1.6a.8.8 0 0 1 .2 1.2Zm1.6-2.8a1 1 0 0 1-1.3.3c-3.3-2-8.2-2.6-12.1-1.5a1 1 0 1 1-.5-1.9c4.5-1.2 9.8-.5 13.6 1.8.5.3.7.9.3 1.3Zm.1-3a1.2 1.2 0 0 1-1.6.4c-3.7-2.2-9.7-2.4-13.2-1.4a1.2 1.2 0 1 1-.7-2.3c4.1-1.2 10.8-1 15.1 1.7.6.3.8 1 .4 1.6Z" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M14 2h2.4a4.5 4.5 0 0 0 3.6 3.4v2.5a7.1 7.1 0 0 1-3.6-1.1v6.3a6.1 6.1 0 1 1-5.3-6v2.5a3.6 3.6 0 1 0 2.9 3.5V2Z" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M3 3h4.8l4 5.8L16.9 3H21l-7.2 8.3L21 21h-4.8l-4.4-6.4L7 21H3l7.4-8.7L3 3Z" />
    </svg>
  );
}

function AbsherIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M12 2 3.5 5.4v5.6c0 4.8 3.2 9.3 8.5 10.9l.1.1.1-.1c5.3-1.6 8.5-6.1 8.5-10.9V5.4L12 2Zm0 2.2 6.3 2.4v4.4c0 3.7-2.3 7.1-6.3 8.6-4-1.5-6.3-4.9-6.3-8.6V6.6l6.3-2.4Z" />
    </svg>
  );
}

function OpenAIIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M8.5 3h6.2L19 7.3V19a2.2 2.2 0 0 1-2.2 2.2H8.5A2.2 2.2 0 0 1 6.3 19V5.2A2.2 2.2 0 0 1 8.5 3Zm5.5 1.7V8h3.8l-3.8-3.3ZM9 12.2h6v1.4H9v-1.4Zm0 2.8h6v1.4H9V15Zm0 2.8h4v1.4H9v-1.4Z" />
    </svg>
  );
}
