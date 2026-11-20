# SecondFox Starter — 画面の契約 (Screen Contract)

ハーネスとスターターが共有する設計標準。
新しい画面・機能を追加するときはこのドキュメントを更新する。

---

## A — 全画面の不変条件

| # | ルール |
|---|---|
| A-1 | Server Component は props に関数を受け取らない（`noserverfnprops` テストが検証する）|
| A-2 | `"use server"` ファイルは権限チェック（`can(perms, feature, min)`）を必ず先頭で行う |
| A-3 | `window.confirm` / `window.alert` は使わない。確認は `ConfirmModal`、通知は `FlashMessage` |
| A-4 | ブラウザ・ログ・DB に鍵やパスワードの値は残さない |

---

## B — 画面種別ごとの必須仕様

### B-一覧画面

- ページネーションまたは十分な件数上限を設ける
- 検索は `fold-search` ライブラリ（半角全角ひらがなカタカナを正規化）を使う

### B-詳細・編集画面

- `dynamic = "force-dynamic"` を設定する
- `notFound()` は UUID バリデーション後に呼ぶ
- 削除は `ConfirmModal` で確認を取る

### B-AI連携

AI 連携（`src/lib/ai/`）を使う画面の追加要件。

| # | ルール |
|---|---|
| B-AI-1 | AI を呼ぶのは Server Action のみ（`aiExtract` / `aiDraft` はサーバー専用）|
| B-AI-2 | 権限チェック: `can(perms, "ai", "edit")` を Server Action の先頭で行う |
| B-AI-3 | 入力テキスト・返答テキスト・API キーを DB・ログ・画面 URL に残さない |
| B-AI-4 | `aiConfigured()` が false のときはモック応答を返し、エラーにしない |
| B-AI-5 | 月次上限（`AI_MONTHLY_LIMIT`）を超えたらユーザーに日本語エラーを返す |
| B-AI-6 | タイムアウト 30 秒・入力上限 20,000 文字・ファイル上限 5 MB を守る |

---

## C — ハーネス要求物

新しい画面を追加した場合は以下を更新すること。

- `src/lib/screen-keys.ts` にスクリーンキーを追加
- `src/lib/menu.ts` にナビゲーション項目を追加
- `supabase/migrations/` に `features` テーブルへの INSERT を追加
- `docs/screen-contract.md` に B セクションの仕様を追記
