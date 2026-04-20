/*
 * =============================================================================
 * APP SEARCH — lib/appSearch.ts
 * =============================================================================
 *
 * When a user types an app name like "Instagram" or "Netflix", we need to
 * FIND the actual URL of that app's Terms & Conditions page.
 *
 * This file handles that URL discovery process.
 *
 * TWO STRATEGIES:
 *
 * 1. KNOWN APPS (direct lookup)
 *    We have a hard-coded list of popular apps and their exact T&C URLs.
 *    If the user types "YouTube" → we know it's https://www.youtube.com/t/terms
 *    This is fast and reliable for popular services.
 *
 * 2. URL GUESSING (for unknown apps)
 *    If the app isn't in our known list, we try to guess the URL by:
 *    - Converting the app name to a domain (e.g. "Dropbox" → "dropbox.com")
 *    - Appending common paths where terms pages usually live
 *      (e.g. /terms, /terms-of-service, /privacy, /legal/terms, etc.)
 *    - Trying multiple domain extensions (.com, .io, .ai)
 *
 * EXPORTED FUNCTIONS:
 * - guessTermsUrl(appName) → returns the single most likely URL
 * - buildCandidatePolicyUrls(appName) → returns a list of ALL possible URLs to try
 * =============================================================================
 */

/*
 * Common URL paths where terms/privacy pages are typically found.
 * Most websites follow similar conventions, so these paths work for many sites.
 */
const COMMON_PATTERNS = [
  "/terms",
  "/terms-of-service",
  "/terms-of-use",
  "/legal/terms",
  "/legal/terms-of-service",
  "/tos",
  "/privacy",
  "/privacy-policy",
  "/legal/privacy-policy",
];

/*
 * KNOWN APPS: A dictionary mapping popular app names to their exact T&C URLs.
 * This is the most reliable approach — we've manually verified these URLs.
 *
 * The keys are lowercase app names, and the values are the direct URLs.
 * When the user types any variation of the name, we normalize it to lowercase
 * and look it up here.
 */
const KNOWN_APPS: Record<string, string> = {
  youtube: "https://www.youtube.com/t/terms",
  snapchat: "https://www.snap.com/terms",
  instagram: "https://help.instagram.com/581066165581870",
  facebook: "https://www.facebook.com/terms",
  whatsapp: "https://www.whatsapp.com/legal/terms-of-service",
  netflix: "https://help.netflix.com/legal/termsofuse",
  spotify: "https://www.spotify.com/legal/end-user-agreement",
  tiktok: "https://www.tiktok.com/legal/terms-of-service",
  twitter: "https://x.com/en/tos",
  "x (twitter)": "https://x.com/en/tos",
  absher:
    "https://www.absher.sa/wps/portal/individuals/static/footer/privacy-policy/!ut/p/z1/jZBLD4IwEIR_kel2KYVrKbRUJDwMqL0YTobEV4yx94tgTEwUmNtm58vsLLFkS-y5ebSH5t5ezs2xm3eW7yHDNKSFFAqKmIVuquAtshkMhrGYMkw0cARRlz6LjEs1Z8S-1n8kPvz_gFk8x5WksY8J1DyEIsLcdxVFMHzgp-53ZS6NnzpU55UHqDy2lDzRNXjz-JEDJ3n7o6KAoMTAAdAZ_jR8R_SGsR_0hpGS6-ZGrqeq0xZasxBPkio9oQ!!/dz/d5/L0lHSkovd0RNQUZrQUVnQSEhLzROVkUvZW4!/",
  openai: "https://openai.com/en-GB/policies/row-terms-of-use/",
};

/*
 * =============================================================================
 * guessTermsUrl() — GUESS A SINGLE BEST URL
 * =============================================================================
 * Given an app name, return the most likely URL for its terms page.
 *
 * LOGIC:
 * 1. If the app is in our KNOWN_APPS list → return the exact URL
 * 2. Otherwise, build a domain from the name and add "/terms"
 *    Example: "Dropbox" → "https://dropbox.com/terms"
 *
 * Returns null if we can't figure out a URL at all.
 * =============================================================================
 */
export function guessTermsUrl(appName: string): string | null {
  const normalized = normalizeAppName(appName);

  if (!normalized) return null;

  // Check if we have a known URL for this app
  if (normalized in KNOWN_APPS) {
    return KNOWN_APPS[normalized];
  }

  // Try to build a URL from the app name
  const slug = buildSlug(normalized);

  if (!slug) return null;

  // Build a domain and use the first (most common) pattern: /terms
  const domain = `https://${slug}.com`;
  return domain + COMMON_PATTERNS[0];
}

/*
 * =============================================================================
 * buildCandidatePolicyUrls() — GENERATE ALL POSSIBLE URLS TO TRY
 * =============================================================================
 * Given an app name, generate a comprehensive list of URLs where the terms
 * page MIGHT be located.
 *
 * This is used by the "app" mode in the summarize API. We try each URL
 * one by one until we find one that works and has enough text.
 *
 * EXAMPLE for "Dropbox":
 *   [
 *     "https://dropbox.com/terms",
 *     "https://dropbox.com/terms-of-service",
 *     "https://dropbox.com/privacy",
 *     ...
 *     "https://www.dropbox.com/terms",
 *     ...
 *     "https://dropbox.io/terms",
 *     ...
 *   ]
 *
 * Returns an empty array if we can't determine any URLs.
 * =============================================================================
 */
export function buildCandidatePolicyUrls(appName: string): string[] {
  const normalized = normalizeAppName(appName);
  if (!normalized) return [];

  const candidates: string[] = [];

  // If we have a known URL, add it first (highest priority)
  const known = KNOWN_APPS[normalized];
  if (known) candidates.push(known);

  // Build a URL-friendly slug from the app name
  const slug = buildSlug(normalized);
  if (!slug) return dedupeUrls(candidates);

  // Try multiple domain variations (with and without "www", different TLDs)
  const baseDomains = [
    `https://${slug}.com`,
    `https://www.${slug}.com`,
    `https://${slug}.io`,
    `https://www.${slug}.io`,
    `https://${slug}.ai`,
    `https://www.${slug}.ai`,
  ];

  // For each domain, try each common path pattern
  for (const domain of baseDomains) {
    for (const pattern of COMMON_PATTERNS) {
      candidates.push(domain + pattern);
    }
  }

  // Remove any duplicate URLs and return
  return dedupeUrls(candidates);
}

/*
 * HELPER: Normalize an app name for consistent lookup.
 * Trims whitespace and converts to lowercase.
 * "  Instagram  " → "instagram"
 */
function normalizeAppName(appName: string): string {
  return appName.trim().toLowerCase();
}

/*
 * HELPER: Convert an app name into a URL-friendly "slug".
 * This is used to construct domain names from app names.
 *
 * Steps:
 * 1. Remove anything in parentheses: "X (Twitter)" → "X "
 * 2. Remove all non-alphanumeric characters: "X " → "x"
 * 3. Remove common company suffixes: "dropboxinc" → "dropbox"
 *
 * Examples:
 *   "Instagram" → "instagram"
 *   "X (Twitter)" → "x"
 *   "Netflix Inc" → "netflix"
 */
function buildSlug(normalizedName: string): string {
  return normalizedName
    .replace(/\([^)]*\)/g, " ") // Remove parenthesized text
    .replace(/[^a-z0-9]+/g, "") // Keep only lowercase letters and numbers
    .replace(/(app|inc|ltd|llc|corp|company)$/g, "") // Remove corporate suffixes
    .trim();
}

/*
 * HELPER: Remove duplicate URLs from an array.
 * Uses a Set (which automatically ignores duplicates) to deduplicate.
 */
function dedupeUrls(urls: string[]): string[] {
  return [...new Set(urls)];
}
