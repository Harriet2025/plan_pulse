-- Tests for supabase/memories_areas.sql. Run the WHOLE file in the Supabase SQL editor after memories_areas.sql.
-- One transaction ending with ROLLBACK: the test users and everything they make are discarded.
-- Success: the last result is "All memories and areas checks passed". Failure: it stops at the first "FAIL ..." error.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000f1', 'authenticated', 'authenticated', 'mem-test-a@example.invalid', '{"display_name":"Mem A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-0000000000f2', 'authenticated', 'authenticated', 'mem-test-b@example.invalid', '{"display_name":"Mem B"}', now(), now());

set local role authenticated;

-- B makes a private area and an event, for the "not yours" checks
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000f2","role":"authenticated"}', true);
do $t$ declare c bigint; e bigint; begin
  insert into public.categories (name, color_code) values ('B only', '#123456') returning id into c;
  insert into public.calendar_events (title, starts_on, ends_on) values ('B party', current_date, current_date) returning id into e;
  perform set_config('t.bcat', c::text, true);
  perform set_config('t.bev', e::text, true);
end $t$;

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000f1","role":"authenticated"}', true);

-- M1: several areas on one plan; repeats dropped; category_id is the first
do $t$ declare a bigint[]; p bigint; r record; begin
  select array_agg(id order by id) into a from (select id from public.categories where user_id is null order by id limit 6) s;
  if cardinality(a) < 6 then raise exception 'FAIL M1: needs 6 built-in areas'; end if;
  perform set_config('t.a', a::text, true);
  insert into public.day_plans (title, plan_date, area_ids) values ('Build the app', current_date, array[a[2], a[1], a[2]]) returning id into p;
  perform set_config('t.p', p::text, true);
  select area_ids, category_id into r from public.day_plans where id = p;
  if r.area_ids <> array[a[2], a[1]] then raise exception 'FAIL M1a: areas kept in order without repeats (%)', r.area_ids; end if;
  if r.category_id <> a[2] then raise exception 'FAIL M1b: category_id is the first area'; end if;
end $t$;

-- M2: an older app that only sets category_id still works
do $t$ declare a bigint[] := current_setting('t.a')::bigint[]; p bigint := current_setting('t.p')::bigint; q bigint; r record; begin
  update public.day_plans set category_id = a[3] where id = p;
  select area_ids into r from public.day_plans where id = p;
  if r.area_ids <> array[a[3]] then raise exception 'FAIL M2a: setting category_id sets the areas (%)', r.area_ids; end if;
  insert into public.day_plans (title, plan_date, category_id) values ('Old app plan', current_date, a[4]) returning id into q;
  if (select area_ids from public.day_plans where id = q) <> array[a[4]] then raise exception 'FAIL M2b: an old-style insert gets its area'; end if;
  update public.day_plans set area_ids = '{}' where id = p;
  select area_ids, category_id into r from public.day_plans where id = p;
  if r.area_ids <> '{}' or r.category_id is not null then raise exception 'FAIL M2c: clearing the areas clears category_id'; end if;
end $t$;

-- M3: limits and ownership
do $t$ declare a bigint[] := current_setting('t.a')::bigint[]; p bigint := current_setting('t.p')::bigint; failed boolean := false; begin
  begin update public.day_plans set area_ids = a where id = p; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M3a: up to 5 areas'; end if;
  failed := false;
  begin update public.day_plans set area_ids = array[current_setting('t.bcat')::bigint] where id = p; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M3b: not someone else''s area'; end if;
end $t$;

-- M4: deleting your own area takes it off your plans
do $t$ declare a bigint[] := current_setting('t.a')::bigint[]; p bigint := current_setting('t.p')::bigint; c bigint; r record; begin
  insert into public.categories (name, color_code) values ('Tech test', '#2563EB') returning id into c;
  update public.day_plans set area_ids = array[c, a[1]] where id = p;
  delete from public.categories where id = c;
  select area_ids, category_id into r from public.day_plans where id = p;
  if r.area_ids <> array[a[1]] or r.category_id <> a[1] then raise exception 'FAIL M4a: a deleted first area leaves the plan, the rest stay (%)', r.area_ids; end if;
  insert into public.categories (name, color_code) values ('Tech test 2', '#2563EB') returning id into c;
  update public.day_plans set area_ids = array[a[1], c, a[2]] where id = p;
  delete from public.categories where id = c;
  select area_ids, category_id into r from public.day_plans where id = p;
  if r.area_ids <> array[a[1], a[2]] or r.category_id <> a[1] then raise exception 'FAIL M4b: a deleted middle area leaves the plan (%)', r.area_ids; end if;
end $t$;

-- M5: photos on your own events only
do $t$ declare e bigint; failed boolean := false; begin
  insert into public.calendar_events (title, starts_on, ends_on) values ('Graduation', current_date, current_date) returning id into e;
  perform set_config('t.ev', e::text, true);
  insert into public.event_photos (event_id, path, caption) values (e, 'aaaaaaaa-0000-4000-8000-0000000000f1/grad1.jpg', 'With the family');
  begin insert into public.event_photos (event_id, path) values (e, 'bbbbbbbb-0000-4000-8000-0000000000f2/x.jpg'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M5a: a photo path is in your own folder'; end if;
  failed := false;
  begin insert into public.event_photos (event_id, path) values (current_setting('t.bev')::bigint, 'aaaaaaaa-0000-4000-8000-0000000000f1/y.jpg'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M5b: not on someone else''s event'; end if;
  failed := false;
  begin insert into public.event_photos (event_id, path) values (e, 'aaaaaaaa-0000-4000-8000-0000000000f1/../z.jpg'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M5c: odd file names refused'; end if;
  update public.event_photos set caption = 'Graduation day' where event_id = e;
end $t$;

-- M6: B sees and changes none of A's photos; deleting the event deletes its photos
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000f2","role":"authenticated"}', true);
do $t$ declare n int; begin
  select count(*) into n from public.event_photos; if n <> 0 then raise exception 'FAIL M6a: B sees none of A''s photos'; end if;
  delete from public.event_photos;
end $t$;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000f1","role":"authenticated"}', true);
do $t$ declare n int; begin
  select count(*) into n from public.event_photos; if n <> 1 then raise exception 'FAIL M6b: B cannot delete A''s photos'; end if;
  delete from public.calendar_events where id = current_setting('t.ev')::bigint;
  select count(*) into n from public.event_photos; if n <> 0 then raise exception 'FAIL M6c: photos go with their event'; end if;
end $t$;

-- M7: signed-out visitors get nothing
reset role;
set local role anon;
do $t$ declare failed boolean := false; begin
  begin perform 1 from public.event_photos limit 1; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M7: anon cannot read event_photos'; end if;
end $t$;

-- M8: the bucket and the rename
reset role;
do $t$ begin
  if not exists (select 1 from storage.buckets where id = 'memories' and not public) then raise exception 'FAIL M8a: a private memories bucket'; end if;
  if not exists (select 1 from public.categories where user_id is null and name = 'Spiritual') then raise exception 'FAIL M8b: Spiritual is a built-in area'; end if;
  if exists (select 1 from public.categories where user_id is null and name = 'Church') then raise exception 'FAIL M8c: Church is renamed'; end if;
end $t$;

select 'All memories and areas checks passed' as result;
rollback;
