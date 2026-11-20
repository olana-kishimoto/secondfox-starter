-- AI 利用ログ（機能名・モデルの集計のみ。入力・出力・鍵はいっさい残さない）。
-- 月次の上限チェックと利用傾向の把握に使う。
-- RLS: has_level('ai', 'view') で読める。書き込みは service_role（admin クライアント）のみ。

-- features に 'ai' を追加（has_level で利用制御）
insert into features (key, label, grp, sort) values
  ('ai', 'AI連携', '業務', 15)
on conflict (key) do nothing;

-- 管理者ロールに ai=manage を追加
insert into role_permissions (role_id, feature_key, level)
select '00000000-0000-4000-9000-000000000001', 'ai', 'manage'
on conflict (role_id, feature_key) do nothing;

-- 担当者ロールに ai=edit を追加（使える）
insert into role_permissions (role_id, feature_key, level) values
  ('00000000-0000-4000-9000-000000000002', 'ai', 'edit')
on conflict (role_id, feature_key) do nothing;

-- 閲覧ロールに ai=view を追加
insert into role_permissions (role_id, feature_key, level) values
  ('00000000-0000-4000-9000-000000000003', 'ai', 'view')
on conflict (role_id, feature_key) do nothing;

create table if not exists ai_usage (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users(id) on delete cascade,
  called_at timestamptz not null default now(),
  feature   text not null check (feature in ('extract', 'draft')),
  model     text not null
  -- 入力・出力・API鍵は絶対に保存しない
);

create index if not exists ai_usage_by_user_month on ai_usage (user_id, called_at desc);

alter table ai_usage enable row level security;

revoke all on ai_usage from anon, public;
grant select on ai_usage to authenticated;
grant all on ai_usage to service_role;

drop policy if exists ai_usage_read on ai_usage;
create policy ai_usage_read on ai_usage
  for select to authenticated
  using (has_level('ai', 'view'));
