create table if not exists public.zombe_scores (
  player_id bigint primary key references public.arcade_players(id) on delete cascade,
  highest_wave integer not null check (highest_wave between 1 and 20),
  updated_at timestamptz not null default now()
);
alter table public.zombe_scores enable row level security;
revoke all on public.zombe_scores from anon, authenticated;
grant select, insert, update, delete on public.zombe_scores to service_role;

create or replace function public.zombe_record_wave(target_player bigint, reached_wave integer)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if reached_wave < 1 or reached_wave > 20 then raise exception 'Invalid wave'; end if;
  insert into zombe_scores (player_id, highest_wave)
  values (target_player, reached_wave)
  on conflict (player_id) do update set
    highest_wave = greatest(zombe_scores.highest_wave, excluded.highest_wave),
    updated_at = case when excluded.highest_wave > zombe_scores.highest_wave then now() else zombe_scores.updated_at end;
end $$;
revoke all on function public.zombe_record_wave(bigint, integer) from public, anon, authenticated;
grant execute on function public.zombe_record_wave(bigint, integer) to service_role;
