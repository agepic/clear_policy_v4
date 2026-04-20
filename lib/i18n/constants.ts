/*
 * =============================================================================
 * i18n CONSTANTS — lib/i18n/constants.ts
 * =============================================================================
 *
 * "i18n" stands for "internationalization" (i + 18 letters + n).
 * It's the system that makes the app work in multiple languages.
 *
 * This file defines the FOUNDATION of the language system:
 * - The key used to save the user's language preference in localStorage
 * - The Locale type (which languages we support)
 * - The default language
 * - A helper function to safely parse a locale value
 *
 * These constants are imported throughout the app wherever language
 * logic is needed.
 * =============================================================================
 */

// The key name used in localStorage to remember the user's language choice.
// When the user picks Arabic, we save "ar" under this key.
// When they come back later, we read this key to restore their choice.
export const LOCALE_STORAGE_KEY = "clearpolicy_locale";

// Locale type — the languages our app supports.
// "en" = English, "ar" = Arabic
// This is a TypeScript "union type" — a variable of type Locale can ONLY be "en" or "ar".
export type Locale = "en" | "ar";

// The default language to use when we can't determine the user's preference
// (e.g. first visit, localStorage is empty or broken).
export const DEFAULT_LOCALE: Locale = "en";

/*
 * Safely parse a locale value from localStorage (or any string).
 * If the value is "ar", return "ar". Otherwise, always default to "en".
 * This prevents bugs from invalid values like "fr" or null or undefined.
 */
export function parseLocale(value: string | null | undefined): Locale {
  return value === "ar" ? "ar" : "en";
}
