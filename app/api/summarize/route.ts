/*
 * =============================================================================
 * SUMMARIZE API — app/api/summarize/route.ts
 * =============================================================================
 *
 * This is the CORE API endpoint of the entire app. When the user clicks
 * "Summarize policy" on the home page, the request comes here.
 *
 * THIS API HANDLES THREE MODES:
 *
 * 1. "link" mode → User pasted a URL
 *    - We fetch the webpage at that URL
 *    - Extract the text from the HTML (or PDF if it's a PDF)
 *    - Send the text to an AI model (Groq) to generate a summary
 *
 * 2. "app" mode → User typed an app name (like "Instagram")
 *    - We generate a list of likely URLs where the terms might be
 *      (e.g. https://instagram.com/terms, https://instagram.com/privacy, etc.)
 *    - Try each URL until we find one with enough text
 *    - Send the text to the AI for summarization
 *
 * 3. "file" mode → User uploaded a PDF or .txt file
 *    - We extract text from the uploaded file
 *    - Send the text to the AI for summarization
 *
 * THE FLOW FOR EVERY MODE:
 *    User Input → Extract Text → Validate Length → AI Summary → JSON Response
 *
 * THE RESPONSE FORMAT:
 * {
 *   summaryBullets: ["...", "..."],
 *   keyClauses: [{ label: "Data collection", text: "..." }, ...],
 *   warnings: ["...", "..."],
 *   analyzedChars: 15432
 * }
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
// ^ NextRequest  → the incoming HTTP request object
//   NextResponse → helper to create HTTP responses

import { z } from "zod";
// ^ Zod → validation library to check that the incoming data has the right shape

import { summarizePolicyText, SummarizationProviderError } from "@/lib/llm";
// ^ summarizePolicyText → sends text to the AI and gets back a structured summary
//   SummarizationProviderError → a custom error class for AI-related failures

import {
  extractTextFromHtml,
  extractTextFromPdf,
  extractTextFromPlainFile,
} from "@/lib/extract";
// ^ Functions to extract readable text from different file formats

import { buildCandidatePolicyUrls, guessTermsUrl } from "@/lib/appSearch";
// ^ Functions to generate likely policy URLs from an app name

import {
  DEFAULT_LOCALE,
  parseLocale,
  type Locale,
} from "@/lib/i18n/constants";
import { summarizeApiError } from "@/lib/i18n/api-errors";
// ^ For returning error messages in the user's language

// --- CONFIGURATION ---

// Tell Next.js this API needs Node.js features (not Edge runtime)
export const runtime = "nodejs";

// Maximum time this API can run before timing out (60 seconds)
// AI calls + web scraping can take a while
export const maxDuration = 60;

// Minimum text length required for a meaningful summary.
// If we get less than 200 characters, the page probably doesn't have real policy text.
const MIN_TEXT_LENGTH = 200;

// How long to wait when fetching external URLs before giving up (15 seconds)
const FETCH_TIMEOUT_MS = 15000;

// Fake browser headers so websites don't block us.
// Many websites block requests that don't look like they come from a real browser.
// These headers make our request look like it's coming from Chrome on a Mac.
const BROWSERISH_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,application/pdf;q=0.7,*/*;q=0.5",
  "accept-language": "en-US,en;q=0.9",
};

// --- VALIDATION SCHEMAS ---
// Defines what the request body must look like for JSON requests (app and link modes)

const localeField = z.enum(["en", "ar"]).optional();

// z.discriminatedUnion means: "look at the 'mode' field to decide which schema to use"
// If mode is "link" → must have a url field
// If mode is "app" → must have an appName field
const JsonBodySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("link"),
    url: z.string().url(), // Must be a valid URL
    locale: localeField,
  }),
  z.object({
    mode: z.literal("app"),
    appName: z.string().min(1), // Can't be empty
    locale: localeField,
  }),
]);

// Helper to extract the locale from a JSON request body
function localeFromJsonBody(value: unknown): Locale {
  if (value && typeof value === "object" && "locale" in value) {
    return parseLocale(String((value as { locale?: unknown }).locale));
  }
  return DEFAULT_LOCALE;
}

/*
 * =============================================================================
 * MAIN API HANDLER — runs when a POST request hits /api/summarize
 * =============================================================================
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  let requestLocale: Locale = DEFAULT_LOCALE;

  try {
    // Check the Content-Type header to determine how the data was sent
    const contentType = req.headers.get("content-type") || "";

    // --- FILE UPLOAD MODE ---
    // When a file is uploaded, the browser sends it as "multipart/form-data"
    if (contentType.includes("multipart/form-data")) {
      return await handleFileUpload(req);
    }

    // --- JSON MODES (app and link) ---
    const json = await req.json().catch(() => null);
    requestLocale = localeFromJsonBody(json);
    const parsed = JsonBodySchema.safeParse(json);

    // If the JSON doesn't match our schema, return an error
    if (!parsed.success) {
      return NextResponse.json(
        { error: summarizeApiError("invalid_body", requestLocale) },
        { status: 400 }
      );
    }

    requestLocale = parseLocale(parsed.data.locale);

    // Make sure the AI API key is configured
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { error: summarizeApiError("not_configured", requestLocale) },
        { status: 500 }
      );
    }

    // Route to the correct handler based on mode
    if (parsed.data.mode === "link") {
      return await handleLink(parsed.data.url, requestLocale);
    }

    if (parsed.data.mode === "app") {
      return await handleApp(parsed.data.appName, requestLocale);
    }

    // This should never happen (Zod already validated the mode), but just in case
    return NextResponse.json(
      { error: summarizeApiError("unsupported_mode", requestLocale) },
      { status: 400 }
    );
  } catch (error) {
    // --- GLOBAL ERROR HANDLER ---
    console.error("Error in /api/summarize:", error);

    // Check if this is a known AI provider error (rate limit, auth failure, etc.)
    const maybeProviderError =
      error instanceof SummarizationProviderError
        ? error
        : typeof error === "object" &&
            error !== null &&
            "statusCode" in error &&
            typeof (error as { statusCode?: unknown }).statusCode === "number" &&
            "message" in error &&
            typeof (error as { message?: unknown }).message === "string"
          ? (error as { message: string; statusCode: number })
          : null;

    if (maybeProviderError) {
      return NextResponse.json(
        { error: maybeProviderError.message },
        { status: maybeProviderError.statusCode }
      );
    }

    // Unknown error — return a generic message
    const safeMessage =
      error instanceof Error ? error.message : String(error ?? "Unknown error");
    return NextResponse.json(
      {
        error: summarizeApiError("unexpected", requestLocale),
        detail: safeMessage,
      },
      { status: 500 }
    );
  }
}

/*
 * =============================================================================
 * HANDLE LINK MODE
 * =============================================================================
 * User pasted a URL directly. We fetch the page, extract text, and summarize.
 * =============================================================================
 */
async function handleLink(url: string, locale: Locale): Promise<NextResponse> {
  // Try to fetch the URL and extract text from it
  const fetched = await fetchAndExtract(url);
  if (!fetched) {
    return NextResponse.json(
      { error: summarizeApiError("link_fetch_failed", locale) },
      { status: 400 }
    );
  }

  // Make sure we got enough text to summarize
  if (!hasEnoughText(fetched.text)) {
    return NextResponse.json(
      { error: summarizeApiError("link_not_enough_text", locale) },
      { status: 400 }
    );
  }

  // Send the text to the AI for summarization
  const summary = await summarizePolicyText(fetched.text, {
    sourceDescription: `URL: ${url}`,
    outputLocale: locale,
  });

  // Return the summary + how many characters we analyzed
  return NextResponse.json({ ...summary, analyzedChars: fetched.text.length });
}

/*
 * =============================================================================
 * HANDLE APP MODE
 * =============================================================================
 * User typed an app name (like "Instagram"). We:
 * 1. Generate a list of likely URLs where the terms page might be
 * 2. Try each URL one by one
 * 3. Use the first one that has enough text
 * 4. Summarize that text with AI
 * =============================================================================
 */
async function handleApp(
  appName: string,
  locale: Locale
): Promise<NextResponse> {
  // Generate candidate URLs (e.g. https://instagram.com/terms, /privacy, etc.)
  const candidateUrls = buildCandidatePolicyUrls(appName);

  // Also try a "guessed" URL based on the app name
  const fallback = guessTermsUrl(appName);
  if (fallback && !candidateUrls.includes(fallback)) {
    candidateUrls.unshift(fallback); // Add it to the front of the list (highest priority)
  }

  // If we couldn't generate any URLs at all, tell the user
  if (candidateUrls.length === 0) {
    return NextResponse.json(
      { error: summarizeApiError("app_no_urls", locale) },
      { status: 400 }
    );
  }

  // Try each URL (up to 18) and find the best one
  let bestCandidate: { url: string; text: string } | null = null;
  for (const candidateUrl of candidateUrls.slice(0, 18)) {
    const fetched = await fetchAndExtract(candidateUrl);
    if (!fetched) continue; // This URL failed → try the next one

    // Keep track of the best result so far (the one with the most text)
    if (!bestCandidate || fetched.text.length > bestCandidate.text.length) {
      bestCandidate = { url: candidateUrl, text: fetched.text };
    }

    // If this URL has enough text, use it immediately (no need to try more)
    if (hasEnoughText(fetched.text)) {
      bestCandidate = { url: candidateUrl, text: fetched.text };
      break;
    }
  }

  // If none of the URLs worked at all
  if (!bestCandidate) {
    return NextResponse.json(
      { error: summarizeApiError("app_fetch_failed", locale) },
      { status: 400 }
    );
  }

  // If we found something but it's too short
  if (!hasEnoughText(bestCandidate.text)) {
    return NextResponse.json(
      { error: summarizeApiError("app_not_enough_text", locale) },
      { status: 400 }
    );
  }

  // Summarize the policy text with AI
  const summary = await summarizePolicyText(bestCandidate.text, {
    appName,
    sourceDescription: `Discovered policy page: ${bestCandidate.url}`,
    outputLocale: locale,
  });

  return NextResponse.json({ ...summary, analyzedChars: bestCandidate.text.length });
}

/*
 * =============================================================================
 * HANDLE FILE UPLOAD MODE
 * =============================================================================
 * User uploaded a PDF or .txt file. We:
 * 1. Read the file from the form data
 * 2. Extract text from it (PDF parsing or plain text decoding)
 * 3. Summarize the text with AI
 * =============================================================================
 */
async function handleFileUpload(req: NextRequest): Promise<NextResponse> {
  // Parse the form data (this is how browsers send file uploads)
  const formData = await req.formData();
  const mode = formData.get("mode"); // Should be "file"
  const file = formData.get("file"); // The actual uploaded file
  const localeRaw = formData.get("locale");
  const locale = parseLocale(
    typeof localeRaw === "string" ? localeRaw : null
  );

  // Validate that we actually got a file
  if (mode !== "file" || !(file instanceof File)) {
    return NextResponse.json(
      { error: summarizeApiError("invalid_file_payload", locale) },
      { status: 400 }
    );
  }

  // Make sure the AI API key is configured
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json(
      { error: summarizeApiError("not_configured", locale) },
      { status: 500 }
    );
  }

  const fileName = file.name.toLowerCase();

  // Convert the file to a Buffer (a raw chunk of binary data that Node.js can work with)
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Extract text based on the file type
  let text: string;
  try {
    if (fileName.endsWith(".pdf")) {
      text = await extractTextFromPdf(buffer); // Use PDF parser
    } else if (fileName.endsWith(".txt")) {
      text = await extractTextFromPlainFile(buffer); // Just read as text
    } else {
      // We only support PDF and TXT
      return NextResponse.json(
        { error: summarizeApiError("unsupported_file_type", locale) },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("Failed to read uploaded file:", error);
    return NextResponse.json(
      { error: summarizeApiError("file_read_failed", locale) },
      { status: 400 }
    );
  }

  // Make sure the file had enough text
  if (!hasEnoughText(text)) {
    return NextResponse.json(
      { error: summarizeApiError("file_not_enough_text", locale) },
      { status: 400 }
    );
  }

  // Summarize with AI
  const summary = await summarizePolicyText(text, {
    sourceDescription: `Uploaded file: ${file.name}`,
    outputLocale: locale,
  });

  return NextResponse.json({ ...summary, analyzedChars: text.length });
}

/*
 * =============================================================================
 * HELPER: FETCH A URL AND EXTRACT TEXT FROM IT
 * =============================================================================
 * Given a URL, this function:
 * 1. Fetches the page (with browser-like headers to avoid being blocked)
 * 2. Determines the content type (HTML, PDF, or plain text)
 * 3. Extracts readable text from it
 *
 * If the direct URL fails, it tries a "reader" fallback URL (r.jina.ai)
 * which is a service that can extract clean text from complex web pages.
 *
 * Returns { text: "..." } on success, or null if both attempts fail.
 * =============================================================================
 */
async function fetchAndExtract(url: string): Promise<{ text: string } | null> {
  // Try the original URL first, then a reader-mode fallback
  const attempts = [url, toReaderFallbackUrl(url)];

  for (const attemptUrl of attempts) {
    if (!attemptUrl) continue; // Skip null fallback URLs
    try {
      const res = await fetch(attemptUrl, {
        headers: attemptUrl === url ? BROWSERISH_HEADERS : undefined,
        redirect: "follow", // Follow HTTP redirects automatically
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), // Give up after 15 seconds
      });
      if (!res.ok) continue; // HTTP error (404, 500, etc.) → try next attempt

      // Determine what type of content we got back
      const contentType = (res.headers.get("content-type") || "").toLowerCase();

      // --- PDF ---
      const looksLikePdf =
        contentType.includes("application/pdf") ||
        attemptUrl.toLowerCase().includes(".pdf");
      if (looksLikePdf) {
        const pdfBuffer = Buffer.from(await res.arrayBuffer());
        return { text: await extractTextFromPdf(pdfBuffer) };
      }

      // --- PLAIN TEXT (or Jina AI reader output) ---
      if (
        contentType.includes("text/plain") ||
        attemptUrl.startsWith("https://r.jina.ai/")
      ) {
        const plainBuffer = Buffer.from(await res.arrayBuffer());
        return { text: await extractTextFromPlainFile(plainBuffer) };
      }

      // --- HTML (most common case) ---
      const html = await res.text();
      return { text: await extractTextFromHtml(html) };
    } catch {
      continue; // Network error, timeout, etc. → try next attempt
    }
  }

  return null; // All attempts failed
}

/*
 * Check if we have enough text to generate a meaningful summary.
 * A policy page with less than 200 characters probably isn't the right page.
 */
function hasEnoughText(text: string | null | undefined): boolean {
  return Boolean(text && text.trim().length >= MIN_TEXT_LENGTH);
}

/*
 * Generate a "reader mode" fallback URL using Jina AI's reader service.
 * This service fetches a webpage and returns clean, readable text —
 * useful when the original page is JavaScript-heavy or blocks direct scraping.
 *
 * Example: "https://example.com/terms" → "https://r.jina.ai/https://example.com/terms"
 */
function toReaderFallbackUrl(url: string): string | null {
  if (!/^https?:\/\//i.test(url)) return null; // Only works with http/https URLs
  return `https://r.jina.ai/${url}`;
}
