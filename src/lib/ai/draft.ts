import "server-only";
import { callAi } from "./call";
import { checkAndRecordUsage } from "./usage";
import { aiConfigured, aiModel } from "./config";

export interface DraftOptions {
  purpose: string;
  facts: Record<string, string | null | undefined>;
  tone?: "formal" | "casual";
}

export async function aiDraft(opts: DraftOptions): Promise<string> {
  const model = aiModel();

  if (!aiConfigured()) {
    return "【モック】AI が設定されていません。.env の AI_PROVIDER を設定してください。";
  }

  const factsText = Object.entries(opts.facts)
    .filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");

  const toneNote = opts.tone === "casual" ? "丁寧だが親しみやすい口調で。" : "丁寧でビジネス向けの文体で。";
  const system = `あなたはメール下書きアシスタントです。${toneNote}件名と本文を含む日本語のメール文面を作成してください。`;
  const userContent = `用途: ${opts.purpose}\n\n情報:\n${factsText}`;

  await checkAndRecordUsage("draft", model);
  return callAi({ system, messages: [{ role: "user", content: userContent }], maxTokens: 1024 });
}
