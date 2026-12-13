/**
 * Minimal client for Groq's free, OpenAI-compatible chat API. Used only from server actions:
 * GROQ_API_KEY has no NEXT_PUBLIC_ prefix, so it never reaches the browser.
 */

export class AiError extends Error {
  constructor(
    message: string,
    readonly kind: "not_configured" | "auth" | "busy" | "failed",
  ) {
    super(message);
  }
}

export function aiConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY);
}

// GROQ_BASE_URL exists only so tests can point at a local fake server.
const ENDPOINT = `${process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1"}/chat/completions`;

export async function groqChat(options: {
  system: string;
  user: string;
  json?: boolean;
  maxTokens?: number;
  temperature?: number;
}): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new AiError("AI writing isn't set up: add GROQ_API_KEY.", "not_configured");
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";

  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: options.user },
    ],
    temperature: options.temperature ?? 0.3,
    max_completion_tokens: options.maxTokens ?? 900,
  };
  if (options.json) body.response_format = { type: "json_object" };
  // Reasoning models spend output tokens on thinking; keep that small so the answer isn't cut off.
  if (model.startsWith("openai/gpt-oss")) body.reasoning_effort = "low";

  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    throw new AiError("The AI service didn't answer in time. Try again.", "failed");
  }
  if (response.status === 401 || response.status === 403) {
    throw new AiError("The AI key was rejected. Check GROQ_API_KEY.", "auth");
  }
  if (response.status === 429) throw new AiError("The free AI limit is busy right now. Try again in a minute.", "busy");
  if (!response.ok) throw new AiError(`The AI service returned an error (${response.status}).`, "failed");

  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new AiError("The AI returned an empty answer. Try again.", "failed");
  return content;
}
