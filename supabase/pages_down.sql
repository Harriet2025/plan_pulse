-- Removes everything supabase/pages.sql (part 11) added, and nothing else. Existing tables are not touched.
-- WARNING: this deletes every page, link and version. Download anything you want to keep first.
-- Images: Supabase does not allow deleting files or buckets with SQL. After running this, delete the "page-media"
-- bucket in the dashboard (Storage > page-media > Delete bucket). Tested 2026-12-25 inside a rolled-back transaction.

do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from cron.job where jobname = 'daylo-pages-cleanup') then
    perform cron.unschedule('daylo-pages-cleanup');
  end if;
end $do$;

drop policy if exists "page media: view own" on storage.objects;
drop policy if exists "page media: add own" on storage.objects;
drop policy if exists "page media: replace own" on storage.objects;
drop policy if exists "page media: delete own" on storage.objects;
drop function if exists public.can_write_page_media(text);

drop function if exists public.purge_my_expired_pages();
drop function if exists private.purge_expired_pages(uuid);
drop function if exists public.resolve_refs(bigint);
drop function if exists public.page_backlinks(bigint);
drop function if exists public.pages_linking_to(text, text);
drop function if exists public.search_pages(text, integer);
drop function if exists public.overwrite_page(bigint, text, jsonb);
drop function if exists public.restore_page_version(bigint);
drop function if exists public.page_from_template(bigint, bigint);
drop function if exists public.duplicate_page(bigint, boolean);
drop function if exists private.copy_page(bigint, bigint, double precision, text, boolean, uuid);
drop function if exists public.purge_page(bigint);
drop function if exists private.purge_entry(bigint);
drop function if exists public.restore_page(bigint, boolean);
drop function if exists public.trash_page(bigint);
drop function if exists public.move_page(bigint, bigint, double precision);
drop function if exists private.my_page(bigint);   -- returns the pages row type, so it must go before the table

drop table if exists public.page_versions;
drop table if exists public.page_refs;
drop table if exists public.pages;            -- also drops its triggers

drop function if exists private.pages_refs();
drop function if exists private.pages_autosnapshot();
drop function if exists private.pages_guard();
drop function if exists private.snapshot_page(bigint, uuid, text, jsonb, text);
drop function if exists private.page_link_targets(jsonb);
drop function if exists private.ref_is_valid(text, text, uuid);
drop function if exists private.page_plain_text(jsonb);
drop function if exists private.safe_date(text);

-- Last step, in the dashboard: Storage > page-media > Delete bucket. Supabase refuses to delete buckets with SQL.
