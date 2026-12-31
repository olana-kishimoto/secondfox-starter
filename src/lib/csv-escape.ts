/**
 * スプレッドシート数式インジェクション対策済み CSV セル値エスケープ。
 * 先頭が = + - @ タブ CR のいずれかなら ' をプレフィックスして無害化。
 * ダブルクォートは二重化し、値全体をクォートで囲む。
 */
export function csvEscape(value: string | number | null | undefined): string {
  const s = value == null ? "" : String(value);
  // 数値型、または純粋な数値形式の文字列（整数・小数・負数）は数式インジェクション対象外
  const isNumeric = typeof value === "number" || /^-?[0-9]+(\.[0-9]+)?$/.test(s);
  const dangerPrefix = !isNumeric && /^[=+\-@\t\r]/.test(s);
  const sanitized = dangerPrefix ? "'" + s : s;
  const escaped = sanitized.replace(/"/g, '""');
  return `"${escaped}"`;
}
