-- Tests for supabase/dashboards.sql. Run the WHOLE file in the Supabase SQL editor after dashboards.sql.
-- One transaction ending with ROLLBACK: the test users and everything they make are discarded.
-- Success: the last result is "All dashboard database checks passed". Failure: it stops at the first "FAIL ..." error.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000e1', 'authenticated', 'authenticated', 'boards-test-a@example.invalid', '{"display_name":"Board A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-0000000000e2', 'authenticated', 'authenticated', 'boards-test-b@example.invalid', '{"display_name":"Board B"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated"}', true);

-- B1: the main board, an area board on a built-in category, and the shape rules
do $t$ declare cat bigint; own bigint; b bigint; failed boolean := false; begin
  select id into cat from public.categories where user_id is null order by id limit 1;
  if cat is null then raise exception 'FAIL B1: no built-in category to test with'; end if;
  perform set_config('t.cat', cat::text, true);
  insert into public.dashboards (board, cover) values ('home', 'preset:forest');
  insert into public.dashboards (board, category_id, cover) values ('area', cat, 'preset:sky') returning id into b;
  perform set_config('t.b', b::text, true);
  begin insert into public.dashboards (board) values ('home'); exception when unique_violation then failed := true; end;
  if not failed then raise exception 'FAIL B1a: one main board each'; end if;
  failed := false;
  begin insert into public.dashboards (board, category_id) values ('area', cat); exception when unique_violation then failed := true; end;
  if not failed then raise exception 'FAIL B1b: one board per area'; end if;
  failed := false;
  begin insert into public.dashboards (board) values ('area'); exception when check_violation then failed := true; end;
  if not failed then raise exception 'FAIL B1c: an area board needs its area'; end if;
  failed := false;
  begin insert into public.dashboards (board, category_id) values ('money', cat); exception when check_violation then failed := true; end;
  if not failed then raise exception 'FAIL B1d: only area boards have an area'; end if;
  failed := false;
  begin update public.dashboards set cover_y = 101 where id = b; exception when check_violation then failed := true; end;
  if not failed then raise exception 'FAIL B1e: cover_y stays 0-100'; end if;
  update public.dashboards set cover = 'photo:aaaaaaaa-0000-4000-8000-0000000000e1/x.jpg', cover_y = 30 where id = b;
  failed := false;
  begin update public.dashboards set user_id = 'bbbbbbbb-0000-4000-8000-0000000000e2' where id = b; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'FAIL B1f: a board cannot be given to someone else'; end if;
end $t$;

-- B2: quick notes, and a plan tagged with an area
do $t$ declare cat bigint := current_setting('t.cat')::bigint; n bigint; p bigint; failed boolean := false; begin
  insert into public.quick_notes (body) values ('Buy printer ink') returning id into n;
  insert into public.quick_notes (category_id, body) values (cat, 'Library at 4');
  update public.quick_notes set done = true where id = n;
  begin insert into public.quick_notes (body) values ('   '); exception when check_violation then failed := true; end;
  if not failed then raise exception 'FAIL B2a: an empty note is refused'; end if;
  insert into public.day_plans (title, plan_date, category_id) values ('Library: revise', current_date, cat) returning id into p;
  perform set_config('t.p', p::text, true);
  if (select category_id from public.day_plans where id = p) <> cat then raise exception 'FAIL B2b: a plan keeps its area'; end if;
end $t$;

-- B3: someone else's category cannot be used
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000e2","role":"authenticated"}', true);
do $t$ declare c bigint; begin
  insert into public.categories (name, color_code) values ('B private', '#123456') returning id into c;
  perform set_config('t.bcat', c::text, true);
end $t$;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
do $t$ declare c bigint := current_setting('t.bcat')::bigint; failed boolean := false; begin
  begin insert into public.dashboards (board, category_id) values ('area', c); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL B3a: no board on another user''s category'; end if;
  failed := false;
  begin insert into public.quick_notes (category_id, body) values (c, 'x'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL B3b: no note on another user''s category'; end if;
end $t$;

-- B4: another user sees and changes nothing of A's
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000e2","role":"authenticated"}', true);
do $t$ declare n int; begin
  select count(*) into n from public.dashboards; if n <> 0 then raise exception 'FAIL B4a: B sees no boards of A'; end if;
  select count(*) into n from public.quick_notes; if n <> 0 then raise exception 'FAIL B4b: B sees no notes of A'; end if;
  update public.dashboards set cover = 'preset:night' where id = current_setting('t.b')::bigint;
  delete from public.quick_notes;
end $t$;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
do $t$ declare n int; begin
  if (select cover from public.dashboards where id = current_setting('t.b')::bigint) <> 'photo:aaaaaaaa-0000-4000-8000-0000000000e1/x.jpg' then raise exception 'FAIL B4c: B cannot change A''s cover'; end if;
  select count(*) into n from public.quick_notes; if n <> 2 then raise exception 'FAIL B4d: B cannot delete A''s notes'; end if;
end $t$;

-- B5: removing a board; the 300-note limit (users can't make enough categories to reach 30 boards, so that cap is a backstop)
do $t$ declare failed boolean := false; begin
  delete from public.dashboards where id = current_setting('t.b')::bigint;
  if exists (select 1 from public.dashboards where id = current_setting('t.b')::bigint) then raise exception 'FAIL B5a: a board can be removed'; end if;
  insert into public.quick_notes (body) select 'Note ' || i from generate_series(1, 298) i;
  begin insert into public.quick_notes (body) values ('One too many'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL B5b: up to 300 notes'; end if;
end $t$;

-- B6: cover photos: only in your own folder
do $t$ declare failed boolean := false; begin
  begin insert into storage.objects (bucket_id, name, owner_id) values ('covers', 'bbbbbbbb-0000-4000-8000-0000000000e2/y.jpg', 'aaaaaaaa-0000-4000-8000-0000000000e1'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL B6b: no upload into another user''s folder'; end if;
end $t$;

-- B7: signed-out visitors get nothing
reset role;
set local role anon;
do $t$ declare failed boolean := false; begin
  begin perform 1 from public.dashboards limit 1; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL B7a: anon cannot read dashboards'; end if;
  failed := false;
  begin perform 1 from public.quick_notes limit 1; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL B7b: anon cannot read quick_notes'; end if;
end $t$;

reset role;
do $t$ begin
  if not exists (select 1 from storage.buckets where id = 'covers' and not public) then raise exception 'FAIL B6a: a private covers bucket'; end if;
end $t$;
select 'All dashboard database checks passed' as result;
rollback;
