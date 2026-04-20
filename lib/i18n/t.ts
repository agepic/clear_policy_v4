/*
 * =============================================================================
 * TRANSLATION LOOKUP — lib/i18n/t.ts
 * =============================================================================
 *
 * This file contains the core translation lookup logic.
 * It takes a "path" like "home.heroTitle" and walks through a nested
 * object (a "message tree") to find the corresponding text.
 *
 * HOW IT WORKS:
 *
 * Imagine the messages object looks like this:
 * {
 *   en: {
 *     home: {
 *       heroTitle: "Understand any Terms & Conditions in minutes.",
 *       heroSubtitle: "Choose how you want..."
 *     }
 *   },
 *   ar: {
 *     home: {
 *       heroTitle: "افهم أي شروط وأحكام في دقائق.",
 *       heroSubtitle: "اختر كيف تريد..."
 *     }
 *   }
 * }
 *
 * When you call t("en", messages, "home.heroTitle"):
 * 1. It picks the "en" sub-tree
 * 2. It splits the path by "." → ["home", "heroTitle"]
 * 3. It walks: tree["home"] → { heroTitle: "..." }
 * 4. Then: result["heroTitle"] → "Understand any Terms & Conditions in minutes."
 *
 * FALLBACK BEHAVIOR:
 * If a translation is missing in the current language:
 * 1. First, try the current locale
 * 2. If not found, try English (the fallback language)
 * 3. If still not found, return the path itself (e.g. "home.heroTitle")
 *    so you can see what's missing
 * =============================================================================
 */

import type { Locale } from "./constants";

// A MessageTree is a nested object where the leaves (end values) are strings.
// Think of it like a folder structure:
//   home/
//     heroTitle → "Understand any..."
//     heroSubtitle → "Choose how..."
//   login/
//     welcomeBack → "Welcome back"
export type MessageTree = { [key: string]: string | MessageTree };

/*
 * HELPER: Walk through a nested object to find a value at a given path.
 *
 * Example:
 *   getLeaf({ home: { title: "Hello" } }, "home.title") → "Hello"
 *   getLeaf({ home: { title: "Hello" } }, "home.missing") → undefined
 *
 * How it works:
 * 1. Split the path by "." → ["home", "title"]
 * 2. Start at the root of the tree
 * 3. For each part, go one level deeper
 * 4. If we reach a string, that's our answer
 * 5. If we hit undefined or go too deep, return undefined
 */
function getLeaf(tree: MessageTree, path: string): string | undefined {
  const parts = path.split(".");
  let cur: string | MessageTree | undefined = tree;
  for (const p of parts) {
    if (cur === undefined || typeof cur === "string") return undefined;
    cur = cur[p];
  }
  return typeof cur === "string" ? cur : undefined;
}

/*
 * THE MAIN TRANSLATION FUNCTION
 *
 * Given a locale, a messages dictionary, and a dot-separated path,
 * returns the translated string.
 *
 * Tries the requested locale first, then falls back to English,
 * then falls back to returning the path itself.
 *
 * Example:
 *   t("ar", messages, "home.heroTitle")
 *   → First tries messages.ar.home.heroTitle
 *   → If missing, tries messages.en.home.heroTitle
 *   → If still missing, returns "home.heroTitle"
 */
export function t(
  locale: Locale,
  messages: Record<Locale, MessageTree>,
  path: string
): string {
  return (
    getLeaf(messages[locale], path) ?? // Try the requested language
    getLeaf(messages.en, path) ?? // Fall back to English
    path // Last resort: return the path itself
  );
}
