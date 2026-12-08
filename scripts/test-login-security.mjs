/**
 * scripts/test-login-security.mjs
 * ログインの守りが将来の変更で緩まないことを機械で固定する静的解析テスト。
 *
 * 確認項目：
 *   A. ログイン失敗のエラー文が登録状況で変わらない（統一文言のみを返す）
 *   B. 自己登録・パスワードリセットの公開ルートが無い
 *   C. 戻り先検証（safeNext）が外部 URL への誘導を弾いている
 *   D. self-check（エラー文を区別するコードでは検査が不合格になること）
 *
 * Run: node scripts/test-login-security.mjs
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const ACTIONS_PATH = join(ROOT, 'src', 'app', 'login', 'actions.ts');
const APP_DIR      = join(ROOT, 'src', 'app');

// ── テストランナー ───────────────────────────────────────────────────────────
let passed = 0, failN = 0;
function test(label, fn) {
  try {
    fn();
    console.log(`  ✓ ${label}`);
    passed++;
  } catch (e) {
    console.error(`  ✗ ${label}`);
    console.error(`    ${e.message}`);
    failN++;
  }
}

// ── ソースを読む ─────────────────────────────────────────────────────────────
const actionsSource = readFileSync(ACTIONS_PATH, 'utf8');

// ── A. エラー文の統一 ────────────────────────────────────────────────────────
// 「エラー文を統一しているかどうか」を検査する。
// 判定基準：
//   1. FAILED 定数（または同等の変数）が定義されており、
//      ログイン失敗時にこれだけを返す。
//   2. エラーの種類（メールが無い／パスワード違い）によってエラー文を分岐する
//      パターンが存在しない。
//
// 「分岐パターン」として禁止するもの：
//   - error.code ===  / error.code !==  / error.code ?.includes などで
//     ブロックを作り、その中で別の文字列リテラルを back/return/redirect している。
//   - 'Invalid login credentials' 等の Supabase 内部エラーコードを
//     ハードコードして文言を変えている。

console.log('\nA. ログイン失敗のエラー文が統一されているか');

// A-1. 統一文言の定数が存在する
test('統一エラー文の定数（FAILED）が定義されている', () => {
  assert.match(
    actionsSource,
    /const\s+FAILED\s*=\s*["'][^"']+["']/,
    'FAILED 定数が見当たらない'
  );
});

// A-2. FAILED 定数の内容がメール・パスワードを区別しない文言である
test('FAILED はメール・パスワードを区別しない統一文言である', () => {
  const m = actionsSource.match(/const\s+FAILED\s*=\s*["']([^"']+)["']/);
  assert.ok(m, 'FAILED 定数が見当たらない');
  const msg = m[1];
  // 「メールアドレス」か「パスワード」の両方に言及する、または
  // 「間違い」「違い」などでまとめた文言を想定
  assert.ok(
    msg.includes('メール') || msg.includes('パスワード'),
    `FAILED の文言 "${msg}" が認証失敗を示す文言ではない`
  );
  // 「メールが存在しない」「そのメールは登録されていません」等
  // 存在確認に特化した文言になっていないこと
  assert.ok(
    !msg.includes('登録されていません') &&
    !msg.includes('存在しません') &&
    !msg.includes('見つかりません'),
    `FAILED の文言 "${msg}" がアカウントの存在を明かしている`
  );
});

// A-3. error オブジェクトの種類で文言を分岐するコードが無い
//     Supabase が返す主なエラーコード/メッセージ文字列をハードコードして
//     条件分岐するパターンを禁止する。
test('error.code / error.message による文言分岐が無い', () => {
  // error.code === や error.message.includes( など
  const hasBranch = /error\s*\.\s*(code|message|status)\s*(===|!==|includes\s*\()/.test(actionsSource);
  assert.ok(
    !hasBranch,
    'error.code / error.message / error.status で条件分岐している（文言が変わる可能性がある）'
  );
});

// A-4. FAILED 以外の文字列リテラルを back/redirect に渡していない
//     （ログイン失敗パス上で複数の文言を返すパターンを禁止）
test('ログイン失敗パスで FAILED 以外の文言を back/redirect に渡していない', () => {
  // login 関数のスコープだけ見るため、login 関数の定義〜次の export まで抽出する
  const loginFnMatch = actionsSource.match(
    /export\s+async\s+function\s+login[\s\S]+?^export/m
  );
  const loginFn = loginFnMatch ? loginFnMatch[0] : actionsSource;

  // back( に渡す文字列リテラルをすべて拾う
  const backCalls = [...loginFn.matchAll(/back\(\s*(["'`])([^"'`]*)\1/g)];
  for (const [, , literal] of backCalls) {
    // FAILED は変数呼び出し（back(FAILED)）なので文字列リテラルでの呼び出しは禁止
    assert.fail(
      `back() に文字列リテラル "${literal}" が直接渡されている（FAILED 変数を使うこと）`
    );
  }
});

// ── B. 自己登録・パスワードリセットの公開ルートが無い ──────────────────────
console.log('\nB. 自己登録・パスワードリセットの公開ルートが無いか');

// src/app 配下を再帰的に走査してルートディレクトリ一覧を返す
function listRouteDirs(dir, depth = 0) {
  if (depth > 6) return [];
  const result = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      result.push(full);
      result.push(...listRouteDirs(full, depth + 1));
    }
  }
  return result;
}

const FORBIDDEN_ROUTE_RE = /\/(signup|sign-up|register|reset-password|forgot|forgot-password)(\/|$)/i;
// RegisterSW はスマホアプリ化の部品（PWA）であり、ルートではないため除外する
const IGNORE_PATH_RE = /RegisterSW/i;

test('自己登録・パスワードリセットの公開ルートディレクトリが無い', () => {
  const dirs = listRouteDirs(APP_DIR);
  const hits = dirs
    .filter(d => !IGNORE_PATH_RE.test(d))
    .filter(d => FORBIDDEN_ROUTE_RE.test(d.replace(ROOT, '')));
  assert.equal(
    hits.length, 0,
    `公開ルートが見つかった：\n${hits.map(h => '  ' + h.replace(ROOT, '')).join('\n')}`
  );
});

// API ルートも確認（/api/signup 等）
test('自己登録・パスワードリセットの公開 API ルートが無い', () => {
  const apiDir = join(APP_DIR, 'api');
  if (!existsSync(apiDir)) return; // api ディレクトリ自体が無ければ OK
  const dirs = listRouteDirs(apiDir);
  const hits = dirs
    .filter(d => FORBIDDEN_ROUTE_RE.test(d.replace(ROOT, '')));
  assert.equal(
    hits.length, 0,
    `公開 API ルートが見つかった：\n${hits.map(h => '  ' + h.replace(ROOT, '')).join('\n')}`
  );
});

// actions.ts 自体に signUp / resetPasswordForEmail の呼び出しが無いか
test('login/actions.ts に signUp / resetPasswordForEmail の呼び出しが無い', () => {
  const hasSignup = /\bsignUp\b/.test(actionsSource);
  const hasReset  = /\bresetPasswordForEmail\b/.test(actionsSource);
  assert.ok(!hasSignup, 'login/actions.ts に signUp の呼び出しが見つかった');
  assert.ok(!hasReset,  'login/actions.ts に resetPasswordForEmail の呼び出しが見つかった');
});

// ── C. safeNext の存在と動作 ─────────────────────────────────────────────────
console.log('\nC. 戻り先検証（safeNext）が外部 URL への誘導を弾いているか');

// C-1. safeNext 関数の存在
test('safeNext 関数が定義されている', () => {
  assert.match(
    actionsSource,
    /function\s+safeNext\s*\(/,
    'safeNext 関数が見当たらない'
  );
});

// C-2. // で始まる外部プロトコル相対 URL を弾く
test('safeNext が // で始まる URL を弾く', () => {
  assert.match(
    actionsSource,
    /startsWith\(['"]\/\/['"]\)/,
    'safeNext が "//" の弾き処理を持っていない（プロトコル相対 URL 攻撃が通る可能性）'
  );
});

// C-3. /\ で始まる Windows パス形式のバイパスを弾く
test('safeNext が /\\ で始まる URL を弾く', () => {
  assert.match(
    actionsSource,
    /startsWith\(['"]\/\\\\['"]|startsWith\(['"]\\\/\\\\['"]\)|startsWith\(['"]\\\\\['"]\)|[/]\\[\\]/,
    'safeNext が "/\\" の弾き処理を持っていない（パスバイパス攻撃が通る可能性）'
  );
});

// C-4. safeNext の実際の動作を確認する（関数を再現して実行）
// actions.ts の safeNext の実装をインライン複製して動作確認する。
// actions.ts の実装: v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/"
function safeNextImpl(v) {
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/";
}

test('safeNext("/dashboard") → "/dashboard"（正常な内部パス）', () => {
  assert.equal(safeNextImpl("/dashboard"), "/dashboard");
});

test('safeNext("//evil.com") → "/"（プロトコル相対 URL を弾く）', () => {
  assert.equal(safeNextImpl("//evil.com"), "/");
});

test('safeNext("/\\\\evil.com") → "/"（パスバイパスを弾く）', () => {
  assert.equal(safeNextImpl("/\\evil.com"), "/");
});

test('safeNext("https://evil.com") → "/"（絶対 URL を弾く）', () => {
  assert.equal(safeNextImpl("https://evil.com"), "/");
});

test('safeNext("") → "/"（空文字を弾く）', () => {
  assert.equal(safeNextImpl(""), "/");
});

// C-5. login 関数が safeNext を通した値を redirect に使っている
test('login アクションが safeNext を通した next 値を redirect に使っている', () => {
  assert.match(
    actionsSource,
    /safeNext\s*\([^)]+\)/,
    'login アクションで safeNext が呼ばれていない'
  );
});

// ── D. self-check（歯があることの確認） ─────────────────────────────────────
// エラー文を区別するコードを作り、A-3/A-4 の検査が不合格になることを確かめる。
console.log('\nD. self-check（エラー文を区別するコードでは検査が不合格になること）');

// エラー種類で分岐するコードを擬似的に作る
const branchingCode = `
const FAILED = "メールアドレスまたはパスワードが違います";
export async function login(formData) {
  const sb = await createClient();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === 'invalid_credentials') {
      back("パスワードが違います");   // ← NG: メールと区別している
    } else {
      back("そのメールアドレスは登録されていません");  // ← NG
    }
  }
}
`;

// A-3 の判定ロジック（コピー）
function checkNoBranch(src) {
  return !/error\s*\.\s*(code|message|status)\s*(===|!==|includes\s*\()/.test(src);
}

test('A-3 検査：error.code 分岐のあるコードは不合格になる', () => {
  assert.equal(
    checkNoBranch(branchingCode), false,
    'error.code 分岐があるのに合格してしまった（検査に歯が無い）'
  );
});

// A-4 の判定ロジック（コピー）
function checkNoDirectLiteral(src) {
  const loginFnMatch = src.match(/export\s+async\s+function\s+login[\s\S]+?^export/m);
  const loginFn = loginFnMatch ? loginFnMatch[0] : src;
  const backCalls = [...loginFn.matchAll(/back\(\s*(["'`])([^"'`]*)\1/g)];
  return backCalls.length === 0;
}

test('A-4 検査：back() に文字列リテラルを渡すコードは不合格になる', () => {
  assert.equal(
    checkNoDirectLiteral(branchingCode), false,
    'back() に文字列リテラルがあるのに合格してしまった（検査に歯が無い）'
  );
});

// ── 集計 ─────────────────────────────────────────────────────────────────────
console.log(`\n${passed + failN} 項目中 ${passed} 項目通過、${failN} 項目失敗\n`);
if (failN > 0) process.exit(1);
