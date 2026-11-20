import "server-only";

export type AiProvider = "anthropic" | "openai" | "gemini" | "mock";

export function aiProvider(): AiProvider {
  const p = process.env.AI_PROVIDER as string | undefined;
  if (p === "anthropic" || p === "openai" || p === "gemini") return p;
  return "mock";
}

export function aiConfigured(): boolean {
  const p = aiProvider();
  if (p === "mock") return false;
  return !!process.env.AI_API_KEY;
}

export function aiModel(): string {
  const m = process.env.AI_MODEL;
  if (m) return m;
  const p = aiProvider();
  if (p === "anthropic") return "claude-haiku-5-5";
  if (p === "openai") return "gpt-4o-mini";
  if (p === "gemini") return "gemini-2.0-flash";
  return "mock";
}

export function aiMonthlyLimit(): number {
  const v = parseInt(process.env.AI_MONTHLY_LIMIT ?? "0", 10);
  return isNaN(v) || v < 0 ? 0 : v;
}
