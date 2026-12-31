# SecondFox Starter（業務システムの型）

SecondFox がお客様のシステムを新規作成するときの「元」になるテンプレートです（GitHub の Template repository に設定）。
作った瞬間から、Quarc / kobeya 水準の見た目と部品が揃っています。

スタック = Next 16 / React 19 / Tailwind v4 / @fontsource/noto-sans-jp / Supabase（@supabase/ssr）/ Vercel / npm。

## SecondFox がこのテンプレをどう使うか

1. このテンプレから新しいリポジトリを生成（お客様の GitHub アカウント配下）。
2. `supabase/migrations/*.sql` をお客様の Supabase へ順に適用（`0001_init.sql` から）。
3. `.env.example` のキーを読み取り、値を入れて Vercel へ投入（`NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` は自動。足したいキーは `.env.example` に追記）。
4. お客様の Vercel へデプロイ。**トップに「案件一覧」が出れば、接続・スキーマ・鍵・デプロイが通っています**（接続確認専用の画面は無い）。

## 設計の前提（係はここを読む）

**業務システムの見本と生成物はこの契約を満たすこと。** 画面と生成物の判断基準は [`docs/screen-contract.md`](docs/screen-contract.md)（画面の契約 DoD v1）に置く。

- **デザインシステムと部品は雛形に焼き込み済み**。色・角丸・フォントは `src/app/globals.css` のトークン経由（直値の色は書かない）。
- **係は、この上に「業務の流れ」を足すだけ**。画面は見本の「案件」と同じ作り（PageHeader → 検索カード → 一覧 → 登録・編集フォーム）で足し、ナビは `src/lib/menu.ts` に業務の流れ順で並べる。見出しは機能名そのまま。
- **マスタ・明細は既定でリスト（表）。カードは要約／ダッシュボード／少数強調にのみ使う**。
  - 「一覧で見て比べて編集する」データ（顧客マスタ・商品マスタ・案件明細など）は、`master-table` クラスを付けた `<table>` で出す（`globals.css` に定義済み、スマホは `data-label` 折り返し）。
  - `DataCard` を使うのは：スマホ幅の案件一覧（PC はテーブル・スマホはカードの二重描画パターン）、ダッシュボードのサマリタイル、件数が3件以下の強調表示、など「比較でなく目に留まらせる」場面に限る。
  - 新しいマスタ画面を追加するときは `master/page.tsx` の顧客テーブルを雛形にする（SubNav + 検索 + `master-table` テーブル）。
- **業種ロジックは足さない**。会計・在庫・モール連携などの業種固有の lib はこのテンプレに入れない（案件ごとのリポジトリで作る）。
- ボタンは `components/ui` の `Button` / `LinkButton` / `SubmitButton`、確認は `ConfirmModal`、通知は `FlashMessage`。`window.confirm` / `alert` は使わない。
- ステータスのラベルと色は `src/lib/labels.ts` に集約。日時は `src/lib/format.ts`（Asia/Tokyo）。

## 中身

- `vercel.json` … 実行リージョンを東京（`hnd1`）に固定。Supabase を東京（ap-northeast-1）で作る前提と揃えるため。未指定だと Vercel の既定が米国になり、画面を出すたびに DB と太平洋を往復して致命的に遅い。地域が日本以外の客は、Vercel と Supabase の両方をその地域にそろえる。
- `src/app/(app)/` … アプリシェル（`AppShell.tsx`：サイドバー＋ページ本体＋スマホの上部バー／下部タブ）、`loading.tsx`、`error.tsx`。
  - `page.tsx` … 見本画面「案件一覧」（検索カード・保存条件・見出しクリックの並べ替え・サーバーのページ送り・StatusBadge。スマホはカード表示）。
  - `cases/new`・`cases/[id]` … 登録・編集（Field 類・顧客の検索モーダル・SubmitButton・ConfirmModal・FlashMessage）。`cases/actions.ts` が Server Action。
  - `master/` … マスタの見本（SubNav ＋ 検索 ＋ `master-table` テーブル。スマホは `data-label` 折り返し）。
- `src/components/` … `Sidebar` / `MobileTabBar` / `NavProgress` / `icons` と、`ui/`（Button, PageHeader, SubNav, StatusBadge, DataCard, Pagination, SearchModal, SearchTemplates, ConfirmModal, FlashMessage, Field, DateField, MonthField, SubmitButton, Skeleton, Tip）、`print/`（PrintSheet・BackButton：ブラウザ印刷の共通基盤。帳票を作るときに使う）。
- `.github/workflows/ops-heartbeat.yml` … このシステムは Den に心拍（15分ごと）を送る。トークン（`DEN_URL` / `OPS_TOKEN` / `APP_HEALTH_URL`）は本稼働時に司令塔が自動で入れる。未設定のあいだは何もせず正常終了する。
- `src/middleware.ts` … 入口のアクセスコード（任意・既定OFF）＋ログイン確認の2段。`src/app/login/`（ログイン）、`src/app/(app)/account/`（パスワード変更）。
- `src/lib/` … `password`（パスワード条件）、`format` / `labels` / `errors/db-error` / `fold-search` / `csv` / `csv-escape` / `cn` / `redirect` / `menu` / `app-info`（システム名）と、`supabase/`（`server.ts` = ログイン中の利用者として動く標準の入口、`middleware.ts` = ログイン確認、`client.ts`、`admin.ts` = 特権操作だけの service_role）。
- `src/app/api/health/route.ts` … 死活監視の口（DB に軽く1本届くことまで確かめ、`{ ok }` だけ返す。落ちていれば 503）。ログインやアクセスコードのゲートを足したら、ここは必ず除外すること。
- `supabase/migrations/0001_init.sql` … 見本が動く最小スキーマ（`customers` / `cases` / `search_templates`）。全テーブル RLS 有効・明示 GRANT つき。`0002_auth_rls.sql` で「ログイン済みだけ読み書き可」に作り直す。デモデータ（顧客5・案件42）は `supabase/seed/demo.sql` にあり、マイグレーションには含まない（`npm run seed:demo` で流す。本番には流さない）。

## アクセス制御（焼き込み済みの型）

お客様に渡せる状態で出荷される。**入口のアクセスコード（任意・既定OFF） → ログイン → RLS** の3段で守る。

1. **入口＝アクセスコード**（`src/middleware.ts`）。玄関を隠し、第三者を画面に近づけない任意の層（本人確認ではない）。**既定はOFF**で、素通りでログイン画面へ進む。
   - 有効にするのは `ACCESS_ENABLED="true"` のときだけ（SecondFox のセキュリティ設定でONにすると、`ACCESS_ENABLED=true` とアクセスコード `ACCESS_KEYS` が Vercel に入る）。
   - env `ACCESS_KEYS`（アクセスコード。内部的には32桁で、32桁以外は無視・カンマ区切りで複数可・1本消せばそのコードだけ即失効）と照合。フォーム送信（`/__access`）。画面には「アクセスコード」「コード」とだけ出て、「32桁」の語は出ない。
   - Cookie は生のアクセスコードでなく HMAC-SHA256 署名（鍵は `ACCESS_COOKIE_SECRET`）。httpOnly。有効期限はスライディング60日・端末ごと（通過のたびに貼り直す）。
   - 有効（`ACCESS_ENABLED="true"`）なのにアクセスコードまたは署名鍵 `ACCESS_COOKIE_SECRET` が未設定だと**誰も入れない**（安全側に止まる）。`ACCESS_ENABLED` が未設定・`true` 以外なら入口は無効で、この層は何もしない。
2. **内側＝Supabase Auth のログイン**（`/login`、`src/lib/supabase/middleware.ts`）。自己登録なし・メール認証なし。パスワードは12文字以上で、弱いものは弾く（`src/lib/password.ts` と Supabase 側の検査）。`/account` で自分のパスワードを変更。
3. **読み書きはログイン中の利用者として**（`src/lib/supabase/server.ts` の `createClient()`）。**ページと Server Action で service_role は使わない**。`admin.ts` の service_role は、権限確認が済んだ特権操作（例：管理者による利用者の作成）にだけ使う。
4. **RLS**（`supabase/migrations/0002_auth_rls.sql`）：ログイン済み（authenticated）は業務テーブルを読み書きできる、anon は何もできない。1社専用なのでテナント分割はしない（ログイン済み＝そのお客様のスタッフ）。検索条件の保存だけ利用者ごと。

### middleware の約束事（崩さない）

- 公開の口は**完全一致**で判定する：`/login`（アクセスコードは通すがログイン確認は通さない）、`/api/health`（`{ ok }` だけ返す監視口。アクセスコードもログインも不要）。公開の口を `updateSession` に通すと、未ログイン→`/login` へ 307 で結局弾かれる。
- `/api/webhooks/` と `/api/cron/` は入口のアクセスコードから外してある。**その口の中で、自前の鍵（署名・`CRON_SECRET`）を必ず検証すること**（検証しないと誰でも叩ける）。
- Next 16 は `middleware` を `proxy` に改名する方向で、dev で非推奨の警告が出る（動作する）。移行は `src/middleware.ts` → `src/proxy.ts`、関数名 `middleware` → `proxy`。

### 新規作成時に必ずやること（漏れると安全でない）

- **Supabase の Auth で「サインアップ（新規登録）」を無効にする**（Authentication → Sign In / Providers → "Allow new users to sign up" を OFF）。anon キーはブラウザに配られるため、これを OFF にしないと誰でもアカウントを作って「ログイン済み」になり、RLS を通れてしまう。パスワードの最小長も12に設定し、可能なら漏洩パスワードの拒否を有効にする。
- **初期ユーザーは Supabase で作る**（Authentication → Users → Add user、またはプロビジョニング時に Auth の Admin API で作る）。自己登録はさせない。メール確認済みで作り、仮パスワードは本人に安全な方法で渡す（DB・ログに残さない）。本人は `/account` で変更する。
  - ユーザーの追加・役割割り当て・パスワードリセット・有効化/無効化は `/settings/users`（下の「役割と権限」の画面）でできる。
- 入口のアクセスコードを使うときだけ、`ACCESS_ENABLED=true`・`ACCESS_KEYS`（アクセスコード。内部的には32桁）・`ACCESS_COOKIE_SECRET` を Vercel に入れる（既定は入口OFFで、入れなくてもログイン画面に進む）。Supabase の3つ以外は自動では入らない。

## 役割と権限（認証の内側の出し分け）

入口のアクセスコード・ログイン・0002 の RLS は変えず、その**上に足す**土台です（`supabase/migrations/0003_roles.sql`）。営業・経理などの具体的な役割は入れていません。**各システムが自分の役割を決めて使います。**

- **役割はデータ**：`roles`（役割の一覧）・`features`（画面/機能キー一覧）・`role_permissions`（役割×機能のアクセス水準）・`profiles`（利用者ごとの役割。1人1役割・行が無ければ「役割なし」）。アクセス水準は `none / view / edit / manage` の4段階。`is_system = true` の役割（既定の「管理者」）は全機能で常に `manage`。
- **判定（サーバー）**：
  - DB 関数 `current_level(feature)` → `'none'|'view'|'edit'|'manage'`
  - DB 関数 `has_level(feature, min)` → boolean
  - DB 関数 `my_perms()` → jsonb（全機能→水準のマップ。1往復で取れる）
  - `src/lib/perm.ts` の `getMyPerms()` で取得し、`src/lib/can.ts` の `can(perms, feature, minLevel)` で判定。レイアウト・ページ・Server Action の先頭で使う。
- **見た目の出し分け**：`src/lib/menu.ts` の各項目に `feature` と `minLevel` を付ける。`can(perms, feature, minLevel)` を通らない項目はメニューに出ない。
- **隠す＝守る、ではない**：メニューやボタンを隠しても、URL を直接開く・操作を直接呼ぶことは止まりません。**守るべきデータは、必ず RLS でも閉じてください。**
- **RLS の書き方**：テーブルごとのポリシーに `has_level('機能キー', '水準')` を使う。

  ```sql
  create policy x_read on x for select to authenticated using (has_level('orders', 'view'));
  create policy x_write on x for all to authenticated using (has_level('orders', 'edit')) with check (has_level('orders', 'edit'));
  ```

  既存の `cases` / `customers` は 0003 でフィーチャーベースのポリシーに置き換え済み。
- **画面**：`/settings/users`（ユーザー管理：ユーザー追加・役割割り当て・パスワードリセット・有効化/無効化）、`/settings/roles`（権限マスタ：役割ごとの機能水準の編集）。どちらも対応する機能の `manage` 水準が必要。
- **最初の管理者**：Supabase Authentication → Users でユーザーを作る（この時点では「担当者」になる）。次に SQL Editor で下の文を流し、管理者の役割に上げる。1行返れば成功。0行なら、メールアドレスを確かめる。この1人がいないと、ユーザー管理・権限マスタ画面は誰も開けない。2人目からは `/settings/users` で足す。
  ```sql
  update profiles set role_id = '00000000-0000-4000-9000-000000000001'
   where lower(email) = lower('<最初の管理者のメールアドレス>')
  returning email, role_id;
  ```

テスト：`npm test`（境界チェック・権限判定・IP ゲート・ミドルウェア・RSC 境界・フォーム契約・マスタ CRUD の全テストをまとめて実行）。新しいテストスクリプトを追加したときは `package.json` の `"test"` にも必ず追記すること。
RLS 否定テスト（`npm run test:rls`）は pglite ベースの独立ジョブ（Docker 不要）。CI は `.github/workflows/rls.yml` が担当する。

## 画面を追加・変更したら smoke.json も更新する

src/app/(app) 配下に画面（page.tsx）を追加・変更したときは、リポジトリ直下の smoke.json も同じ変更に含める。smoke.json には全一覧ページのパス・フォームのフィールドラベル・作成後に一覧に出る文字列を記述する。npm test の test:smoke-contract がこの整合性を検査するので、テストが通る状態を保つこと。

## 開発

鍵（Supabase のキー、`ACCESS_KEYS`、`ACCESS_COOKIE_SECRET` など）は、手元のファイル（`.env.local` など）に置かない。

手元で確かめるのは、ここまで。どれも鍵なしで動く。

```
npm install
npm run typecheck
npm test
npm run test:rls
```

`npm run build` は、CI（`.github/workflows/tests.yml`）と同じ仮の値を、コマンドの環境変数で渡して動かす。ファイルには書かない。

画面を動かして確かめるのは、鍵が Vercel の環境変数に入っている、確認用の環境（プレビュー）で行う。入口のアクセスコードを有効にするときは、`ACCESS_ENABLED=true`・`ACCESS_KEYS`・`ACCESS_COOKIE_SECRET` を Vercel の環境変数に入れて、デプロイし直す。
