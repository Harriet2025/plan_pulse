-- Tests for supabase/vision_board.sql. Run the WHOLE file in the Supabase SQL editor after vision_board.sql.
-- One transaction ending with ROLLBACK: the test users and everything they make are discarded.
-- Success: the last result is "All vision board checks passed". Failure: it stops at the first "FAIL ..." error.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000e1', 'authenticated', 'authenticated', 'vis-test-a@example.invalid', '{"display_name":"Vis A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-0000000000e2', 'authenticated', 'authenticated', 'vis-test-b@example.invalid', '{"display_name":"Vis B"}', now(), now());

set local role authenticated;

-- B makes a private area and pins something, for the "not yours" checks
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000e2","role":"authenticated"}', true);
do $t$ declare c bigint; v bigint; begin
  insert into public.categories (name, color_code) values ('B only', '#123456') returning id into c;
  insert into public.vision_items (year, kind, body) values (2027, 'words', 'B dream') returning id into v;
  perform set_config('t.bcat', c::text, true);
  perform set_config('t.bv', v::text, true);
end $t$;

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated"}', true);

-- V1: pin words, a photo and a theme; a built-in area is allowed
do $t$ declare c bigint; n int; begin
  select id into c from public.categories where user_id is null order by id limit 1;
  insert into public.vision_items (year, kind, body, category_id) values (2027, 'words', 'Graduate with a first class', c);
  insert into public.vision_items (year, kind, path, body) values (2027, 'photo', 'aaaaaaaa-0000-4000-8000-0000000000e1/v1.jpg', 'Graduation day');
  insert into public.vision_items (year, kind, body) values (2027, 'theme', 'Discipline');
  select count(*) into n from public.vision_items;
  if n <> 3 then raise exception 'FAIL V1: A sees only their own 3 items (%)', n; end if;
end $t$;

-- V2: shape rules
do $t$ declare failed boolean; begin
  failed := false; begin insert into public.vision_items (year, kind) values (2027, 'photo'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL V2a: a photo needs a file'; end if;
  failed := false; begin insert into public.vision_items (year, kind, body) values (2027, 'words', '   '); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL V2b: words cannot be empty'; end if;
  failed := false; begin insert into public.vision_items (year, kind, body) values (2027, 'theme', 'Courage'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL V2c: one word of the year per year'; end if;
  insert into public.vision_items (year, kind, body) values (2028, 'theme', 'Courage');   -- another year is fine
  failed := false; begin insert into public.vision_items (year, kind, body) values (1999, 'words', 'Too early'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL V2d: the year must be sensible'; end if;
end $t$;

-- V3: ownership: not B's folder, not B's area, not B's items
do $t$ declare failed boolean; n int; begin
  failed := false; begin insert into public.vision_items (year, kind, path) values (2027, 'photo', 'bbbbbbbb-0000-4000-8000-0000000000e2/x.jpg'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL V3a: a photo must be in your own folder'; end if;
  failed := false; begin insert into public.vision_items (year, kind, body, category_id) values (2027, 'words', 'x', current_setting('t.bcat')::bigint); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL V3b: someone else''s area is refused'; end if;
  update public.vision_items set body = 'mine now' where id = current_setting('t.bv')::bigint;
  delete from public.vision_items where id = current_setting('t.bv')::bigint;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL V3c: cannot delete B''s item'; end if;
  failed := false; begin update public.vision_items set user_id = 'bbbbbbbb-0000-4000-8000-0000000000e2'; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL V3d: cannot change the owner'; end if;
  failed := false; begin update public.vision_items set path = 'aaaaaaaa-0000-4000-8000-0000000000e1/other.jpg'; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL V3e: a photo''s file cannot be swapped'; end if;
end $t$;

-- V4: anon sees nothing
reset role;
set local role anon;
do $t$ declare failed boolean := false; begin
  begin perform 1 from public.vision_items; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL V4: anon cannot read the vision board'; end if;
end $t$;

-- V5: B's item is untouched; deleting an area keeps the item
reset role;
do $t$ begin
  if (select body from public.vision_items where id = current_setting('t.bv')::bigint) <> 'B dream' then raise exception 'FAIL V5a: B''s item was changed by A'; end if;
  perform set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000e2","role":"authenticated"}', true);
end $t$;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000e2","role":"authenticated"}', true);
do $t$ begin
  update public.vision_items set category_id = current_setting('t.bcat')::bigint where id = current_setting('t.bv')::bigint;
  perform public.delete_category(current_setting('t.bcat')::bigint);
  if (select category_id from public.vision_items where id = current_setting('t.bv')::bigint) is not null then raise exception 'FAIL V5b: area cleared when deleted'; end if;
end $t$;

reset role;
select 'All vision board checks passed' as result;
rollback;
