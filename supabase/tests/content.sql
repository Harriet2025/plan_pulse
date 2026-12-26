-- Tests for supabase/content.sql (part 16). Run in the SQL editor after the migration; everything rolls back.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000a8', 'authenticated', 'authenticated', 'content-test-a@example.invalid', '{"display_name":"Content A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-0000000000b8', 'authenticated', 'authenticated', 'content-test-b@example.invalid', '{"display_name":"Content B"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a8","role":"authenticated"}', true);

-- C1: an idea, trimmed, with defaults
do $t$ declare i bigint; g bigint; failed boolean := false; begin
  insert into public.content_items (title, pillar, hashtags) values ('  Jollof for 20 people  ', '  Recipes ', '   ') returning id into i;
  if (select title from public.content_items where id = i) <> 'Jollof for 20 people' then raise exception 'FAIL C1a: title trimmed'; end if;
  if (select pillar from public.content_items where id = i) <> 'Recipes' then raise exception 'FAIL C1b: pillar trimmed'; end if;
  if (select hashtags from public.content_items where id = i) is not null then raise exception 'FAIL C1c: blank hashtags become null'; end if;
  if (select stage || platform || format from public.content_items where id = i) <> 'IDEAINSTAGRAMPOST' then raise exception 'FAIL C1d: defaults'; end if;
  g := public.create_goal('{"title":"Grow the catering page"}'::jsonb, array[]::text[]);
  update public.content_items set goal_id = g where id = i;
  perform set_config('t.item', i::text, true);
end $t$;

-- C2: shape rules
do $t$ declare failed boolean; begin
  failed := false; begin insert into public.content_items (title) values ('   '); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL C2a: a title is needed'; end if;
  failed := false; begin insert into public.content_items (title, platform) values ('x', 'MYSPACE'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL C2b: platform from the list'; end if;
  failed := false; begin insert into public.content_items (title, publish_time) values ('x', '10:00'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL C2c: a time needs a day'; end if;
  failed := false; begin insert into public.content_items (title, link) values ('x', 'javascript:alert(1)'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL C2d: links must be web links'; end if;
  failed := false; begin insert into public.content_items (title, views) values ('x', -5); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL C2e: no negative numbers'; end if;
end $t$;

-- C3: posting sets posted_on; moving back clears it
do $t$ declare i bigint := current_setting('t.item')::bigint; begin
  update public.content_items set stage = 'POSTED', publish_on = '2026-11-10', views = 1200 where id = i;
  if (select posted_on from public.content_items where id = i) <> '2026-11-10' then raise exception 'FAIL C3a: posted on its day'; end if;
  update public.content_items set stage = 'READY' where id = i;
  if (select posted_on from public.content_items where id = i) is not null then raise exception 'FAIL C3b: cleared when not posted'; end if;
  update public.content_items set stage = 'POSTED', posted_on = '2026-11-12' where id = i;
  if (select posted_on from public.content_items where id = i) <> '2026-11-12' then raise exception 'FAIL C3c: a typed day is kept'; end if;
end $t$;

-- C4: another person sees and changes nothing, and can't tie an item to someone else's goal
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000b8","role":"authenticated"}', true);
do $t$ begin
  if (select count(*) from public.content_items) <> 0 then raise exception 'FAIL C4a: B sees A''s items'; end if;
  update public.content_items set title = 'Mine now' where id = current_setting('t.item')::bigint;
  delete from public.content_items where id = current_setting('t.item')::bigint;
end $t$;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a8","role":"authenticated"}', true);
do $t$ declare ag bigint; failed boolean := false; begin
  if (select title from public.content_items where id = current_setting('t.item')::bigint) <> 'Jollof for 20 people' then raise exception 'FAIL C4b: B changed or deleted A''s item'; end if;
  select goal_id into ag from public.content_items where id = current_setting('t.item')::bigint;
  perform set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000b8","role":"authenticated"}', true);
  begin insert into public.content_items (title, goal_id) values ('Sneaky', ag); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL C4c: tied to someone else''s goal'; end if;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a8","role":"authenticated"}', true);
end $t$;

-- C5: deleting the goal keeps the item and clears the link
do $t$ begin
  delete from public.goals where title = 'Grow the catering page';
  if (select goal_id from public.content_items where id = current_setting('t.item')::bigint) is not null then raise exception 'FAIL C5: link cleared'; end if;
end $t$;

-- C6: anonymous visitors are refused
reset role;
set local role anon;
do $t$ declare failed boolean := false; begin
  begin perform 1 from public.content_items limit 1; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL C6: anon cannot read content'; end if;
end $t$;

reset role;
select 'All content checks passed' as result;
rollback;
