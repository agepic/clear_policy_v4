/*
 * =============================================================================
 * ESLINT CONFIGURATION — eslint.config.mjs
 * =============================================================================
 *
 * ESLint is a "linter" — a tool that automatically checks your code for
 * common mistakes, bugs, and bad practices WITHOUT running it.
 *
 * Think of it like a spell-checker, but for code. It can catch things like:
 * - Using a variable before it's defined
 * - Forgetting to handle a Promise
 * - Using deprecated (outdated) functions
 * - Accessibility issues in your HTML/JSX
 *
 * WHAT'S CONFIGURED HERE:
 * - nextVitals → rules that help with Next.js performance (Core Web Vitals)
 * - nextTs     → rules for TypeScript in Next.js projects
 * - globalIgnores → folders/files that ESLint should NOT check:
 *   - .next/       → the build output folder (auto-generated, don't lint it)
 *   - out/         → static export folder
 *   - build/       → another possible build folder
 *   - next-env.d.ts → auto-generated TypeScript definitions
 *
 * You can run the linter with: npm run lint
 * =============================================================================
 */

import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals, // Next.js performance best-practice rules
  ...nextTs, // TypeScript-specific rules for Next.js
  globalIgnores([
    ".next/**", // Build output — auto-generated, no need to lint
    "out/**", // Static export output
    "build/**", // Alternative build output
    "next-env.d.ts", // Auto-generated TypeScript declarations
  ]),
]);

export default eslintConfig;
