/*
 * =============================================================================
 * PROVIDERS — app/providers.tsx
 * =============================================================================
 *
 * This file creates the LANGUAGE SYSTEM for the entire app.
 *
 * WHAT IS A "PROVIDER" IN REACT?
 * ------------------------------
 * Imagine you have a piece of data (like the current language) that many
 * different components on the page need. Instead of passing it through
 * every single component like a chain (which gets messy), React lets you
 * create a "Context" — a shared data container that any component can
 * reach into and grab data from. A "Provider" is the component that
 * makes this data available.
 *
 * WHAT THIS FILE DOES:
 * 1. Creates a LocaleContext that holds:
 *    - locale    → the current language ("en" or "ar")
 *    - setLocale → a function to change the language
 *    - t()       → a translation function (give it a key like "home.heroTitle",
 *                   get back the text in the current language)
 *
 * 2. Exports useLocale() — a custom hook that any component can call to
 *    access the language data. Example: const { locale, t } = useLocale();
 *
 * 3. Exports LanguageSwitcher — the EN/عربي toggle button shown in the header.
 *
 * 4. Exports Providers — the wrapper component used in layout.tsx to make
 *    the language system available to all pages.
 *
 * HOW LANGUAGE PERSISTENCE WORKS:
 * - When the user picks a language, we save it to localStorage
 * - When the page loads, we read from localStorage to restore their choice
 * - We also update the HTML tag's "lang" and "dir" attributes so the browser
 *   knows which direction to render text (LTR for English, RTL for Arabic)
 * =============================================================================
 */

"use client";
// ^ This file uses browser-only features (localStorage, document, React hooks),
//   so it must run on the client side, not the server.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
// ^ React tools:
//   createContext     → creates the shared data container
//   useCallback      → memoizes a function so it doesn't get recreated on every render
//   useContext        → lets a component read data from a Context
//   useEffect        → runs code after the component renders (for side effects)
//   useLayoutEffect  → like useEffect but runs BEFORE the browser paints the screen
//   useMemo          → memoizes a value so it's not recalculated unnecessarily
//   useRef           → holds a value that persists across renders without causing re-renders
//   useState         → holds state that triggers re-renders when it changes
//   ReactNode        → TypeScript type for "anything React can render" (JSX, strings, etc.)

import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  parseLocale,
  type Locale,
} from "@/lib/i18n/constants";
// ^ DEFAULT_LOCALE = "en", the key name for localStorage, and the Locale type

import { ui } from "@/lib/i18n/messages";
// ^ ui() is the function that looks up a translation string by its path

/*
 * HELPER: Update the HTML document's language and text direction.
 * For Arabic → lang="ar", dir="rtl" (right-to-left)
 * For English → lang="en", dir="ltr" (left-to-right)
 */
function applyDocumentLocale(locale: Locale): void {
  if (typeof document === "undefined") return; // Safety check: don't run on the server
  const html = document.documentElement;
  html.lang = locale === "ar" ? "ar" : "en";
  html.dir = locale === "ar" ? "rtl" : "ltr";
}

// --- CONTEXT TYPE: The shape of data that the context provides ---
type LocaleContextValue = {
  locale: Locale; // Current language: "en" or "ar"
  setLocale: (next: Locale) => void; // Function to switch language
  t: (path: string) => string; // Translation function: t("home.heroTitle") → "Understand any..."
};

// Create the context with null as the default (no provider yet)
const LocaleContext = createContext<LocaleContextValue | null>(null);

/*
 * useLocale() — Custom Hook
 * Any component can call this to get the current language and translation function.
 * It throws an error if used outside of the LocaleProvider (safety check).
 *
 * USAGE:
 *   const { locale, t } = useLocale();
 *   <h1>{t("home.heroTitle")}</h1>
 */
export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used within LocaleProvider");
  }
  return ctx;
}

/*
 * HELPER: Read the stored language from localStorage.
 * Returns the saved locale or falls back to the default ("en").
 */
function readStoredLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE; // Server-side → use default
  try {
    return parseLocale(localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return DEFAULT_LOCALE;
  }
}

/*
 * LOCALE PROVIDER — The core component that manages the language state.
 * It wraps the entire app (via layout.tsx → Providers).
 *
 * HOW IT WORKS:
 * 1. On first render, it uses the default locale ("en") to match the server.
 * 2. Immediately after (useLayoutEffect), it reads the stored locale from localStorage
 *    and updates both the state and the HTML document.
 * 3. When the user changes the language (via setLocale), it saves to localStorage
 *    and updates the document direction.
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  // Start with the default locale to match server-side rendering
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);

  // A ref to track whether the locale change came from the user clicking the switcher
  // (as opposed to the initial load from localStorage)
  const localeChangeFromUser = useRef(false);

  // useLayoutEffect runs synchronously BEFORE the browser paints.
  // We use it here to read localStorage and apply the locale ASAP to avoid a flash.
  useLayoutEffect(() => {
    const stored = readStoredLocale();
    setLocaleState(stored);
    applyDocumentLocale(stored);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, stored);
    } catch {
      // localStorage might be full or disabled
    }
  }, []);

  // When the locale changes BECAUSE THE USER switched it, update the document and localStorage
  useEffect(() => {
    if (!localeChangeFromUser.current) return; // Skip if this isn't a user-initiated change
    localeChangeFromUser.current = false;
    applyDocumentLocale(locale);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // localStorage might be full or disabled
    }
  }, [locale]);

  // setLocale: the function we give to other components to change the language
  // useCallback ensures this function reference stays stable (performance optimization)
  const setLocale = useCallback((next: Locale) => {
    localeChangeFromUser.current = true; // Mark this as a user-initiated change
    setLocaleState(next);
  }, []);

  // t: the translation function — wraps the ui() function with the current locale
  const t = useCallback((path: string) => ui(locale, path), [locale]);

  // Package everything into one object for the context
  // useMemo ensures we don't create a new object on every render (performance optimization)
  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t]
  );

  // Provide the value to all child components
  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

/*
 * =============================================================================
 * LANGUAGE SWITCHER
 * =============================================================================
 * The EN/عربي toggle button shown in the header of every page.
 * When the user clicks "EN", it switches to English.
 * When the user clicks "عربي", it switches to Arabic.
 * The active language button is highlighted with the accent color.
 * =============================================================================
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useLocale();
  return (
    <div
      className={
        className ??
        "inline-flex rounded-full border border-[var(--border-subtle)] bg-white/80 p-0.5 text-xs font-medium shadow-sm backdrop-blur-sm"
      }
      role="group"
      aria-label={locale === "ar" ? "اختيار اللغة" : "Language"}
    >
      {/* English button */}
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`rounded-full px-2.5 py-1 transition ${
          locale === "en"
            ? "bg-[var(--accent)] text-white shadow-sm" // Active: green background
            : "text-slate-600 hover:text-slate-900" // Inactive: gray text
        }`}
      >
        {t("lang.en")}
      </button>
      {/* Arabic button */}
      <button
        type="button"
        onClick={() => setLocale("ar")}
        className={`rounded-full px-2.5 py-1 transition ${
          locale === "ar"
            ? "bg-[var(--accent)] text-white shadow-sm" // Active: green background
            : "text-slate-600 hover:text-slate-900" // Inactive: gray text
        }`}
      >
        {t("lang.ar")}
      </button>
    </div>
  );
}

/*
 * PROVIDERS — The top-level wrapper exported to layout.tsx.
 * Right now it only wraps children in LocaleProvider, but if you needed
 * more providers in the future (like a theme provider or auth provider),
 * you'd add them here.
 */
export function Providers({ children }: { children: ReactNode }) {
  return <LocaleProvider>{children}</LocaleProvider>;
}
