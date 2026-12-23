-- Apply only to the new Supabase project, never to the original database.
create table if not exists public.arcade_players (
  id bigint generated always as identity primary key,
  username text not null,
  username_key text not null unique,
  legacy_id bigint unique,
  password_hash text not null,
  legacy_salt text,
  legacy_hash text,
  is_owner boolean not null default false,
  history jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.arcade_login_sessions (
  token_hash text primary key,
  player_id bigint not null references public.arcade_players(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists public.arcade_login_limits (
  key text primary key,
  attempts integer not null,
  reset_at timestamptz not null
);
alter table public.arcade_players enable row level security;
alter table public.arcade_login_sessions enable row level security;
alter table public.arcade_login_limits enable row level security;
revoke all on public.arcade_players, public.arcade_login_sessions, public.arcade_login_limits from anon, authenticated;
grant select, insert, update, delete on public.arcade_players, public.arcade_login_sessions, public.arcade_login_limits to service_role;
grant usage, select on sequence public.arcade_players_id_seq to service_role;

create or replace function public.arcade_limit_attempt(limit_key text)
returns boolean language plpgsql security invoker set search_path = public as $$
declare current_count integer;
begin
  insert into arcade_login_limits (key, attempts, reset_at)
  values (limit_key, 1, now() + interval '15 minutes')
  on conflict (key) do update set
    attempts = case when arcade_login_limits.reset_at <= now() then 1 else arcade_login_limits.attempts + 1 end,
    reset_at = case when arcade_login_limits.reset_at <= now() then now() + interval '15 minutes' else arcade_login_limits.reset_at end
  returning attempts into current_count;
  return current_count <= 10;
end $$;
revoke all on function public.arcade_limit_attempt(text) from public, anon, authenticated;
grant execute on function public.arcade_limit_attempt(text) to service_role;

create or replace function public.arcade_record_visit(target_player bigint, game_key text)
returns void language sql security invoker set search_path = public as $$
  update arcade_players set history = jsonb_set(history, array[game_key],
    coalesce(history -> game_key, '{}'::jsonb) || jsonb_build_object('played', true, 'lastPlayed', floor(extract(epoch from now()) * 1000)::bigint), true)
  where id = target_player;
$$;
revoke all on function public.arcade_record_visit(bigint, text) from public, anon, authenticated;
grant execute on function public.arcade_record_visit(bigint, text) to service_role;

-- Only the server-side service role may import legacy accounts. All rows are
-- imported in one transaction; a conflicting username aborts the operation.
create or replace function public.arcade_import_legacy(records jsonb)
returns integer language plpgsql security invoker set search_path = public as $$
declare r jsonb; inserted_count integer := 0; existing_id bigint;
begin
  if jsonb_typeof(records) <> 'array' then raise exception 'Expected an array'; end if;
  for r in select * from jsonb_array_elements(records) loop
    select legacy_id into existing_id from arcade_players where username_key = lower(r->>'username');
    if found then
      if existing_id is distinct from (r->>'id')::bigint then raise exception 'Username conflict'; end if;
      continue;
    end if;
    insert into arcade_players (legacy_id, username, username_key, password_hash, legacy_salt, legacy_hash, is_owner, history)
    values ((r->>'id')::bigint, r->>'username', lower(r->>'username'), 'legacy', r->>'password_salt', r->>'password_hash',
      false, coalesce(r->'history','{}'::jsonb));
    inserted_count := inserted_count + 1;
  end loop;
  return inserted_count;
end $$;
revoke all on function public.arcade_import_legacy(jsonb) from public, anon, authenticated;
grant execute on function public.arcade_import_legacy(jsonb) to service_role;
