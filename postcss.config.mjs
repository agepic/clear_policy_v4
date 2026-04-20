/*
 * =============================================================================
 * POSTCSS CONFIGURATION — postcss.config.mjs
 * =============================================================================
 *
 * PostCSS is a tool that PROCESSES your CSS files before they reach the browser.
 * Think of it like a translator that takes your CSS code and transforms it.
 *
 * WHY DO WE NEED IT?
 * We use Tailwind CSS in this project (all those classes like "flex",
 * "text-sm", "bg-white", etc.). Tailwind needs PostCSS to:
 * 1. Scan your code for Tailwind classes you're using
 * 2. Generate ONLY the CSS for those classes (not the entire Tailwind library)
 * 3. Output a small, optimized CSS file
 *
 * The "@tailwindcss/postcss" plugin is what connects Tailwind CSS to PostCSS.
 * Without this config, Tailwind classes wouldn't work.
 * =============================================================================
 */

const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
