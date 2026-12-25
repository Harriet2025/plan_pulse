-- Tests for supabase/habits.sql. Run the WHOLE file in the Supabase SQL editor after habits.sql.
-- One transaction ending with ROLLBACK: the test users and everything they make are discarded.
-- Success: the last result is "All habit database checks passed". Failure: it stops at the first "FAIL ..." error.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'authenticated', 'authenticated', 'habits-test-a@example.invalid', '{"display_name":"Habit A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'authenticated', 'authenticated', 'habits-test-b@example.invalid', '{"display_name":"Habit B"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a1","role":"authenticated"}', true);

-- H1: existing and new plans stay plans
do $t$ declare k text; begin
  insert into public.day_plans (title, plan_date) values ('Ordinary plan', current_date) returning kind into k;
  if k <> 'plan' then raise exception 'FAIL H1: a plan made the old way is a plan'; end if;
end $t$;

-- H2: a daily habit, a chosen-days habit and a 3-times-a-week habit
do $t$ declare d bigint; w bigint; n bigint; begin
  insert into public.day_plans (title, plan_date, repeat_rule, kind, icon) values ('Drink water', current_date - 10, 'DAILY', 'habit', '💧') returning id into d;
  insert into public.day_plans (title, plan_date, repeat_rule, repeat_days, kind, icon) values ('Gym', current_date - 10, 'WEEKLY', 21, 'habit', '🏋️') returning id into w;
  insert into public.day_plans (title, plan_date, repeat_rule, kind, per_week) values ('Read', current_date - 10, 'DAILY', 'habit', 3) returning id into n;
  perform set_config('t.daily', d::text, true);
  perform set_config('t.flex', n::text, true);
end $t$;

-- H3: shape rules
do $t$ declare failed boolean := false; begin
  begin insert into public.day_plans (title, plan_date, kind) values ('One-off habit', current_date, 'habit'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL H3a: a habit has to repeat'; end if;
  failed := false;
  begin insert into public.day_plans (title, plan_date, repeat_rule, repeat_days, kind, per_week) values ('Bad', current_date, 'WEEKLY', 1, 'habit', 2); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL H3b: a weekly target goes with a daily repeat'; end if;
  failed := false;
  begin insert into public.day_plans (title, plan_date, icon) values ('Plan with icon', current_date, '⭐'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL H3c: only habits have icons and targets'; end if;
  failed := false;
  begin insert into public.day_plans (title, plan_date, repeat_rule, kind, per_week) values ('Too many', current_date, 'DAILY', 'habit', 8); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL H3d: at most 7 times a week'; end if;
end $t$;

-- H4: a habit can't be turned into a plan or back (kind is not updatable); icon and target can change
do $t$ declare failed boolean := false; begin
  begin update public.day_plans set kind = 'plan' where id = current_setting('t.daily')::bigint; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL H4a: kind cannot be changed'; end if;
  update public.day_plans set icon = '🚰', per_week = null where id = current_setting('t.daily')::bigint;
  update public.day_plans set per_week = 4 where id = current_setting('t.flex')::bigint;
  if (select per_week from public.day_plans where id = current_setting('t.flex')::bigint) <> 4 then raise exception 'FAIL H4b: the weekly target can change'; end if;
end $t$;

-- H5: check-ins use the existing mark_day_plan, and update the streak
do $t$ declare r jsonb; begin
  r := public.mark_day_plan(current_setting('t.daily')::bigint, current_date, 'DONE');
  if (select state from public.day_plan_marks where day_plan_id = current_setting('t.daily')::bigint and on_date = current_date) <> 'DONE' then
    raise exception 'FAIL H5a: a habit check-in is a day_plan_marks row';
  end if;
  if r->'streak' is null then raise exception 'FAIL H5b: a check-in touches the streak'; end if;
  perform public.mark_day_plan(current_setting('t.flex')::bigint, current_date - 1, 'DONE');
  perform public.mark_day_plan(current_setting('t.daily')::bigint, current_date, null);
  if exists (select 1 from public.day_plan_marks where day_plan_id = current_setting('t.daily')::bigint and on_date = current_date) then
    raise exception 'FAIL H5c: a check-in can be undone';
  end if;
end $t$;

-- H6: another user sees nothing of them and can't tick them
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
do $t$ declare failed boolean := false; begin
  if exists (select 1 from public.day_plans where kind = 'habit') then raise exception 'FAIL H6a: B sees none of A''s habits'; end if;
  begin perform public.mark_day_plan(current_setting('t.daily')::bigint, current_date, 'DONE'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL H6b: B cannot check in A''s habit'; end if;
end $t$;

-- H7: signed-out visitors get nothing
reset role;
set local role anon;
do $t$ declare failed boolean := false; begin
  begin perform 1 from public.day_plans limit 1; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL H7: anon cannot read day_plans'; end if;
end $t$;

reset role;
select 'All habit database checks passed' as result;
rollback;
