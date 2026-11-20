"use server";

import { can, getMyPerms } from "@/lib/perm";
import { aiExtract, aiDraft } from "@/lib/ai";

export async function extractFromSlip(
  _prev: unknown,
  formData: FormData
): Promise<{ ok: true; fields: Record<string, string | null> } | { ok: false; error: string }> {
  const { perms } = await getMyPerms();
  if (!can(perms, "ai", "edit")) return { ok: false, error: "AI を使う権限がありません" };

  const text = String(formData.get("text") ?? "").trim();
  if (!text) return { ok: false, error: "テキストを入力してください" };

  try {
    const fields = await aiExtract({
      fields: {
        title: "件名・品目名",
        customer_name: "顧客・取引先名",
        amount: "金額（数字のみ、円）",
        due_date: "納期・期限（YYYY-MM-DD 形式）",
        memo: "備考・特記事項",
      },
      text,
    });
    return { ok: true, fields };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "エラーが発生しました" };
  }
}

export async function draftDeliveryEmail(
  _prev: unknown,
  formData: FormData
): Promise<{ ok: true; draft: string } | { ok: false; error: string }> {
  const { perms } = await getMyPerms();
  if (!can(perms, "ai", "edit")) return { ok: false, error: "AI を使う権限がありません" };

  try {
    const draft = await aiDraft({
      purpose: "納期確認メール",
      facts: {
        件名: String(formData.get("title") ?? "").trim() || undefined,
        顧客名: String(formData.get("customer_name") ?? "").trim() || undefined,
        納期: String(formData.get("due_date") ?? "").trim() || undefined,
        "金額（円）": String(formData.get("amount") ?? "").trim() || undefined,
        メモ: String(formData.get("memo") ?? "").trim() || undefined,
      },
      tone: "formal",
    });
    return { ok: true, draft };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "エラーが発生しました" };
  }
}
