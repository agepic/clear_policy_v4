/*
 * =============================================================================
 * API ERROR MESSAGES — lib/i18n/api-errors.ts
 * =============================================================================
 *
 * This file contains all error messages that the API endpoints return,
 * in both English and Arabic.
 *
 * WHY ARE API ERRORS SEPARATE FROM UI MESSAGES?
 * The messages.ts file contains UI text (what the user sees on the page).
 * This file contains error text returned by the SERVER (API routes).
 * Keeping them separate makes the code cleaner and easier to maintain.
 *
 * TWO SETS OF ERROR MESSAGES:
 *
 * 1. SUMMARIZE API ERRORS (summarizeApiError)
 *    Used by /api/summarize — errors related to fetching, parsing, and summarizing policies.
 *    Examples: "Could not fetch the URL", "File type not supported", "Not enough text"
 *
 * 2. AUTH API ERRORS (authApiError)
 *    Used by /api/auth — errors related to login and signup.
 *    Examples: "Invalid email", "Account already exists", "Wrong password"
 *
 * HOW TO USE:
 *   import { summarizeApiError } from "@/lib/i18n/api-errors";
 *   return NextResponse.json({ error: summarizeApiError("link_fetch_failed", "en") });
 *   // Returns: { error: "Could not fetch the provided URL..." }
 * =============================================================================
 */

import type { Locale } from "./constants";

// --- SUMMARIZE API ERROR TYPES ---
// A "union type" of all possible error keys for the summarize API.
// TypeScript ensures you can only use one of these exact strings.
export type SummarizeApiErrorKey =
  | "invalid_body" // The request data is malformed
  | "not_configured" // GROQ_API_KEY is not set
  | "unsupported_mode" // Mode is not "app", "link", or "file"
  | "unexpected" // Something unexpected went wrong
  | "link_fetch_failed" // Couldn't download the URL
  | "link_not_enough_text" // The URL didn't have enough readable text
  | "app_no_urls" // Couldn't guess any URLs for this app
  | "app_fetch_failed" // Couldn't download any of the guessed URLs
  | "app_not_enough_text" // The guessed pages didn't have enough text
  | "invalid_file_payload" // File upload data is malformed
  | "unsupported_file_type" // File is not PDF or TXT
  | "file_read_failed" // Couldn't read/parse the uploaded file
  | "file_not_enough_text"; // The file didn't have enough text

/*
 * Summarize API error messages in both languages.
 * Each key maps to a user-friendly error message.
 */
const summarizeMessages: Record<Locale, Record<SummarizeApiErrorKey, string>> = {
  en: {
    invalid_body: "Invalid request body.",
    not_configured:
      "Summarization is not configured yet. Please set GROQ_API_KEY in your environment.",
    unsupported_mode: "Unsupported mode.",
    unexpected: "Unexpected error while summarizing policy.",
    link_fetch_failed:
      "Could not fetch the provided URL. Please check the link and try again.",
    link_not_enough_text:
      "The page does not appear to contain enough readable text to summarize.",
    app_no_urls:
      "Could not guess a terms page for this app. Try pasting a direct link instead.",
    app_fetch_failed:
      "We tried to open a likely terms page, but the request failed. Please paste a link manually.",
    app_not_enough_text:
      "The guessed page does not contain enough readable text. Try pasting a more specific link.",
    invalid_file_payload: "Invalid file upload payload.",
    unsupported_file_type:
      "Unsupported file type. Please upload a PDF or .txt file.",
    file_read_failed:
      "We could not read this file. Try another PDF/TXT file or paste a direct link instead.",
    file_not_enough_text:
      "The file does not appear to contain enough readable text to summarize.",
  },
  ar: {
    invalid_body: "طلب غير صالح.",
    not_configured:
      "التلخيص غير مهيأ بعد. يرجى تعيين GROQ_API_KEY في البيئة.",
    unsupported_mode: "وضع غير مدعوم.",
    unexpected: "حدث خطأ غير متوقع أثناء تلخيص السياسة.",
    link_fetch_failed:
      "تعذر جلب الرابط. تحقق من العنوان وحاول مرة أخرى.",
    link_not_enough_text:
      "لا يبدو أن الصفحة تحتوي على نص كافٍ للتلخيص.",
    app_no_urls:
      "تعذر تخمين صفحة الشروط لهذا التطبيق. جرّب لصق رابط مباشر.",
    app_fetch_failed:
      "حاولنا فتح صفحة شروط محتملة لكن الطلب فشل. يرجى لصق الرابط يدويًا.",
    app_not_enough_text:
      "الصفحة المُخمَّنة لا تحتوي على نص كافٍ. جرّب رابطًا أوضح.",
    invalid_file_payload: "بيانات رفع الملف غير صالحة.",
    unsupported_file_type:
      "نوع الملف غير مدعوم. يرجى رفع ملف PDF أو .txt.",
    file_read_failed:
      "تعذر قراءة الملف. جرّب ملفًا آخر أو الصق رابطًا مباشرًا.",
    file_not_enough_text:
      "لا يبدو أن الملف يحتوي على نص كافٍ للتلخيص.",
  },
};

/*
 * Look up a summarize API error message by key and locale.
 * Falls back to English if the Arabic translation is missing.
 *
 * Example: summarizeApiError("link_fetch_failed", "ar")
 * → "تعذر جلب الرابط. تحقق من العنوان وحاول مرة أخرى."
 */
export function summarizeApiError(
  key: SummarizeApiErrorKey,
  locale: Locale
): string {
  return summarizeMessages[locale][key] ?? summarizeMessages.en[key];
}

// --- AUTH API ERROR TYPES ---
// All possible error keys for the authentication API
export type AuthApiErrorKey =
  | "invalid_json" // The request body isn't valid JSON
  | "email_required" // Email field is empty
  | "invalid_email" // Email doesn't look like a real email
  | "password_required" // Password field is empty
  | "password_weak" // Password does not meet strength requirements (signup only)
  | "account_exists" // Trying to sign up with an email that's already registered
  | "invalid_credentials" // Wrong email or password during login
  | "server_error"; // Something unexpected went wrong on the server

/*
 * Auth API error messages in both languages.
 */
const authMessages: Record<Locale, Record<AuthApiErrorKey, string>> = {
  en: {
    invalid_json: "Invalid JSON body.",
    email_required: "Email is required",
    invalid_email: "Invalid email address",
    password_required: "Password is required",
    password_weak:
      "Password must be at least 8 characters and include at least one uppercase letter and one number.",
    account_exists: "An account with this email already exists.",
    invalid_credentials: "Invalid email or password.",
    server_error: "Something went wrong. Please try again.",
  },
  ar: {
    invalid_json: "محتوى JSON غير صالح.",
    email_required: "البريد الإلكتروني مطلوب",
    invalid_email: "عنوان البريد غير صالح",
    password_required: "كلمة المرور مطلوبة",
    password_weak:
      "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وأن تحتوي على حرف كبير واحد على الأقل ورقم واحد على الأقل.",
    account_exists: "يوجد حساب بهذا البريد مسبقًا.",
    invalid_credentials: "البريد أو كلمة المرور غير صحيحة.",
    server_error: "حدث خطأ. يرجى المحاولة لاحقًا.",
  },
};

/*
 * Look up an auth API error message by key and locale.
 * Falls back to English if the Arabic translation is missing.
 */
export function authApiError(key: AuthApiErrorKey, locale: Locale): string {
  return authMessages[locale][key] ?? authMessages.en[key];
}
