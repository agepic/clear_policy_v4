/*
 * =============================================================================
 * TEXT EXTRACTION — lib/extract.ts
 * =============================================================================
 *
 * This file contains functions that extract READABLE TEXT from different
 * file formats. The AI needs plain text to work with — it can't understand
 * HTML tags, PDF binary data, or other formatting.
 *
 * THREE EXTRACTION FUNCTIONS:
 *
 * 1. extractTextFromHtml(html)
 *    INPUT:  Raw HTML string (like what you'd get from fetching a webpage)
 *    OUTPUT: Just the text content, with all HTML tags removed
 *    Example: "<h1>Privacy Policy</h1><p>We collect your data.</p>"
 *             → "Privacy Policy We collect your data."
 *
 * 2. extractTextFromPdf(buffer)
 *    INPUT:  A Buffer containing raw PDF binary data
 *    OUTPUT: The text content extracted from the PDF
 *    Uses the "pdf-parse" library to read PDF files
 *
 * 3. extractTextFromPlainFile(buffer)
 *    INPUT:  A Buffer containing a plain text file
 *    OUTPUT: The text as a string
 *    This is the simplest one — just converts bytes to text
 *
 * WHAT IS A BUFFER?
 * A Buffer is Node.js's way of handling raw binary data (the 1s and 0s
 * that make up a file). When you upload a file or download one from the
 * internet, it arrives as a Buffer. We then convert it to a readable string.
 * =============================================================================
 */

import path from "node:path";
// ^ Node.js built-in for working with file paths

import { pathToFileURL } from "node:url";
// ^ Converts a file path to a file:// URL (needed by the PDF library)

/*
 * =============================================================================
 * extractTextFromHtml() — EXTRACT TEXT FROM AN HTML WEBPAGE
 * =============================================================================
 *
 * Takes raw HTML (the code behind a webpage) and strips away all the tags,
 * scripts, and styles to leave just the human-readable text.
 *
 * STEPS:
 * 1. Remove <script>...</script> tags (JavaScript code — not readable content)
 * 2. Remove <style>...</style> tags (CSS styling — not readable content)
 * 3. Add line breaks after block elements (paragraphs, divs, list items, headings)
 *    so the text doesn't all run together
 * 4. Remove all remaining HTML tags
 * 5. Clean up extra whitespace
 *
 * EXAMPLE:
 *   Input:  "<html><script>alert('hi')</script><h1>Terms</h1><p>We collect <b>data</b>.</p></html>"
 *   Output: "Terms We collect data."
 * =============================================================================
 */
export async function extractTextFromHtml(html: string): Promise<string> {
  // Step 1 & 2: Remove all <script> and <style> blocks (including their content)
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "");

  // Step 3-5: Strip HTML tags and clean up whitespace
  const text = withoutScripts
    .replace(/<\/(p|div|li|br|h[1-6])>/gi, "$1\n") // Add newlines after block elements
    .replace(/<[^>]+>/g, " ") // Remove all remaining HTML tags, replace with space
    .replace(/\s+/g, " ") // Collapse multiple spaces/newlines into a single space
    .trim(); // Remove leading/trailing whitespace

  return text;
}

/*
 * =============================================================================
 * extractTextFromPdf() — EXTRACT TEXT FROM A PDF FILE
 * =============================================================================
 *
 * PDFs are complex binary files — you can't just read them as text.
 * We use the "pdf-parse" library (which uses Mozilla's pdfjs-dist internally)
 * to extract the text content from each page.
 *
 * WHY "LAZY LOADING"?
 * The PDF library is loaded with "await import()" instead of a regular import
 * at the top of the file. This is called "lazy loading" — it means the library
 * is only loaded when we actually need it. This is important because:
 * - The library is heavy (large file size)
 * - Loading it at startup can cause crashes on serverless platforms like Vercel
 * - Not every request needs PDF parsing (only file uploads with .pdf files)
 *
 * WHAT IS pdfjs-dist?
 * It's Mozilla's PDF.js library — the same one that Firefox uses to display PDFs.
 * It needs a "worker" file to do its processing, which is why we set up the
 * worker path manually.
 * =============================================================================
 */
export async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  // Lazy-load the pdf-parse library (only when needed)
  let PDFParse: (typeof import("pdf-parse"))["PDFParse"];
  try {
    const mod = await import("pdf-parse");
    PDFParse = mod.PDFParse;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`PDF parsing is not available in this environment. ${msg}`);
  }

  // Tell pdf-parse where to find the PDF.js worker file
  // The worker runs the heavy PDF processing in a separate thread
  const workerAbsPath = path.join(
    process.cwd(),
    "node_modules",
    "pdfjs-dist",
    "legacy",
    "build",
    "pdf.worker.mjs"
  );
  PDFParse.setWorker(pathToFileURL(workerAbsPath).href);

  // Tell pdf-parse where to find standard font data
  // (some PDFs reference standard fonts that aren't embedded in the file)
  const standardFontsDir = path.join(
    process.cwd(),
    "node_modules",
    "pdfjs-dist",
    "standard_fonts"
  );
  const standardFontDataUrl = `${pathToFileURL(standardFontsDir).href}/`;

  // Create a PDF parser instance with our configuration
  const parser = new PDFParse({
    data: new Uint8Array(buffer), // The raw PDF data
    standardFontDataUrl, // Where to find font files
    useWorkerFetch: false, // Don't use web fetch for the worker (we're in Node.js)
    isEvalSupported: false, // Don't use eval() (security best practice)
    useSystemFonts: true, // Use the system's installed fonts as fallback
  });

  try {
    // Extract text from all pages of the PDF
    const result = await parser.getText();
    // Clean up extra whitespace before line breaks
    return result.text.replace(/\s+\n/g, "\n").trim();
  } finally {
    // Always clean up resources (close file handles, free memory)
    await parser.destroy();
  }
}

/*
 * =============================================================================
 * extractTextFromPlainFile() — READ A PLAIN TEXT FILE
 * =============================================================================
 *
 * The simplest extraction function. Plain text files (.txt) are already
 * human-readable text — we just need to convert the Buffer (binary data)
 * into a JavaScript string.
 *
 * The "encoding" parameter specifies how the bytes should be interpreted.
 * "utf8" is the most common encoding for text files (supports all languages).
 * =============================================================================
 */
export async function extractTextFromPlainFile(
  buffer: Buffer,
  encoding: BufferEncoding = "utf8"
): Promise<string> {
  return buffer.toString(encoding);
}
