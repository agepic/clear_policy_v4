/*
 * =============================================================================
 * ROOT LAYOUT — app/layout.tsx
 * =============================================================================
 *
 * In Next.js, the "layout" file wraps EVERY page in your app.
 * Think of it as the "outer shell" — it sets up things that are the same
 * on every page, like:
 *   - The <html> and <body> tags
 *   - Fonts
 *   - Global CSS
 *   - Shared providers (like the language system)
 *
 * Every page you create (page.tsx) gets inserted where {children} is.
 *
 * WHAT THIS FILE DOES:
 * 1. Loads two Google fonts (Geist Sans and Geist Mono)
 * 2. Injects a tiny script that runs BEFORE the page renders to set the
 *    correct language direction (left-to-right for English, right-to-left for Arabic).
 *    This prevents a "flash" where the page briefly shows in the wrong direction.
 * 3. Sets the page title and description (for browser tabs and search engines)
 * 4. Wraps all pages in the <Providers> component (which provides language context)
 * =============================================================================
 */

import type { Metadata } from "next";
// ^ Metadata is a Next.js type for setting <title>, <meta description>, etc.

import { Geist, Geist_Mono } from "next/font/google";
// ^ Next.js has a built-in way to load Google Fonts efficiently.
//   Geist      → the main sans-serif font (for regular text)
//   Geist_Mono → a monospace font (for code-like text, like numbers)

import "./globals.css";
// ^ Import the global CSS file that applies styles to the whole app

import { Providers } from "./providers";
// ^ The Providers component wraps the app and gives every page access
//   to the language/locale system (English or Arabic)

import { LOCALE_STORAGE_KEY } from "@/lib/i18n/constants";
// ^ The key name used in localStorage to store the user's language preference

// --- FONT SETUP ---
// These create CSS variables (like --font-geist-sans) that we can use anywhere in CSS.
// "subsets: ['latin']" means we only load Latin characters (A-Z, etc.) to keep it fast.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/*
 * LOCALE BOOTSTRAP SCRIPT
 * This is a tiny JavaScript snippet that runs IMMEDIATELY when the HTML loads,
 * BEFORE React even starts. It checks localStorage for the user's language.
 * If it's Arabic ("ar"), it sets the HTML tag to dir="rtl" (right-to-left) and lang="ar".
 * This prevents a visual "flash" where the page shows left-to-right for a split second
 * before React kicks in and fixes it.
 */
const localeBootstrapScript = `(function(){try{var k=${JSON.stringify(LOCALE_STORAGE_KEY)};var v=localStorage.getItem(k);if(v==="ar"){document.documentElement.lang="ar";document.documentElement.dir="rtl"}}catch(e){}})();`;

// --- PAGE METADATA ---
// This sets the browser tab title and the meta description (used by Google, social media, etc.)
export const metadata: Metadata = {
  title: "Clear Policy",
  description:
    "Summarize any Terms & Conditions or privacy policy into clear, human language.",
};

/*
 * ROOT LAYOUT COMPONENT
 * This is the top-level wrapper for the ENTIRE app.
 * - children → whatever page the user is currently on (Home, Login, etc.)
 * - suppressHydrationWarning → tells React "don't complain if the server-rendered HTML
 *   doesn't match the client" — needed because our bootstrap script might change the
 *   lang/dir attributes before React hydrates.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Run the locale bootstrap script before anything else renders */}
        <script dangerouslySetInnerHTML={{ __html: localeBootstrapScript }} />
      </head>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {/* Providers wraps everything and makes the language system available to all pages */}
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
