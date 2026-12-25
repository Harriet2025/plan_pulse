-- Security and behaviour tests for supabase/pages.sql. Run the WHOLE file in the Supabase SQL editor after pages.sql.
-- It runs in one transaction that ends with ROLLBACK: the two test users and everything they make are discarded.
-- Success: the last result is "All Pages database checks passed". Failure: it stops at the first "FAIL ..." error,
-- which names the check (and the transaction is discarded the same way).
--
-- Two test users, A and B, act through the same role the app uses ("authenticated"), with their own sign-in claims.

begin;

-- ---------------------------------------------------------------------------------------------------------------
-- Setup (as the database owner): two users, and a goal, a task and a day plan for each
-- ---------------------------------------------------------------------------------------------------------------
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'authenticated', 'authenticated', 'pages-test-a@example.invalid', '{"display_name":"Test A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-00000000000b', 'authenticated', 'authenticated', 'pages-test-b@example.invalid', '{"display_name":"Test B"}', now(), now());

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
insert into public.goals (id, user_id, title) values (900000001, 'aaaaaaaa-0000-4000-8000-00000000000a', 'A goal');
insert into public.sub_plans (id, goal_id, task_description) values (900000011, 900000001, 'A task');
insert into public.day_plans (id, user_id, title, plan_date) values (900000021, 'aaaaaaaa-0000-4000-8000-00000000000a', 'A plan', '2026-11-11');
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
insert into public.goals (id, user_id, title) values (900000002, 'bbbbbbbb-0000-4000-8000-00000000000b', 'B goal');
insert into public.sub_plans (id, goal_id, task_description) values (900000012, 900000002, 'B task');
insert into public.day_plans (id, user_id, title, plan_date) values (900000022, 'bbbbbbbb-0000-4000-8000-00000000000b', 'B plan', '2026-11-11');

-- ---------------------------------------------------------------------------------------------------------------
-- As B: one page of B's own
-- ---------------------------------------------------------------------------------------------------------------
set local role authenticated;
do $t$ declare v bigint; begin
  insert into public.pages (title, blocks) values ('B secret plans', '[{"id":"b1","type":"p","text":"Catering for B"}]') returning id into v;
  perform set_config('t.b_page', v::text, true);
end $t$;

-- ---------------------------------------------------------------------------------------------------------------
-- As A: pages, ownership, grants, loops, depth, versions
-- ---------------------------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $t$ declare r bigint; c bigint; owner uuid; begin
  insert into public.pages (title, blocks) values ('Catering launch', '[{"id":"a1","type":"p","text":"Menu ready by **Friday**"}]') returning id, user_id into r, owner;
  if owner <> 'aaaaaaaa-0000-4000-8000-00000000000a' then raise exception 'FAIL P1: a new page belongs to its creator'; end if;
  insert into public.pages (parent_id, title) values (r, 'Recipes') returning id into c;
  perform set_config('t.a_root', r::text, true);
  perform set_config('t.a_child', c::text, true);
end $t$;

do $t$ declare failed boolean := false; begin
  begin insert into public.pages (user_id, title) values ('bbbbbbbb-0000-4000-8000-00000000000b', 'Forged'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P2: a page cannot be created for someone else'; end if;
end $t$;

do $t$ declare failed boolean := false; begin
  begin insert into public.pages (parent_id, title) values (current_setting('t.b_page')::bigint, 'Inside B'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P3: a page cannot be put inside someone else''s page'; end if;
end $t$;

do $t$ declare failed boolean := false; begin
  begin update public.pages set deleted_at = now() where id = current_setting('t.a_root')::bigint; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P4: deleted_at can only be set by trash_page()'; end if;
  failed := false;
  begin update public.pages set version = 99 where id = current_setting('t.a_root')::bigint; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P5: version can only be set by the database'; end if;
  failed := false;
  begin delete from public.pages where id = current_setting('t.a_root')::bigint; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P6: pages cannot be deleted directly'; end if;
end $t$;

do $t$ declare failed boolean := false; begin
  begin perform public.move_page(current_setting('t.a_root')::bigint, current_setting('t.a_child')::bigint, 1); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P7: a page cannot be moved inside its own sub-page'; end if;
  failed := false;
  begin update public.pages set parent_id = id where id = current_setting('t.a_root')::bigint; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P8: a page cannot be its own parent'; end if;
end $t$;

do $t$ declare p bigint := null; i integer; failed boolean := false; begin
  for i in 1..12 loop
    insert into public.pages (parent_id, title) values (p, 'Level ' || i) returning id into p;
  end loop;
  begin insert into public.pages (parent_id, title) values (p, 'Level 13'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL P9: pages nest at most 12 levels'; end if;
end $t$;

do $t$ declare v1 integer; v2 integer; v3 integer; n integer; begin
  select version into v1 from public.pages where id = current_setting('t.a_root')::bigint;
  update public.pages set position = 5 where id = current_setting('t.a_root')::bigint;
  select version into v2 from public.pages where id = current_setting('t.a_root')::bigint;
  if v2 <> v1 then raise exception 'FAIL V1: moving a page does not change its content version'; end if;
  update public.pages set title = 'Catering launch 2026' where id = current_setting('t.a_root')::bigint and version = v1;
  select version into v3 from public.pages where id = current_setting('t.a_root')::bigint;
  if v3 <> v1 + 1 then raise exception 'FAIL V2: a content change increases the version'; end if;
  -- A save from a second device that started from the old version changes nothing
  update public.pages set title = 'Stale copy' where id = current_setting('t.a_root')::bigint and version = v1;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL V3: a save based on an old version is refused'; end if;
  -- The first edit kept the old content as a version
  select count(*) into n from public.page_versions where page_id = current_setting('t.a_root')::bigint and reason = 'autosave' and title = 'Catering launch';
  if n <> 1 then raise exception 'FAIL V4: the first edit keeps the old content as a version'; end if;
  update public.pages set title = 'Catering launch 2027' where id = current_setting('t.a_root')::bigint;
  select count(*) into n from public.page_versions where page_id = current_setting('t.a_root')::bigint;
  if n <> 1 then raise exception 'FAIL V5: at most one automatic version every 10 minutes'; end if;
end $t$;

do $t$ declare failed boolean := false; begin
  begin insert into public.page_versions (page_id, user_id, title, blocks, reason)
        values (current_setting('t.a_root')::bigint, 'aaaaaaaa-0000-4000-8000-00000000000a', 'x', '[]', 'autosave');
  exception when others then failed := true; end;
  if not failed then raise exception 'FAIL V6: versions are written only by the database'; end if;
  failed := false;
  begin insert into public.page_refs (page_id, ref_type, ref_id, user_id)
        values (current_setting('t.a_root')::bigint, 'goal', '900000002', 'aaaaaaaa-0000-4000-8000-00000000000a');
  exception when others then failed := true; end;
  if not failed then raise exception 'FAIL L1: links are written only by the database'; end if;
end $t$;

do $t$ declare v bigint; nv integer; t text; n integer; begin
  select id into v from public.page_versions where page_id = current_setting('t.a_root')::bigint order by saved_at, id limit 1;
  nv := public.restore_page_version(v);
  select title into t from public.pages where id = current_setting('t.a_root')::bigint;
  if t <> 'Catering launch' then raise exception 'FAIL V7: restoring a version brings back its content'; end if;
  select count(*) into n from public.page_versions where page_id = current_setting('t.a_root')::bigint and reason = 'before-restore' and title = 'Catering launch 2027';
  if n <> 1 then raise exception 'FAIL V8: the content before a restore is kept, so the restore can be undone'; end if;
end $t$;

-- ---------------------------------------------------------------------------------------------------------------
-- Links: only targets that exist and belong to the page's owner are stored
-- ---------------------------------------------------------------------------------------------------------------
do $t$ declare p bigint; n integer; begin
  insert into public.pages (title, blocks) values ('Links', jsonb_build_array(
    jsonb_build_object('id', 'l1', 'type', 'p', 'text',
      'Mine: [[goal:900000001]] [[task:900000011]] [[plan:900000021]] [[day:2026-11-11]] [[page:' || current_setting('t.a_child') || ']] ' ||
      'Not mine: [[goal:900000002]] [[task:900000012]] [[plan:900000022]] [[page:' || current_setting('t.b_page') || ']] ' ||
      'Not real: [[goal:123456789012]] [[day:2026-02-30]] [[day:1066-10-14]]'),
    jsonb_build_object('id', 'l2', 'type', 'tasks', 'goal_id', '900000002'),
    jsonb_build_object('id', 'l3', 'type', 'goal', 'goal_id', '900000001')
  )) returning id into p;
  perform set_config('t.a_links', p::text, true);
  select count(*) into n from public.page_refs where page_id = p;
  if n <> 5 then raise exception 'FAIL L2: expected 5 stored links (own goal, task, plan, day, page), got %', n; end if;
  if exists (select 1 from public.page_refs where page_id = p and ref_id in ('900000002', '900000012', '900000022', current_setting('t.b_page'), '2026-02-30')) then
    raise exception 'FAIL L3: links to someone else''s records, or to things that do not exist, are not stored';
  end if;
  select count(*) into n from public.pages_linking_to('goal', '900000001');
  if n <> 1 then raise exception 'FAIL L4: the goal lists the page that links to it'; end if;
  select count(*) into n from public.page_backlinks(current_setting('t.a_child')::bigint);
  if n <> 1 then raise exception 'FAIL L5: the linked page shows its backlink'; end if;
end $t$;

do $t$ declare n integer; begin
  select count(*) into n from public.search_pages('caterin');
  if n < 1 then raise exception 'FAIL S1: search finds your page by the start of a word'; end if;
  if exists (select 1 from public.search_pages('catering') where id = current_setting('t.b_page')::bigint) then
    raise exception 'FAIL S2: search never returns someone else''s page';
  end if;
end $t$;

-- ---------------------------------------------------------------------------------------------------------------
-- As B: nothing of A's can be seen, changed or inferred
-- ---------------------------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);

do $t$ declare n integer; failed boolean := false; begin
  select count(*) into n from public.pages where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a';
  if n <> 0 then raise exception 'FAIL X1: B cannot see A''s pages'; end if;
  select count(*) into n from public.page_refs where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a';
  if n <> 0 then raise exception 'FAIL X2: B cannot see A''s links'; end if;
  select count(*) into n from public.page_versions where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a';
  if n <> 0 then raise exception 'FAIL X3: B cannot see A''s versions'; end if;
  update public.pages set title = 'Hacked' where id = current_setting('t.a_root')::bigint;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL X4: B cannot edit A''s page'; end if;
  select count(*) into n from public.page_backlinks(current_setting('t.a_child')::bigint);
  if n <> 0 then raise exception 'FAIL X5: B gets no backlinks for A''s page'; end if;
  select count(*) into n from public.pages_linking_to('goal', '900000001');
  if n <> 0 then raise exception 'FAIL X6: B gets no pages for A''s goal'; end if;
  select count(*) into n from public.pages_linking_to('goal', '900000002');
  if n <> 0 then raise exception 'FAIL X7: A''s mention of B''s goal was not stored, so B''s goal has no pages'; end if;
  select count(*) into n from public.search_pages('catering') s where s.id <> current_setting('t.b_page')::bigint;
  if n <> 0 then raise exception 'FAIL X8: B''s search never returns A''s pages'; end if;
  begin perform public.resolve_refs(current_setting('t.a_links')::bigint); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL X9: B cannot read the links of A''s page'; end if;
  failed := false;
  begin perform public.trash_page(current_setting('t.a_root')::bigint); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL X10: B cannot trash A''s page'; end if;
  failed := false;
  begin perform public.duplicate_page(current_setting('t.a_root')::bigint); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL X11: B cannot copy A''s page'; end if;
  failed := false;
  begin perform public.restore_page_version((select id from public.page_versions limit 1)); exception when others then failed := true; end;
  -- B sees no versions of A's, so the subquery is null and the call must fail too
  if not failed then raise exception 'FAIL X12: B cannot restore A''s versions'; end if;
end $t$;

-- ---------------------------------------------------------------------------------------------------------------
-- As A: trash and nested recovery
-- ---------------------------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $t$ declare r bigint; c1 bigint; c2 bigint; g bigint; n integer; res jsonb; pg public.pages; begin
  -- R > C1 > G, and R > C2. C2 is a favourite.
  insert into public.pages (title, blocks) values ('Recipes book', '[{"id":"r1","type":"p","text":"Family recipes"}]') returning id into r;
  insert into public.pages (parent_id, title) values (r, 'Soups') returning id into c1;
  insert into public.pages (parent_id, title) values (c1, 'Light soup') returning id into g;
  insert into public.pages (parent_id, title, is_favourite) values (r, 'Stews', true) returning id into c2;
  perform set_config('t.r', r::text, true); perform set_config('t.c1', c1::text, true);
  perform set_config('t.g', g::text, true); perform set_config('t.c2', c2::text, true);

  -- C2 is deleted on its own first, then R with what is left
  n := public.trash_page(c2);
  if n <> 1 then raise exception 'FAIL T1: deleting C2 takes only C2'; end if;
  n := public.trash_page(r);
  if n <> 3 then raise exception 'FAIL T2: deleting R takes R, C1 and G (C2 keeps its own entry), got %', n; end if;
  select * into pg from public.pages where id = c2;
  if pg.deleted_with <> c2 then raise exception 'FAIL T3: C2 keeps its own trash entry'; end if;
  if not exists (select 1 from public.page_versions where page_id = r and reason = 'before-trash') then
    raise exception 'FAIL T4: a page is kept as a version before it goes to the trash';
  end if;

  update public.pages set title = 'Edited in trash' where id = g;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL T5: pages in the trash cannot be edited'; end if;
  if exists (select 1 from public.search_pages('recipes') where id = r) then raise exception 'FAIL T6: search ignores the trash'; end if;

  -- Restoring R brings back R, C1, G in place, but not C2
  res := public.restore_page(r);
  if (res ->> 'restored')::int <> 3 or res ->> 'placement' <> 'original' then raise exception 'FAIL T7: restoring R brings back its 3 pages in place, got %', res; end if;
  if (select deleted_at from public.pages where id = c2) is null then raise exception 'FAIL T8: C2, deleted separately, stays in the trash'; end if;
  if (select parent_id from public.pages where id = g) <> c1 then raise exception 'FAIL T9: G is back under C1'; end if;

  -- C2 back in its old place, still a favourite
  res := public.restore_page(c2);
  if res ->> 'placement' <> 'original' or not (select is_favourite from public.pages where id = c2) then
    raise exception 'FAIL T10: C2 returns to its place and stays a favourite, got %', res;
  end if;
end $t$;

do $t$ declare r bigint := current_setting('t.r')::bigint; c1 bigint := current_setting('t.c1')::bigint; g bigint := current_setting('t.g')::bigint;
            res jsonb; n integer; begin
  -- Restoring a sub-page whose parent is in the trash: by default the parent comes back too
  perform public.trash_page(r);
  res := public.restore_page(g);
  if (select deleted_at from public.pages where id = r) is not null or (select deleted_at from public.pages where id = g) is not null then
    raise exception 'FAIL T11: restoring G restores its parents with it, got %', res;
  end if;

  -- ...or, when asked, just the sub-page goes to the top level
  perform public.trash_page(r);
  res := public.restore_page(g, false);
  if res ->> 'placement' <> 'top-level' or (select parent_id from public.pages where id = g) is not null
     or (select deleted_at from public.pages where id = g) is not null then
    raise exception 'FAIL T12: G alone is restored to the top level, got %', res;
  end if;
  if (select deleted_at from public.pages where id = c1) is null then raise exception 'FAIL T13: C1 stays in the trash'; end if;

  -- Deleting R's entry for good, while C2 had been deleted separately: C2 survives with its own time left
  perform public.restore_page(r);
  perform public.trash_page(current_setting('t.c2')::bigint);
  perform public.trash_page(r);
  n := public.purge_page(r);
  if n <> 2 then raise exception 'FAIL T14: deleting R for good removes R and C1, got %', n; end if;
  if not exists (select 1 from public.pages where id = current_setting('t.c2')::bigint) then
    raise exception 'FAIL T15: C2, deleted separately, is not removed with R';
  end if;
  res := public.restore_page(current_setting('t.c2')::bigint);
  if res ->> 'placement' <> 'parent-gone' then raise exception 'FAIL T16: C2 comes back at the top level, saying its parent is gone, got %', res; end if;
end $t$;

do $t$ declare failed boolean := false; p bigint; begin
  insert into public.pages (title) values ('Not in trash') returning id into p;
  begin perform public.purge_page(p); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL T17: only pages in the trash can be deleted for good'; end if;
end $t$;

-- ---------------------------------------------------------------------------------------------------------------
-- Retention (as the database owner, to set times in the past)
-- ---------------------------------------------------------------------------------------------------------------
reset role;

do $t$ declare p bigint := current_setting('t.a_root')::bigint; i integer; n integer; begin
  for i in 1..35 loop
    perform private.snapshot_page(p, 'aaaaaaaa-0000-4000-8000-00000000000a', 'v' || i, '[]', 'autosave');
  end loop;
  select count(*) into n from public.page_versions where page_id = p;
  if n <> 30 then raise exception 'FAIL R1: at most 30 versions per page, got %', n; end if;

  update public.page_versions set saved_at = now() - interval '31 days'
   where id = (select id from public.page_versions where page_id = p order by id limit 1);
end $t$;

do $t$ declare e bigint; young bigint; n integer; begin
  -- An old trash entry (35 days) holding a sub-page deleted separately 5 days ago
  insert into public.pages (user_id, title) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Old project') returning id into e;
  insert into public.pages (user_id, parent_id, title) values ('aaaaaaaa-0000-4000-8000-00000000000a', e, 'Young notes') returning id into young;
  update public.pages set deleted_at = now() - interval '5 days', deleted_with = young where id = young;
  update public.pages set deleted_at = now() - interval '35 days', deleted_with = e where id = e;
  perform set_config('t.old', e::text, true); perform set_config('t.young', young::text, true);
end $t$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $t$ declare n integer; begin
  select count(*) into n from public.page_versions where page_id = current_setting('t.a_root')::bigint;
  if n <> 29 then raise exception 'FAIL R2: a version older than 30 days is never shown, got % visible', n; end if;
  perform public.purge_my_expired_pages();
  if exists (select 1 from public.pages where id = current_setting('t.old')::bigint) then
    raise exception 'FAIL R3: trash entries older than 30 days are deleted';
  end if;
  if not exists (select 1 from public.pages where id = current_setting('t.young')::bigint and deleted_at is not null) then
    raise exception 'FAIL R4: a sub-page deleted separately keeps its own 30 days';
  end if;
end $t$;

reset role;
do $t$ begin
  if exists (select 1 from public.page_versions where saved_at < now() - interval '30 days') then
    raise exception 'FAIL R5: expired versions are deleted by the cleanup';
  end if;
end $t$;

-- ---------------------------------------------------------------------------------------------------------------
-- Signed-out visitors get nothing
-- ---------------------------------------------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $t$ declare failed boolean := false; begin
  begin perform 1 from public.pages limit 1; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL A1: signed-out visitors cannot read pages'; end if;
  failed := false;
  begin perform public.search_pages('catering'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL A2: signed-out visitors cannot search'; end if;
end $t$;
reset role;

select 'All Pages database checks passed' as result;
rollback;
