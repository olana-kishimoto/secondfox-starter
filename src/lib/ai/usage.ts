import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";
import { aiMonthlyLimit } from "./config";

export async function checkAndRecordUsage(feature: string, model: string): Promise<void> {
  const user = await getUser();
  if (!user) throw new Error("ログインが必要です");

  const admin = createAdminClient();
  if (!admin) return; // 開発環境でサービスキー未設定の場合はスキップ

  const limit = aiMonthlyLimit();
  if (limit > 0) {
    const start = new Date();
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    const { count } = await admin
      .from("ai_usage")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("called_at", start.toISOString());
    if ((count ?? 0) >= limit) throw new Error("今月の AI 利用上限に達しました");
  }

  await admin.from("ai_usage").insert({ user_id: user.id, feature, model });
}
