-- Tests for supabase/projects.sql. Run the WHOLE file in the Supabase SQL editor after projects.sql.
-- One transaction ending with ROLLBACK: the test users and everything they make are discarded.
-- Success: the last result is "All project checks passed". Failure: it stops at the first "FAIL ..." error.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000e1', 'authenticated', 'authenticated', 'projects-test-a@example.invalid', '{"display_name":"Project A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-0000000000f1', 'authenticated', 'authenticated', 'projects-test-b@example.invalid', '{"display_name":"Project B"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated"}', true);

-- P1: goals stay goals; create_goal makes a project when asked; an unknown kind is refused
do $t$ declare g bigint; p bigint; failed boolean := false; begin
  g := public.create_goal('{"title":"Plain goal"}'::jsonb, array['One step']);
  if (select kind from public.goals where id = g) <> 'goal' then raise exception 'FAIL P1a: default kind is goal'; end if;
  p := public.create_goal('{"title":"Launch the shop","kind":"project","timeframe":"MONTHLY"}'::jsonb, array['Design the logo', 'Order packaging']);
  if (select kind from public.goals where id = p) <> 'project' then raise exception 'FAIL P1b: project kind saved'; end if;
  begin perform public.create_goal('{"title":"Odd","kind":"club"}'::jsonb, array[]::text[]); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P1c: unknown kind refused'; end if;
  update public.goals set kind = 'project' where id = g;
  if (select kind from public.goals where id = g) <> 'project' then raise exception 'FAIL P1d: a goal can become a project'; end if;
  update public.goals set kind = 'goal' where id = g;
  perform set_config('t.project', p::text, true);
  perform set_config('t.goal', g::text, true);
end $t$;

-- P2: new step fields: defaults, setting them, and their checks
do $t$ declare t bigint; failed boolean; p bigint := current_setting('t.project')::bigint; begin
  select id into t from public.sub_plans where goal_id = p order by id limit 1;
  if (select stage from public.sub_plans where id = t) <> 'TODO' or (select is_milestone from public.sub_plans where id = t) then raise exception 'FAIL P2a: defaults'; end if;
  update public.sub_plans set stage = 'DOING', priority = 'HIGH', due_date = current_date + 5, is_milestone = true where id = t;
  if (select stage || priority || is_milestone::text from public.sub_plans where id = t) <> 'DOINGHIGHtrue' then raise exception 'FAIL P2b: fields set'; end if;
  failed := false; begin update public.sub_plans set stage = 'DONE' where id = t; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P2c: stage list'; end if;
  failed := false; begin update public.sub_plans set priority = 'URGENT' where id = t; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P2d: priority list'; end if;
  perform set_config('t.task', t::text, true);
end $t$;

-- P3: subtasks: one level, same goal, not milestones; a parent with subtasks cannot become one
do $t$ declare s bigint; other bigint; failed boolean; p bigint := current_setting('t.project')::bigint; t bigint := current_setting('t.task')::bigint; begin
  insert into public.sub_plans (goal_id, task_description, parent_id) values (p, 'Sketch three ideas', t) returning id into s;
  select id into other from public.sub_plans where goal_id = p and id <> t and parent_id is null limit 1;
  failed := false; begin insert into public.sub_plans (goal_id, task_description, parent_id) values (p, 'Too deep', s); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P3a: one level only'; end if;
  failed := false; begin insert into public.sub_plans (goal_id, task_description, parent_id) values (current_setting('t.goal')::bigint, 'Wrong goal', t); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P3b: same goal only'; end if;
  failed := false; begin update public.sub_plans set parent_id = other where id = t; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P3c: a parent cannot become a subtask'; end if;
  failed := false; begin update public.sub_plans set is_milestone = true where id = s; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P3d: subtask cannot be a milestone'; end if;
  failed := false; begin update public.sub_plans set parent_id = s where id = s; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P3e: not its own subtask'; end if;
  update public.sub_plans set parent_id = t where id = other;   -- a plain main task can move under another
  update public.sub_plans set parent_id = null where id = other;
  perform set_config('t.sub', s::text, true);
  perform set_config('t.other', other::text, true);
end $t$;

-- P4: ticking through set_task_done still drives progress and completion, subtasks included
do $t$ declare r jsonb; p bigint := current_setting('t.project')::bigint; x record; begin
  r := public.set_task_done(current_setting('t.sub')::bigint, true);
  if (r->'progress'->>'total')::int <> 3 or (r->'progress'->>'completed')::int <> 1 then raise exception 'FAIL P4a: subtask counts in progress %', r; end if;
  for x in select id from public.sub_plans where goal_id = p and not is_completed loop perform public.set_task_done(x.id, true); end loop;
  if (select status from public.goals where id = p) <> 'COMPLETED' then raise exception 'FAIL P4b: project completes'; end if;
  perform public.set_task_done(current_setting('t.sub')::bigint, false);
  if (select status from public.goals where id = p) <> 'ACTIVE' then raise exception 'FAIL P4c: unticking reopens'; end if;
end $t$;

-- P5: deleting a main task deletes its subtasks, and the goal's state follows
do $t$ declare p bigint := current_setting('t.project')::bigint; begin
  delete from public.sub_plans where id = current_setting('t.task')::bigint;
  if exists (select 1 from public.sub_plans where id = current_setting('t.sub')::bigint) then raise exception 'FAIL P5a: subtasks go with their parent'; end if;
  if (select status from public.goals where id = p) <> 'COMPLETED' then raise exception 'FAIL P5b: remaining tasks all done, so complete'; end if;
end $t$;

-- P6: someone else can neither see nor add to the project
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000f1","role":"authenticated"}', true);
do $t$ declare failed boolean := false; n int; mine bigint; begin
  select count(*) into n from public.sub_plans where goal_id = current_setting('t.project')::bigint;
  if n <> 0 then raise exception 'FAIL P6a: tasks hidden from others'; end if;
  begin insert into public.sub_plans (goal_id, task_description) values (current_setting('t.project')::bigint, 'Sneaky'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P6b: cannot add to someone else''s project'; end if;
  mine := public.create_goal('{"title":"B project","kind":"project"}'::jsonb, array['B task']);
  failed := false;
  begin insert into public.sub_plans (goal_id, task_description, parent_id) values (mine, 'Under A''s task', current_setting('t.other')::bigint);
  exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P6c: cannot hang a subtask under someone else''s task'; end if;
  update public.sub_plans set stage = 'BLOCKED' where id = current_setting('t.other')::bigint;
end $t$;

-- P7: the 300-task limit
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
do $t$ declare failed boolean := false; g bigint := current_setting('t.goal')::bigint; begin
  if (select stage from public.sub_plans where id = current_setting('t.other')::bigint) = 'BLOCKED' then raise exception 'FAIL P6d: B could change A''s task'; end if;
  insert into public.sub_plans (goal_id, task_description) select g, 'Step ' || i from generate_series(1, 299) i;
  begin insert into public.sub_plans (goal_id, task_description) values (g, 'One too many'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P7: at most 300 tasks'; end if;
end $t$;

select 'All project checks passed' as result;
rollback;
