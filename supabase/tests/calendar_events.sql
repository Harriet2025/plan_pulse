-- Tests for supabase/calendar_events.sql. Run the WHOLE file in the Supabase SQL editor after calendar_events.sql.
-- One transaction ending with ROLLBACK: the test users and everything they make are discarded.
-- Success: the last result is "All calendar event checks passed". Failure: it stops at the first "FAIL ..." error.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000c1', 'authenticated', 'authenticated', 'events-test-a@example.invalid', '{"display_name":"Event A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-0000000000d1', 'authenticated', 'authenticated', 'events-test-b@example.invalid', '{"display_name":"Event B"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000c1","role":"authenticated"}', true);

-- E1: the kinds of event: timed, all-day, several days, yearly, with a built-in category and a reminder
do $t$ declare a bigint; c bigint; begin
  insert into public.calendar_events (title, starts_on, ends_on, start_time, end_time, category_id, location, remind_min)
    values ('Statistics lecture', current_date, current_date, '10:30', '12:30', 1, 'Room 4', 15) returning id into a;
  insert into public.calendar_events (title, starts_on, ends_on) values ('Public holiday', current_date + 3, current_date + 3);
  insert into public.calendar_events (title, starts_on, ends_on) values ('Trip to Kumasi', current_date + 10, current_date + 13);
  insert into public.calendar_events (title, starts_on, ends_on, repeat_rule) values ('Mum''s birthday', current_date - 300, current_date - 300, 'YEARLY');
  insert into public.calendar_events (title, starts_on, ends_on, start_time, repeat_rule, repeat_until) values ('Choir', current_date, current_date, '17:00', 'WEEKLY', current_date + 60);
  insert into public.categories (name, color_code) values ('Events test', '#123456') returning id into c;
  insert into public.calendar_events (title, starts_on, ends_on, category_id) values ('Own category', current_date, current_date, c);
  if (select user_id from public.calendar_events where id = a) <> 'aaaaaaaa-0000-4000-8000-0000000000c1' then raise exception 'FAIL E1: owner is the caller'; end if;
  perform set_config('t.event', a::text, true);
  perform set_config('t.cat', c::text, true);
end $t$;

-- E2: shape rules
do $t$ declare failed boolean; begin
  failed := false; begin insert into public.calendar_events (title, starts_on, ends_on) values ('Backwards', current_date, current_date - 1); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL E2a: cannot end before it starts'; end if;
  failed := false; begin insert into public.calendar_events (title, starts_on, ends_on, end_time) values ('End only', current_date, current_date, '10:00'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL E2b: an end time needs a start time'; end if;
  failed := false; begin insert into public.calendar_events (title, starts_on, ends_on, start_time, end_time) values ('Inside out', current_date, current_date, '12:00', '11:00'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL E2c: same-day end after start'; end if;
  failed := false; begin insert into public.calendar_events (title, starts_on, ends_on, remind_min) values ('All-day reminder', current_date, current_date, 15); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL E2d: reminders only for timed events'; end if;
  failed := false; begin insert into public.calendar_events (title, starts_on, ends_on, repeat_rule) values ('Long weekly', current_date, current_date + 8, 'WEEKLY'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL E2e: a repeating event lasts under a week'; end if;
  failed := false; begin insert into public.calendar_events (title, starts_on, ends_on, repeat_until) values ('Until without repeat', current_date, current_date, current_date + 5); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL E2f: until only with a repeat'; end if;
  failed := false; begin insert into public.calendar_events (title, starts_on, ends_on) values ('   ', current_date, current_date); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL E2g: needs a title'; end if;
  failed := false; begin insert into public.calendar_events (title, starts_on, ends_on, remind_min, start_time) values ('Odd reminder', current_date, current_date, 7, '09:00'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL E2h: reminder from the list only'; end if;
end $t$;

-- E3: the owner can edit (updated_at moves) but not hand the event to someone else
do $t$ declare failed boolean := false; before timestamptz; begin
  select updated_at into before from public.calendar_events where id = current_setting('t.event')::bigint;
  perform pg_sleep(0.01);
  update public.calendar_events set title = 'Statistics lecture (moved)', start_time = '11:00', end_time = '13:00' where id = current_setting('t.event')::bigint;
  if (select title from public.calendar_events where id = current_setting('t.event')::bigint) <> 'Statistics lecture (moved)' then raise exception 'FAIL E3a: owner can edit'; end if;
  -- inside one transaction now() does not move, so updated_at is only checked to be set
  if (select updated_at from public.calendar_events where id = current_setting('t.event')::bigint) is null then raise exception 'FAIL E3b: updated_at set'; end if;
  begin update public.calendar_events set user_id = 'bbbbbbbb-0000-4000-8000-0000000000d1' where id = current_setting('t.event')::bigint; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL E3c: owner cannot be changed'; end if;
end $t$;

-- E4: user B sees, edits and deletes none of A's events, and cannot use A's own category
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
do $t$ declare failed boolean := false; n int; begin
  if exists (select 1 from public.calendar_events) then raise exception 'FAIL E4a: B sees none of A''s events'; end if;
  update public.calendar_events set title = 'Hacked' where id = current_setting('t.event')::bigint;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL E4b: B cannot edit A''s event'; end if;
  delete from public.calendar_events where id = current_setting('t.event')::bigint;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL E4c: B cannot delete A''s event'; end if;
  begin insert into public.calendar_events (title, starts_on, ends_on, category_id) values ('Sneaky', current_date, current_date, current_setting('t.cat')::bigint); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL E4d: B cannot use A''s category'; end if;
  insert into public.calendar_events (title, starts_on, ends_on, category_id) values ('B''s own', current_date, current_date, 2);
end $t$;

-- E5: A can delete its own event
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
do $t$ begin
  delete from public.calendar_events where id = current_setting('t.event')::bigint;
  if exists (select 1 from public.calendar_events where id = current_setting('t.event')::bigint) then raise exception 'FAIL E5: owner can delete'; end if;
end $t$;

-- E6: signed-out visitors get nothing
reset role;
set local role anon;
do $t$ declare failed boolean := false; begin
  begin perform 1 from public.calendar_events limit 1; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL E6: anon cannot read events'; end if;
end $t$;

reset role;
select 'All calendar event checks passed' as result;
rollback;
