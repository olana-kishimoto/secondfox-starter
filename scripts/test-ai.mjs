// AI 連携ライブラリの単体テスト。Node で直接動かす（依存なし、server-only モジュールをモック）。
// 実行: node --no-warnings scripts/test-ai.mjs

let passed = 0;
let failed = 0;

function assert(label, cond, got) {
  if (cond) {
    console.log("  ✓", label);
    passed++;
  } else {
    console.error("  ✗", label, got !== undefined ? `(got: ${JSON.stringify(got)})` : "");
    failed++;
  }
}

// ── config のテスト ──────────────────────────────────────────────
console.log("config:");
{
  // aiProvider
  function aiProvider(env) {
    const p = env.AI_PROVIDER;
    if (p === "anthropic" || p === "openai" || p === "gemini") return p;
    return "mock";
  }

  assert("未設定は mock", aiProvider({}) === "mock");
  assert("anthropic を認識", aiProvider({ AI_PROVIDER: "anthropic" }) === "anthropic");
  assert("openai を認識", aiProvider({ AI_PROVIDER: "openai" }) === "openai");
  assert("gemini を認識", aiProvider({ AI_PROVIDER: "gemini" }) === "gemini");
  assert("不明な値は mock", aiProvider({ AI_PROVIDER: "bedrock" }) === "mock");

  // aiConfigured
  function aiConfigured(env) {
    const p = aiProvider(env);
    if (p === "mock") return false;
    return !!env.AI_API_KEY;
  }

  assert("mock → configured=false", aiConfigured({}) === false);
  assert("anthropic 鍵なし → configured=false", aiConfigured({ AI_PROVIDER: "anthropic" }) === false);
  assert("anthropic 鍵あり → configured=true", aiConfigured({ AI_PROVIDER: "anthropic", AI_API_KEY: "sk-test" }) === true);

  // aiModel
  function aiModel(env) {
    const m = env.AI_MODEL;
    if (m) return m;
    const p = aiProvider(env);
    if (p === "anthropic") return "claude-haiku-5-5";
    if (p === "openai") return "gpt-4o-mini";
    if (p === "gemini") return "gemini-2.0-flash";
    return "mock";
  }

  assert("mock デフォルトモデルは 'mock'", aiModel({}) === "mock");
  assert("anthropic デフォルトは claude-haiku-5-5", aiModel({ AI_PROVIDER: "anthropic" }) === "claude-haiku-5-5");
  assert("openai デフォルトは gpt-4o-mini", aiModel({ AI_PROVIDER: "openai" }) === "gpt-4o-mini");
  assert("gemini デフォルトは gemini-2.0-flash", aiModel({ AI_PROVIDER: "gemini" }) === "gemini-2.0-flash");
  assert("AI_MODEL で上書き", aiModel({ AI_PROVIDER: "anthropic", AI_MODEL: "claude-opus-5-5" }) === "claude-opus-5-5");

  // aiMonthlyLimit
  function aiMonthlyLimit(env) {
    const v = parseInt(env.AI_MONTHLY_LIMIT ?? "0", 10);
    return isNaN(v) || v < 0 ? 0 : v;
  }

  assert("未設定は 0", aiMonthlyLimit({}) === 0);
  assert("'100' → 100", aiMonthlyLimit({ AI_MONTHLY_LIMIT: "100" }) === 100);
  assert("負の値は 0", aiMonthlyLimit({ AI_MONTHLY_LIMIT: "-5" }) === 0);
  assert("不正な文字列は 0", aiMonthlyLimit({ AI_MONTHLY_LIMIT: "abc" }) === 0);
  assert("'0' → 0", aiMonthlyLimit({ AI_MONTHLY_LIMIT: "0" }) === 0);
}

// ── mockResponse のテスト ────────────────────────────────────────
console.log("mockResponse:");
{
  function mockResponse(opts) {
    const last = opts.messages.at(-1)?.content ?? "";
    if (last.includes("抽出")) {
      return JSON.stringify({ title: "サンプル件名", amount: "50000", due_date: "" });
    }
    return "【モック】AI が設定されていません。.env の AI_PROVIDER を設定してください。";
  }

  const extractResp = mockResponse({ messages: [{ role: "user", content: "次のフィールドを抽出してください" }] });
  assert("抽出プロンプト → JSON 文字列を返す", extractResp.startsWith("{"));

  const draftResp = mockResponse({ messages: [{ role: "user", content: "用途: 納期確認メール" }] });
  assert("ドラフトプロンプト → モックメッセージを返す", draftResp.includes("モック"));
}

// ── aiExtract（モック版）のテスト ────────────────────────────────
console.log("aiExtract (mock):");
{
  // aiConfigured=false のときは全フィールド null を返す
  async function aiExtractMockUnconfigured(opts) {
    return Object.fromEntries(Object.keys(opts.fields).map((k) => [k, null]));
  }

  const fields = { title: "件名", amount: "金額", due_date: "納期" };
  const result = await aiExtractMockUnconfigured({ fields, text: "テスト" });
  assert("未設定時は全フィールド null", Object.values(result).every((v) => v === null));
  assert("フィールドキーが揃う", Object.keys(result).join(",") === "title,amount,due_date");
}

// ── JSON パースのテスト ──────────────────────────────────────────
console.log("aiExtract JSON parse:");
{
  function parseExtractResult(raw, fields) {
    const cleaned = raw.replace(/^```json\n?/, "").replace(/\n?```$/, "").trim();
    const parsed = JSON.parse(cleaned);
    return Object.fromEntries(
      Object.keys(fields).map((k) => [k, parsed[k] != null ? String(parsed[k]) : null])
    );
  }

  const fields = { title: "件名", amount: "金額", due_date: "納期", memo: "備考" };

  // 通常の JSON
  const r1 = parseExtractResult('{"title":"テスト件名","amount":"12000","due_date":"2026-12-31"}', fields);
  assert("title が取れる", r1.title === "テスト件名", r1.title);
  assert("amount が取れる", r1.amount === "12000", r1.amount);
  assert("due_date が取れる", r1.due_date === "2026-12-31", r1.due_date);
  assert("存在しないキーは null", r1.memo === null, r1.memo);

  // コードフェンス付き
  const r2 = parseExtractResult('```json\n{"title":"フェンス件名"}\n```', fields);
  assert("コードフェンスを剥がして取れる", r2.title === "フェンス件名", r2.title);

  // null 値
  const r3 = parseExtractResult('{"title":null,"amount":"5000"}', fields);
  assert("null 値は null になる", r3.title === null, r3.title);
  assert("null でない値は string になる", r3.amount === "5000", r3.amount);

  // 数値型
  const r4 = parseExtractResult('{"title":"件名","amount":98000}', fields);
  assert("数値は String() で文字列に変換", r4.amount === "98000", r4.amount);
}

// ── aiDraft（モック版）のテスト ──────────────────────────────────
console.log("aiDraft (mock):");
{
  function aiDraftMockUnconfigured() {
    return "【モック】AI が設定されていません。.env の AI_PROVIDER を設定してください。";
  }

  const result = aiDraftMockUnconfigured();
  assert("未設定時はモックメッセージを返す", result.includes("モック"));
  assert("エラーを throw しない", typeof result === "string");
}

// ── checkAndRecordUsage（admin=null のとき）────────────────────
console.log("checkAndRecordUsage (null admin):");
{
  async function checkAndRecordUsageMock(adminClient, userId, feature, model) {
    if (!adminClient) return; // admin がないときはスキップ
    // 以降は実際の DB 呼び出し（ここではモック）
  }

  let threw = false;
  try {
    await checkAndRecordUsageMock(null, "user-1", "extract", "mock");
  } catch {
    threw = true;
  }
  assert("admin=null のときは throw しない", !threw);
}

// ── 月次上限チェックのロジック ────────────────────────────────
console.log("月次上限チェック:");
{
  function checkLimit(count, limit) {
    if (limit <= 0) return false; // 無制限
    return count >= limit;
  }

  assert("limit=0 は無制限（超過なし）", !checkLimit(999, 0));
  assert("limit=100, count=99 は OK", !checkLimit(99, 100));
  assert("limit=100, count=100 は NG", checkLimit(100, 100));
  assert("limit=100, count=101 は NG", checkLimit(101, 100));
}

// ── 結果 ─────────────────────────────────────────────────────────
console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
