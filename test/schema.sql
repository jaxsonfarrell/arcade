begin;
do $$
declare migrated integer; n integer; v jsonb;
begin
  select public.arcade_import_legacy('[{"id":1,"username":"Player","password_salt":"salt","password_hash":"hash","history":{"bunnyer":{"played":true,"lastPlayed":123}}}]'::jsonb) into migrated;
  if migrated <> 1 then raise exception 'Expected one import'; end if;
  select public.arcade_import_legacy('[{"id":1,"username":"Player","password_salt":"salt","password_hash":"hash","history":{}}]'::jsonb) into migrated;
  if migrated <> 0 then raise exception 'Import should be idempotent'; end if;
  select id into n from public.arcade_players where username_key = 'player';
  perform public.arcade_record_visit(n, 'zombe');
  select history into v from public.arcade_players where id=n;
  if not (v -> 'bunnyer' ->> 'played')::boolean or not (v -> 'zombe' ->> 'played')::boolean then raise exception 'History lost'; end if;
  for i in 1..10 loop if not public.arcade_limit_attempt('test') then raise exception 'Limit too low'; end if; end loop;
  if public.arcade_limit_attempt('test') then raise exception 'Limit not enforced'; end if;
end $$;
rollback;
