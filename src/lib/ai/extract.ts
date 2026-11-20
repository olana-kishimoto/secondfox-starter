import "server-only";
import { callAi } from "./call";
import { checkAndRecordUsage } from "./usage";
import { aiConfigured, aiModel } from "./config";

export type ExtractFields = Record<string, string>;

export interface ExtractOptions {
  fields: ExtractFields;
  text?: string;
  file?: { name: string; content: string };
}

export async function aiExtract(opts: ExtractOptions): Promise<Record<string, string | null>> {
  const model = aiModel();

  if (!aiConfigured()) {
    return Object.fromEntries(Object.keys(opts.fields).map((k) => [k, null]));
  }

  const fieldLines = Object.entries(opts.fields)
    .map(([k, desc]) => `- ${k}: ${desc}`)
    .join("\n");

  const inputText = opts.text
    ? opts.text.slice(0, 20_000)
    : opts.file
    ? `ファイル名: ${opts.file.name}\n---\n${opts.file.content.slice(0, 20_000)}`
    : "";

  if (!inputText) throw new Error("text または file を指定してください");

  const system =
    "あなたは業務データの抽出アシスタントです。指定フィールドを入力テキストから読み取り、JSON オブジェクトとして返してください。見つからない場合は null にしてください。JSON のみ返し、説明文は不要です。";

  const userContent = `次のフィールドを抽出してください:\n${fieldLines}\n\n---\n${inputText}`;

  await checkAndRecordUsage("extract", model);
  const raw = await callAi({ system, messages: [{ role: "user", content: userContent }], maxTokens: 512 });

  try {
    const cleaned = raw.replace(/^```json\n?/, "").replace(/\n?```$/, "").trim();
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(opts.fields).map((k) => [k, parsed[k] != null ? String(parsed[k]) : null])
    );
  } catch {
    throw new Error("AI の返答を解析できませんでした");
  }
}
