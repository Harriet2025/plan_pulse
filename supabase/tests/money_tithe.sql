-- Tests for supabase/money_tithe.sql (part 18). Run after the migration; everything rolls back.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000aa', 'authenticated', 'authenticated', 'tithe-test-a@example.invalid', '{"display_name":"T A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-0000000000ba', 'authenticated', 'authenticated', 'tithe-test-b@example.invalid', '{"display_name":"T B"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000aa","role":"authenticated"}', true);

-- T1: turn the tracker on with an upsert (as the app does), change it, turn it off
do $t$ begin
  insert into public.money_prefs (tithe_percent, tithe_since) values (10, '2026-12-01')
    on conflict (user_id) do update set tithe_percent = excluded.tithe_percent, tithe_since = excluded.tithe_since;
  if (select tithe_percent from public.money_prefs) <> 10 or (select currency from public.money_prefs) <> 'GHS' then raise exception 'FAIL T1a: saved with the default currency'; end if;
  insert into public.money_prefs (tithe_percent, tithe_since) values (12.5, '2026-12-01')
    on conflict (user_id) do update set tithe_percent = excluded.tithe_percent, tithe_since = excluded.tithe_since;
  if (select tithe_percent from public.money_prefs) <> 12.5 then raise exception 'FAIL T1b: changed'; end if;
  update public.money_prefs set tithe_percent = null;
  if (select tithe_percent from public.money_prefs) is not null then raise exception 'FAIL T1c: turned off'; end if;
end $t$;

-- T2: only a sensible share
do $t$ declare failed boolean; begin
  failed := false; begin update public.money_prefs set tithe_percent = 0; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL T2a: 0 percent refused'; end if;
  failed := false; begin update public.money_prefs set tithe_percent = 101; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL T2b: over 100 refused'; end if;
end $t$;

-- T3: another person can't see or change it
update public.money_prefs set tithe_percent = 10;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000ba","role":"authenticated"}', true);
do $t$ begin
  if exists (select 1 from public.money_prefs) then raise exception 'FAIL T3a: B sees A''s settings'; end if;
  update public.money_prefs set tithe_percent = 50;
end $t$;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000aa","role":"authenticated"}', true);
do $t$ begin
  if (select tithe_percent from public.money_prefs) <> 10 then raise exception 'FAIL T3b: B changed A''s settings'; end if;
end $t$;

reset role;
select 'All tithe checks passed' as result;
rollback;
