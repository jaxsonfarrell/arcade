create table if not exists public.arcade_comments (
  id bigint generated always as identity primary key,
  legacy_id bigint unique,
  body text not null check (char_length(body) between 1 and 100),
  created_at timestamptz not null default now()
);
alter table public.arcade_comments enable row level security;
revoke all on public.arcade_comments from anon, authenticated;
grant select, insert, update, delete on public.arcade_comments to service_role;
grant usage, select on sequence public.arcade_comments_id_seq to service_role;
