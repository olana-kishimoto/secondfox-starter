import "server-only";
import { aiProvider, aiModel } from "./config";

const TIMEOUT_MS = 30_000;
const MAX_CHARS = 20_000;

export interface AiMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AiCallOptions {
  messages: AiMessage[];
  system?: string;
  maxTokens?: number;
}

// fetch ベースの AI 呼び出し。SDK 依存なし。入力・出力・鍵はログに残さない。
export async function callAi(opts: AiCallOptions): Promise<string> {
  const provider = aiProvider();
  const model = aiModel();
  const key = process.env.AI_API_KEY ?? "";

  if (provider === "mock") return mockResponse(opts);

  const totalChars = opts.messages.map((m) => m.content).join("").length;
  if (totalChars > MAX_CHARS) throw new Error("入力が長すぎます（上限 20,000 文字）");

  const signal = AbortSignal.timeout(TIMEOUT_MS);

  if (provider === "anthropic") return callAnthropic(key, model, opts, signal);
  if (provider === "openai") return callOpenAI(key, model, opts, signal);
  if (provider === "gemini") return callGemini(key, model, opts, signal);
  throw new Error(`未対応のプロバイダ: ${provider}`);
}

function mockResponse(opts: AiCallOptions): string {
  const last = opts.messages.at(-1)?.content ?? "";
  if (last.includes("抽出")) {
    return JSON.stringify({ title: "サンプル件名", amount: "50000", due_date: "" });
  }
  return "【モック】AI が設定されていません。.env の AI_PROVIDER を設定してください。";
}

async function callAnthropic(key: string, model: string, opts: AiCallOptions, signal: AbortSignal): Promise<string> {
  const body = {
    model,
    max_tokens: opts.maxTokens ?? 1024,
    ...(opts.system ? { system: opts.system } : {}),
    messages: opts.messages,
  };
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal,
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Anthropic API エラー (${res.status})`);
  const json = await res.json() as { content?: Array<{ type: string; text?: string }> };
  return json.content?.find((b) => b.type === "text")?.text ?? "";
}

async function callOpenAI(key: string, model: string, opts: AiCallOptions, signal: AbortSignal): Promise<string> {
  const messages = opts.system
    ? [{ role: "system", content: opts.system }, ...opts.messages]
    : opts.messages;
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", "authorization": `Bearer ${key}` },
    body: JSON.stringify({ model, max_tokens: opts.maxTokens ?? 1024, messages }),
  });
  if (!res.ok) throw new Error(`OpenAI API エラー (${res.status})`);
  const json = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
  return json.choices?.[0]?.message?.content ?? "";
}

async function callGemini(key: string, model: string, opts: AiCallOptions, signal: AbortSignal): Promise<string> {
  // Gemini v1beta: API キーをクエリパラメータで渡す（プロバイダの標準形式）。
  // アクセスログに鍵が残る場合は Cloud API Gateway 等でマスクすること。
  const contents = opts.messages.map((m) => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: m.content }],
  }));
  const body = {
    contents,
    ...(opts.system ? { systemInstruction: { parts: [{ text: opts.system }] } } : {}),
    generationConfig: { maxOutputTokens: opts.maxTokens ?? 1024 },
  };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
  const res = await fetch(url, {
    method: "POST",
    signal,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Gemini API エラー (${res.status})`);
  const json = await res.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  return json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}
