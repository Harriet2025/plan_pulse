-- Tests for supabase/vision_board_2.sql. Run the WHOLE file in the Supabase SQL editor after vision_board_2.sql.
-- One transaction ending with ROLLBACK: the test users and everything they make are discarded.
-- Success: the last result is "All vision board part 2 checks passed". Failure: it stops at the first "FAIL ..." error.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000d1', 'authenticated', 'authenticated', 'vis2-test-a@example.invalid', '{"display_name":"Vis2 A"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000d1","role":"authenticated"}', true);

-- W1: an area photo per area per year, a quote and a letter per year
do $t$ declare c bigint[]; failed boolean; begin
  select array_agg(id order by id) into c from (select id from public.categories where user_id is null order by id limit 2) s;
  insert into public.vision_items (year, kind, path, category_id) values (2027, 'area', 'aaaaaaaa-0000-4000-8000-0000000000d1/a1.jpg', c[1]);
  insert into public.vision_items (year, kind, path, category_id) values (2027, 'area', 'aaaaaaaa-0000-4000-8000-0000000000d1/a2.jpg', c[2]);
  failed := false; begin insert into public.vision_items (year, kind, path, category_id) values (2027, 'area', 'aaaaaaaa-0000-4000-8000-0000000000d1/a3.jpg', c[1]); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL W1a: one photo per area per year'; end if;
  failed := false; begin insert into public.vision_items (year, kind, path) values (2027, 'area', 'aaaaaaaa-0000-4000-8000-0000000000d1/a4.jpg'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL W1b: an area photo names its area'; end if;
  insert into public.vision_items (year, kind, body) values (2027, 'quote', 'Dream big.');
  failed := false; begin insert into public.vision_items (year, kind, body) values (2027, 'quote', 'Again'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL W1c: one quote per year'; end if;
  insert into public.vision_items (year, kind, body) values (2027, 'letter', repeat('Dear me. ', 400));
  failed := false; begin insert into public.vision_items (year, kind, body) values (2028, 'letter', repeat('x', 4001)); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL W1d: a letter is at most 4000 characters'; end if;
  failed := false; begin insert into public.vision_items (year, kind, body) values (2027, 'words', repeat('x', 301)); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL W1e: words keep the 300 limit'; end if;
  failed := false; begin insert into public.vision_items (year, kind, body) values (2027, 'unknown', 'x'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL W1f: unknown kinds are refused'; end if;
  failed := false; begin insert into public.vision_items (year, kind, path, category_id) values (2027, 'area', 'bbbbbbbb-0000-4000-8000-0000000000e2/x.jpg', c[2]); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL W1g: an area photo must be in your own folder'; end if;
end $t$;

-- W2: the old kinds still work
do $t$ begin
  insert into public.vision_items (year, kind, body) values (2027, 'words', 'Graduate');
  insert into public.vision_items (year, kind, path) values (2027, 'photo', 'aaaaaaaa-0000-4000-8000-0000000000d1/p.jpg');
  if (select count(*) from public.vision_items) <> 6 then raise exception 'FAIL W2: six items'; end if;
end $t$;

-- W3: a project's folder look
do $t$ declare g bigint; failed boolean; begin
  insert into public.goals (title, timeframe, kind) values ('Build an AI agent', 'MONTHLY', 'project') returning id into g;
  update public.goals set folder_color = 3, folder_icon = '🤖' where id = g;
  if (select folder_color from public.goals where id = g) <> 3 then raise exception 'FAIL W3a: folder colour saved'; end if;
  failed := false; begin update public.goals set folder_color = 9 where id = g; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL W3b: only 8 folder colours'; end if;
end $t$;

reset role;
select 'All vision board part 2 checks passed' as result;
rollback;
