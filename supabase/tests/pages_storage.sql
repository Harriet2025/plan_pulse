-- Storage permission tests for the "page-media" bucket (supabase/pages.sql). Run the WHOLE file in the Supabase SQL
-- editor after pages.sql. It ends with ROLLBACK, so the test users, pages and file records are discarded.
-- These check the access rules on file records. The file size and type limits and signed links are enforced by the
-- Storage service itself, so they are checked in the browser instead (docs/pages-phase-1.md, section 3).
-- Success: the last result is "All page-media storage checks passed".

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'authenticated', 'authenticated', 'pages-test-a@example.invalid', '{"display_name":"Test A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-00000000000b', 'authenticated', 'authenticated', 'pages-test-b@example.invalid', '{"display_name":"Test B"}', now(), now());

do $t$ declare b storage.buckets; begin
  select * into b from storage.buckets where id = 'page-media';
  if not found then raise exception 'FAIL M1: the page-media bucket exists'; end if;
  if b.public then raise exception 'FAIL M2: the bucket is private'; end if;
  if b.file_size_limit is distinct from 5242880 then raise exception 'FAIL M3: files are limited to 5 MB'; end if;
  if not (b.allowed_mime_types <@ array['image/png', 'image/jpeg', 'image/webp', 'image/gif'] and 'image/png' = any (b.allowed_mime_types)) then
    raise exception 'FAIL M4: only images are allowed';
  end if;
  if 'image/svg+xml' = any (b.allowed_mime_types) or 'text/html' = any (b.allowed_mime_types) then
    raise exception 'FAIL M5: SVG and HTML files are not allowed';
  end if;
end $t$;

set local role authenticated;

-- B makes a page and adds a file to it
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $t$ declare p bigint; begin
  insert into public.pages (title) values ('B page') returning id into p;
  perform set_config('t.b_page', p::text, true);
  insert into storage.objects (bucket_id, name) values ('page-media', 'bbbbbbbb-0000-4000-8000-00000000000b/' || p || '/b.png');
end $t$;

-- A makes a page and adds a file to it
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $t$ declare p bigint; n integer; begin
  insert into public.pages (title) values ('A page') returning id into p;
  perform set_config('t.a_page', p::text, true);
  insert into storage.objects (bucket_id, name) values ('page-media', 'aaaaaaaa-0000-4000-8000-00000000000a/' || p || '/a.png');
  select count(*) into n from storage.objects where bucket_id = 'page-media';
  if n <> 1 then raise exception 'FAIL M6: A sees exactly their own file, saw %', n; end if;
end $t$;

do $t$
declare
  a text := 'aaaaaaaa-0000-4000-8000-00000000000a';
  b text := 'bbbbbbbb-0000-4000-8000-00000000000b';
  ap text := current_setting('t.a_page');
  bp text := current_setting('t.b_page');
  bad text;
  failed boolean;
  n integer;
begin
  foreach bad in array array[
    b || '/' || bp || '/x.png',          -- into B's folder
    a || '/' || bp || '/x.png',          -- A's folder, but B's page
    a || '/999999999999/x.png',          -- a page that doesn't exist
    a || '/notapage/x.png',              -- not a page id
    a || '/' || ap || '/deeper/x.png',   -- extra folders
    a || '/' || ap || '/',               -- no file name
    a || '/x.png'                        -- no page folder
  ] loop
    failed := false;
    begin insert into storage.objects (bucket_id, name) values ('page-media', bad); exception when others then failed := true; end;
    if not failed then raise exception 'FAIL M7: A cannot add a file at %', bad; end if;
  end loop;

  select count(*) into n from storage.objects where bucket_id = 'page-media' and name like b || '/%';
  if n <> 0 then raise exception 'FAIL M8: A cannot see or list B''s files'; end if;

  update storage.objects set name = a || '/' || ap || '/stolen.png' where bucket_id = 'page-media' and name like b || '/%';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL M9: A cannot rename B''s file'; end if;

  failed := false;
  begin update storage.objects set name = b || '/' || bp || '/moved.png' where bucket_id = 'page-media' and name like a || '/%';
  exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M10: A cannot move their own file into B''s folder'; end if;

  -- Deleting: Supabase may refuse direct deletes in SQL altogether; either way B's file must survive (checked below)
  begin delete from storage.objects where bucket_id = 'page-media' and name like b || '/%'; exception when others then null; end;
end $t$;

-- Signed-out visitors
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $t$ declare n integer; failed boolean := false; begin
  select count(*) into n from storage.objects where bucket_id = 'page-media';
  if n <> 0 then raise exception 'FAIL M11: signed-out visitors see no files'; end if;
  begin insert into storage.objects (bucket_id, name) values ('page-media', 'aaaaaaaa-0000-4000-8000-00000000000a/1/x.png'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M12: signed-out visitors cannot add files'; end if;
end $t$;

reset role;
do $t$ begin
  if not exists (select 1 from storage.objects where bucket_id = 'page-media' and name like 'bbbbbbbb-0000-4000-8000-00000000000b/%') then
    raise exception 'FAIL M13: B''s file survived A''s delete attempt';
  end if;
end $t$;

select 'All page-media storage checks passed' as result;
rollback;
