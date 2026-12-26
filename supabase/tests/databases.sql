-- Tests for supabase/databases.sql (part 17). Run in the SQL editor after the migration; everything rolls back.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000a9', 'authenticated', 'authenticated', 'db-test-a@example.invalid', '{"display_name":"DB A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-0000000000b9', 'authenticated', 'authenticated', 'db-test-b@example.invalid', '{"display_name":"DB B"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a9","role":"authenticated"}', true);

-- D1: a database with properties, and rows
do $t$ declare d bigint; r bigint; begin
  insert into public.user_dbs (name, icon, properties) values ('  Reading list ', '📚',
    '[{"id":"p1","name":"Status","type":"select","options":[{"id":"o1","name":"To read","color":"gray"}]},{"id":"p2","name":"Rating","type":"rating"}]')
    returning id into d;
  if (select name from public.user_dbs where id = d) <> 'Reading list' then raise exception 'FAIL D1a: name trimmed'; end if;
  insert into public.user_db_rows (db_id, title, cells) values (d, '  Atomic Habits ', '{"p1":"o1","p2":4}') returning id into r;
  if (select title from public.user_db_rows where id = r) <> 'Atomic Habits' then raise exception 'FAIL D1b: title trimmed'; end if;
  if (select cells->>'p2' from public.user_db_rows where id = r) <> '4' then raise exception 'FAIL D1c: values kept'; end if;
  perform set_config('t.db', d::text, true); perform set_config('t.row', r::text, true);
end $t$;

-- D2: shape and size rules
do $t$ declare failed boolean; d bigint := current_setting('t.db')::bigint; begin
  failed := false; begin insert into public.user_dbs (name) values ('  '); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D2a: a name is needed'; end if;
  failed := false; begin insert into public.user_dbs (name, properties) values ('x', '{"not":"a list"}'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D2b: properties are a list'; end if;
  failed := false; begin insert into public.user_dbs (name, properties) values ('x', (select jsonb_agg(jsonb_build_object('id', 'p' || i, 'name', 'P' || i, 'type', 'text')) from generate_series(1, 31) i)); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D2c: at most 30 properties'; end if;
  failed := false; begin insert into public.user_db_rows (db_id, cells) values (d, '[1,2]'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D2d: values are an object'; end if;
  failed := false; begin insert into public.user_db_rows (db_id, cells) values (d, jsonb_build_object('p1', repeat('x', 30000))); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D2e: values are bounded'; end if;
end $t$;

-- D3: another person can't see, change, add to or move rows into A's database
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000b9","role":"authenticated"}', true);
do $t$ declare failed boolean := false; mine bigint; begin
  if (select count(*) from public.user_dbs) + (select count(*) from public.user_db_rows) <> 0 then raise exception 'FAIL D3a: B sees A''s data'; end if;
  update public.user_dbs set name = 'Mine' where id = current_setting('t.db')::bigint;
  update public.user_db_rows set title = 'Mine' where id = current_setting('t.row')::bigint;
  delete from public.user_db_rows where id = current_setting('t.row')::bigint;
  begin insert into public.user_db_rows (db_id, title) values (current_setting('t.db')::bigint, 'Sneaky'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D3b: B added a row to A''s database'; end if;
  insert into public.user_dbs (name) values ('B list') returning id into mine;
  perform set_config('t.bdb', mine::text, true);
end $t$;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a9","role":"authenticated"}', true);
do $t$ declare failed boolean := false; begin
  if (select name from public.user_dbs where id = current_setting('t.db')::bigint) <> 'Reading list' then raise exception 'FAIL D3c: B renamed A''s database'; end if;
  if (select title from public.user_db_rows where id = current_setting('t.row')::bigint) <> 'Atomic Habits' then raise exception 'FAIL D3d: B changed A''s row'; end if;
  -- A row can't be moved to another database, even by its owner (and B's isn't A's anyway)
  begin update public.user_db_rows set db_id = current_setting('t.bdb')::bigint where id = current_setting('t.row')::bigint; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D3e: a row moved database'; end if;
end $t$;

-- D4: deleting a database deletes its rows
do $t$ begin
  delete from public.user_dbs where id = current_setting('t.db')::bigint;
  if exists (select 1 from public.user_db_rows where id = current_setting('t.row')::bigint) then raise exception 'FAIL D4: rows go with their database'; end if;
end $t$;

-- D5: at most 50 databases each
do $t$ declare failed boolean := false; begin
  begin insert into public.user_dbs (name) select 'DB ' || i from generate_series(1, 51) i;
  exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D5: more than 50 databases'; end if;
end $t$;

-- D6: anonymous visitors are refused
reset role;
set local role anon;
do $t$ declare failed boolean := false; begin
  begin perform 1 from public.user_db_rows limit 1; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL D6: anon cannot read rows'; end if;
end $t$;

reset role;
select 'All database checks passed' as result;
rollback;
