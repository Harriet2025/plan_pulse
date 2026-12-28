-- Tests for supabase/habit_doses.sql. Run the WHOLE file in the Supabase SQL editor after habit_doses.sql.
-- One transaction ending with ROLLBACK: the test users and everything they make are discarded.
-- Success: the last result is "All dose database checks passed". Failure: it stops at the first "FAIL ..." error.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000d1', 'authenticated', 'authenticated', 'doses-test-a@example.invalid', '{"display_name":"Dose A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-0000000000d2', 'authenticated', 'authenticated', 'doses-test-b@example.invalid', '{"display_name":"Dose B"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000d1","role":"authenticated"}', true);

-- D1: a habit with 3 doses; shape rules
do $t$ declare h bigint; failed boolean := false; begin
  insert into public.day_plans (title, plan_date, repeat_rule, kind, icon, dose_times, dose_label)
    values ('Drink water', current_date - 3, 'DAILY', 'habit', '💧', '{07:00,12:00,18:00}', 'sachet') returning id into h;
  perform set_config('t.h', h::text, true);
  begin insert into public.day_plans (title, plan_date, dose_times) values ('Plan with doses', current_date, '{07:00}'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D1a: only habits have doses'; end if;
  failed := false;
  begin insert into public.day_plans (title, plan_date, repeat_rule, kind, per_week, dose_times) values ('Weekly', current_date, 'DAILY', 'habit', 3, '{07:00}'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D1b: a times-a-week habit has no doses'; end if;
end $t$;

-- D2: ticking doses counts up; the last one marks the habit done; unticking one undoes it
do $t$ declare h bigint := current_setting('t.h')::bigint; r jsonb; s text; begin
  r := public.mark_dose(h, current_date, 0, true);
  if (r->>'done')::int <> 1 or (r->>'total')::int <> 3 then raise exception 'FAIL D2a: 1 of 3 (%)', r; end if;
  r := public.mark_dose(h, current_date, 0, true);
  if (r->>'done')::int <> 1 then raise exception 'FAIL D2b: ticking twice counts once'; end if;
  perform public.mark_dose(h, current_date, 1, true);
  select state into s from public.day_plan_marks where day_plan_id = h and on_date = current_date;
  if s is not null then raise exception 'FAIL D2c: not done until every dose is ticked'; end if;
  r := public.mark_dose(h, current_date, 2, true);
  select state into s from public.day_plan_marks where day_plan_id = h and on_date = current_date;
  if s is distinct from 'DONE' or (r->>'done')::int <> 3 then raise exception 'FAIL D2d: all doses mark the habit done'; end if;
  perform public.mark_dose(h, current_date, 1, false);
  select state into s from public.day_plan_marks where day_plan_id = h and on_date = current_date;
  if s is not null then raise exception 'FAIL D2e: unticking a dose undoes done'; end if;
end $t$;

-- D3: bad input
do $t$ declare h bigint := current_setting('t.h')::bigint; failed boolean := false; begin
  begin perform public.mark_dose(h, current_date, 3, true); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D3a: no dose 4 of 3'; end if;
  failed := false;
  begin perform public.mark_dose(h, current_date - 10, 0, true); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D3b: not before the habit starts'; end if;
  failed := false;
  begin insert into public.day_plan_doses (day_plan_id, on_date, slot) values (h, current_date, 2); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D3c: doses are written only through mark_dose'; end if;
end $t$;

-- D4: another user can neither see nor tick them
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000d2","role":"authenticated"}', true);
do $t$ declare h bigint := current_setting('t.h')::bigint; n int; failed boolean := false; begin
  select count(*) into n from public.day_plan_doses;
  if n <> 0 then raise exception 'FAIL D4a: another user sees no doses'; end if;
  begin perform public.mark_dose(h, current_date, 1, true); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D4b: another user cannot tick them'; end if;
end $t$;

-- D5: signed-out visitors get nothing
reset role;
set local role anon;
do $t$ declare failed boolean := false; begin
  begin perform 1 from public.day_plan_doses limit 1; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D5: anon cannot read day_plan_doses'; end if;
end $t$;

reset role;
select 'All dose database checks passed' as result;
rollback;
