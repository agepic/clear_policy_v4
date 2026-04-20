/*
 * =============================================================================
 * i18n BARREL EXPORT — lib/i18n/index.ts
 * =============================================================================
 *
 * This is a "barrel file" — a common pattern in JavaScript/TypeScript projects.
 *
 * WHAT IS A BARREL FILE?
 * Instead of importing from specific files deep in the folder:
 *   import { parseLocale } from "@/lib/i18n/constants";
 *   import { ui } from "@/lib/i18n/messages";
 *   import { summarizeApiError } from "@/lib/i18n/api-errors";
 *
 * You can import everything from one place:
 *   import { parseLocale, ui, summarizeApiError } from "@/lib/i18n";
 *
 * It's like a reception desk that directs you to the right department.
 * The barrel file itself doesn't contain any logic — it just re-exports
 * things from the other files in the i18n/ folder.
 * =============================================================================
 */

// Re-export everything from constants.ts
export {
  LOCALE_STORAGE_KEY,
  DEFAULT_LOCALE,
  parseLocale,
  type Locale,
} from "./constants";

// Re-export the ui() translation function from messages.ts
export { ui } from "./messages";

// Re-export the API error functions and their types from api-errors.ts
export {
  summarizeApiError,
  authApiError,
  type SummarizeApiErrorKey,
  type AuthApiErrorKey,
} from "./api-errors";
