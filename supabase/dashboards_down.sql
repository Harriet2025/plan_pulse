-- Removes part 21 (dashboards.sql): chosen dashboards, covers, quick notes and the area on plans. Plans and habits
-- stay; only their area tag goes. Cover photos in the covers bucket must be emptied first in Storage (Supabase does not
-- delete stored files from SQL). Run as one transaction.

begin;
drop policy if exists "covers: read own" on storage.objects;
drop policy if exists "covers: add own" on storage.objects;
drop policy if exists "covers: change own" on storage.objects;
drop policy if exists "covers: delete own" on storage.objects;
delete from storage.buckets where id = 'covers';
drop index if exists public.idx_day_plans_category;
alter table public.day_plans drop column if exists category_id;
drop table if exists public.quick_notes;
drop table if exists public.dashboards;
drop function if exists private.dashboards_limit();
commit;
