/*
 * =============================================================================
 * LLM (Large Language Model) INTEGRATION — lib/llm.ts
 * =============================================================================
 *
 * This file is the BRAIN of the app — it handles all communication with the
 * AI that actually summarizes the policies.
 *
 * WHAT IS AN LLM?
 * An LLM (Large Language Model) is an AI system that can understand and generate
 * human language. Think of it like a very smart text-processing assistant.
 * We send it a long, confusing legal document, and it sends back a clear summary.
 *
 * WHICH AI SERVICE DO WE USE?
 * We use Groq (groq.com) — a fast AI inference service that runs open-source
 * models like Meta's LLaMA. It's accessed via an API key stored in the
 * GROQ_API_KEY environment variable.
 *
 * HOW THE SUMMARIZATION WORKS:
 * 1. We build a "prompt" — a detailed instruction telling the AI what to do
 * 2. We send the prompt to Groq's API (which is compatible with OpenAI's API format)
 * 3. The AI returns a JSON object with bullets, key clauses, and warnings
 * 4. We parse and validate the JSON to make sure it has the right shape
 *
 * ARABIC OUTPUT:
 * If the user wants the summary in Arabic, we instruct the AI to generate
 * the summary directly in Modern Standard Arabic in a single API call.
 * This is more reliable than a two-step English→Arabic translation approach.
 *
 * MODEL FALLBACK:
 * If the configured model fails (404 or 400 error), we try a fallback model.
 * This makes the app more resilient to model availability issues.
 * =============================================================================
 */

// --- CONFIGURATION ---
// Read the API key and model name from environment variables
const apiKey = process.env.GROQ_API_KEY;
const configuredModel =
  process.env.GROQ_MODEL?.trim() || "llama-3.1-8b-instant";
// ^ Use the model from the environment, or default to "llama-3.1-8b-instant"

if (!apiKey) {
  // Don't crash the app — just warn. The API route will return a friendly error.
  console.warn("GROQ_API_KEY is not set. Summarization will not work.");
}

/*
 * TYPE: NormalizedSummary
 * This is the shape of the final summary data that the API returns to the frontend.
 *
 * summaryBullets → an array of plain-language bullet points (e.g. "They collect your location data")
 * keyClauses     → important sections, each with a label and explanation
 * warnings       → red flags the user should be aware of
 */
export type NormalizedSummary = {
  summaryBullets: string[];
  keyClauses: { label: string; text: string }[];
  warnings: string[];
};

/*
 * CUSTOM ERROR CLASS for AI-related failures.
 * This extends the built-in Error class and adds a statusCode.
 * The statusCode tells the API route what HTTP status to return to the client.
 *
 * Examples:
 * - 429 → rate limit exceeded (too many requests)
 * - 401 → authentication failed (bad API key)
 * - 502 → AI service returned garbage or is down
 */
export class SummarizationProviderError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "SummarizationProviderError";
    this.statusCode = statusCode;
  }
}

/*
 * =============================================================================
 * summarizePolicyText() — THE MAIN FUNCTION
 * =============================================================================
 * This is the function that the summarize API route calls.
 *
 * INPUTS:
 * - text    → the raw policy text to summarize
 * - options → optional settings:
 *   - appName          → the app's name (for context in the prompt)
 *   - sourceDescription → where the text came from (for context)
 *   - outputLocale     → "en" or "ar" (which language should the summary be in?)
 *
 * OUTPUTS:
 * - A NormalizedSummary object with bullets, clauses, and warnings
 *
 * PROCESS:
 * 1. Build the prompt (instructions + policy text)
 * 2. Call Groq to generate the English summary
 * 3. If Arabic is requested, translate the summary to Arabic via a second AI call
 * 4. Return the result
 * =============================================================================
 */
export async function summarizePolicyText(
  text: string,
  options?: {
    appName?: string;
    sourceDescription?: string;
    outputLocale?: "en" | "ar";
  }
): Promise<NormalizedSummary> {
  const prompt = buildSummarizePrompt(text, {
    appName: options?.appName,
    sourceDescription: options?.sourceDescription,
    outputLocale: options?.outputLocale,
  });

  if (!apiKey) {
    throw new SummarizationProviderError(
      "Summarization is not configured. Please set GROQ_API_KEY.",
      500
    );
  }

  const systemMsg =
    options?.outputLocale === "ar"
      ? "You summarize legal policies for regular people and output strict JSON only. All user-facing text must be in Modern Standard Arabic."
      : "You summarize legal policies for regular people and output strict JSON only.";

  return await runSummarizeGroq(prompt, apiKey, systemMsg);
}

/*
 * =============================================================================
 * buildSummarizePrompt() — CREATE THE AI INSTRUCTIONS
 * =============================================================================
 * Builds the text prompt that tells the AI exactly what to do.
 *
 * The prompt includes:
 * - A role description ("You are a helpful assistant that summarizes policies...")
 * - Context about the source (app name, URL, etc.)
 * - Detailed instructions on the output format (JSON with specific fields)
 * - Guidelines on style (concise, specific, no generic statements)
 * - The actual policy text (trimmed to 24,000 characters max to avoid overwhelming the AI)
 * =============================================================================
 */
function buildSummarizePrompt(
  text: string,
  options?: { appName?: string; sourceDescription?: string; outputLocale?: "en" | "ar" }
): string {
  const trimmed = text.slice(0, 12000);

  const contextLines: string[] = [];
  if (options?.appName) {
    contextLines.push(`Service or app name: ${options.appName}`);
  }
  if (options?.sourceDescription) {
    contextLines.push(`Source: ${options.sourceDescription}`);
  }

  const isArabic = options?.outputLocale === "ar";

  const languageInstruction = isArabic
    ? `IMPORTANT: Write ALL user-facing text values in Modern Standard Arabic (العربية الفصحى).
This includes every string in "summaryBullets", every "label" and "text" in "keyClauses", and every string in "warnings".
Keep JSON property names in English. Keep well-known product, company, and service names in their original Latin form.`
    : "";

  return `
You are a helpful assistant that summarizes Terms & Conditions and privacy policies
for regular people. You write in clear, neutral, non-legal language.

${contextLines.length ? contextLines.join("\n") + "\n\n" : ""}
TASK:
- Read the policy text below.
- Produce a JSON object with:
  - "summaryBullets": 5-10 short bullet points in plain language.
  - "keyClauses": list of important clauses. Each item has:
      - "label" (e.g. "Data collection", "Subscription & billing", "Cancellation", "Dispute resolution", "Jurisdiction", "Tracking & cookies", "Data sharing with third parties").
      - "text" (2-4 sentences explaining what the clause means in practice).
  - "warnings": a list of potential red flags or things users should pay attention to.
    Only include real concerns, not generic statements.

${languageInstruction}

Guidelines:
- Be concise but specific.
- Prefer concrete examples over vague wording.
- If some sections are missing (for example billing is not mentioned), you can omit them.
- If the text looks incomplete or truncated, explain that briefly in one of the bullets.

Return ONLY the JSON object, with no additional text.

POLICY TEXT START
----------------
${trimmed}
----------------
POLICY TEXT END
`.trim();
}

/*
 * =============================================================================
 * normalizeSummaryPayload() — CLEAN AND VALIDATE THE AI RESPONSE
 * =============================================================================
 * The AI might return slightly malformed JSON — maybe some fields are missing
 * or have the wrong type. This function ensures the data has the exact shape
 * we need, filtering out any invalid items.
 *
 * For example, if the AI returns a bullet point that's a number instead of a
 * string, we filter it out rather than crashing.
 * =============================================================================
 */
function normalizeSummaryPayload(parsed: Partial<NormalizedSummary>): NormalizedSummary {
  // Filter keyClauses: each must be an object with "label" and "text" strings
  const keyClauses = Array.isArray(parsed.keyClauses)
    ? parsed.keyClauses
        .filter(
          (item): item is { label: string; text: string } =>
            Boolean(
              item &&
                typeof item === "object" &&
                typeof item.label === "string" &&
                typeof item.text === "string"
            )
        )
        .slice(0, 20) // Cap at 20 clauses max
    : [];

  return {
    // Filter summaryBullets: each must be a string
    summaryBullets: Array.isArray(parsed.summaryBullets)
      ? parsed.summaryBullets.filter((item): item is string => typeof item === "string")
      : [],
    keyClauses,
    // Filter warnings: each must be a string
    warnings: Array.isArray(parsed.warnings)
      ? parsed.warnings.filter((item): item is string => typeof item === "string")
      : [],
  };
}


/*
 * =============================================================================
 * runSummarizeGroq() — CALL THE AI TO SUMMARIZE
 * =============================================================================
 * Sends the prompt to Groq's API and parses the response.
 *
 * MODEL FALLBACK:
 * If the first model fails with a 404 or 400 (model not found/not available),
 * we automatically try the fallback model ("llama-3.1-8b-instant").
 *
 * PROCESS:
 * 1. Try the configured model
 * 2. If it fails with a recoverable error, try the fallback
 * 3. Parse the JSON response from the AI
 * 4. Normalize and validate the data
 * =============================================================================
 */
async function runSummarizeGroq(
  prompt: string,
  key: string,
  systemMsg?: string
): Promise<NormalizedSummary> {
  const modelsToTry = dedupeModels([configuredModel, "llama-3.1-8b-instant"]);
  let payload: GroqChatCompletionResponse | null = null;
  let lastError: GroqFailure | null = null;

  for (const model of modelsToTry) {
    const result = await callGroq(prompt, model, key, {
      system:
        systemMsg ??
        "You summarize legal policies for regular people and output strict JSON only.",
    });
    if (result.ok) {
      payload = result.payload;
      break;
    }
    lastError = result.failure;
    if (!result.retryWithNextModel) break;
  }

  // If all models failed, throw an error
  if (!payload) {
    throw buildProviderError(lastError);
  }

  // Extract the JSON text from the AI's response
  const json = extractJsonText(payload);

  // Parse the JSON string into a JavaScript object
  let parsed: Partial<NormalizedSummary>;
  try {
    parsed = JSON.parse(json) as Partial<NormalizedSummary>;
  } catch {
    throw new SummarizationProviderError(
      "Summary could not be parsed. Please try again with a shorter or simpler policy.",
      502
    );
  }

  // Clean and validate the parsed data
  return normalizeSummaryPayload(parsed);
}


// --- TYPE DEFINITIONS FOR GROQ API RESPONSES ---
// These describe the shape of data that Groq's API sends back

type GroqMessage = { content?: string | null };
// ^ A message from the AI. The content is the text it generated.

type GroqChoice = { message?: GroqMessage };
// ^ The AI might generate multiple "choices" (alternative responses).
//   We usually just use the first one.

type GroqChatCompletionResponse = { choices?: GroqChoice[] };
// ^ The full response from Groq's chat completion API

type GroqFailure = { statusCode: number; model: string; details: string };
// ^ Information about a failed Groq API call

// The result of a callGroq() call — either success with a payload, or failure with details
type GroqCallResult =
  | { ok: true; payload: GroqChatCompletionResponse }
  | { ok: false; failure: GroqFailure; retryWithNextModel: boolean };

/*
 * =============================================================================
 * callGroq() — MAKE A SINGLE API CALL TO GROQ
 * =============================================================================
 * This is the low-level function that actually sends an HTTP request to Groq's API.
 *
 * Groq's API follows the same format as OpenAI's Chat Completion API:
 * - You send "messages" (system message + user message)
 * - You specify a model, temperature, and response format
 * - It returns "choices" with the AI's generated text
 *
 * PARAMETERS:
 * - prompt  → the user's message (the policy text + instructions)
 * - model   → which AI model to use (e.g. "llama-3.1-8b-instant")
 * - key     → the API key for authentication
 * - opts    → optional: system message, temperature
 *
 * TEMPERATURE:
 * Controls how "creative" the AI is. 0.0 = very predictable, 1.0 = very creative.
 * We use 0.2 for summarization (we want consistent, factual output).
 * =============================================================================
 */
async function callGroq(
  prompt: string,
  model: string,
  key: string,
  opts?: { system?: string; temperature?: number }
): Promise<GroqCallResult> {
  const response = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`, // API key goes in the Authorization header
      },
      body: JSON.stringify({
        model,
        temperature: opts?.temperature ?? 0.2,
        response_format: { type: "json_object" }, // Ask the AI to respond in JSON
        messages: [
          {
            role: "system", // "system" messages set the AI's behavior/personality
            content:
              opts?.system ??
              "You summarize legal policies for regular people and output strict JSON only.",
          },
          { role: "user", content: prompt }, // "user" messages are the actual instructions
        ],
      }),
    }
  );

  // SUCCESS: The API returned a 2xx status code
  if (response.ok) {
    return {
      ok: true,
      payload: (await response.json()) as GroqChatCompletionResponse,
    };
  }

  // FAILURE: Something went wrong
  const details = await response.text().catch(() => "");
  // If it's a 404 (model not found) or 400 (bad request), we can try another model
  const isMissingModel = response.status === 404 || response.status === 400;
  return {
    ok: false,
    failure: {
      statusCode: response.status,
      model,
      details: details || "unknown error",
    },
    retryWithNextModel: isMissingModel, // Only retry with a different model for these errors
  };
}

/*
 * Remove duplicate model names from the list.
 * For example, if the configured model IS "llama-3.1-8b-instant", we don't want
 * to try it twice.
 */
function dedupeModels(models: string[]): string[] {
  return [...new Set(models.map((item) => item.trim()).filter(Boolean))];
}

/*
 * Build a user-friendly error message based on the type of Groq API failure.
 * Different status codes mean different things:
 * - 429 → you've made too many requests (rate limit)
 * - 401/403 → your API key is wrong or doesn't have permission
 * - 404 → the model doesn't exist for your API key
 */
function buildProviderError(failure: GroqFailure | null): SummarizationProviderError {
  if (!failure) {
    return new SummarizationProviderError("Groq API request failed.", 502);
  }

  if (failure.statusCode === 429) {
    return new SummarizationProviderError(
      "Groq API quota is exhausted for this key. Try again later or use another key.",
      429
    );
  }

  if (failure.statusCode === 401 || failure.statusCode === 403) {
    return new SummarizationProviderError(
      "Groq API authentication failed. Check GROQ_API_KEY and API permissions.",
      401
    );
  }

  if (failure.statusCode === 404) {
    return new SummarizationProviderError(
      "Groq model is unavailable for this API key. Update GROQ_MODEL to a supported model.",
      400
    );
  }

  return new SummarizationProviderError(
    `Groq API request failed (${failure.statusCode}) on model '${failure.model}'.`,
    502
  );
}

/*
 * Extract the actual text content from the Groq API response.
 * The response has a "choices" array, and each choice has a "message" with "content".
 * We grab the first non-empty content string.
 */
function extractJsonText(response: GroqChatCompletionResponse): string {
  for (const choice of response.choices ?? []) {
    const content = choice.message?.content;
    if (typeof content === "string" && content.trim()) {
      return content;
    }
  }

  throw new Error("Groq did not return a parseable summary payload.");
}
