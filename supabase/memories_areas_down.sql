-- Removes part 22 (memories_areas.sql). Plans keep their first area (category_id); the extra areas go. Event photos
-- go too: empty the "memories" bucket in Storage first (Supabase does not delete stored files from SQL).
-- Spiritual is called Church again. Run as one transaction.

begin;
update public.categories set name = 'Church' where user_id is null and name = 'Spiritual';

drop policy if exists "memories: read own" on storage.objects;
drop policy if exists "memories: add own" on storage.objects;
drop policy if exists "memories: delete own" on storage.objects;
delete from storage.buckets where id = 'memories';
drop table if exists public.event_photos;
drop function if exists private.event_photos_limit();

drop trigger if exists category_gone on public.categories;
drop function if exists private.category_gone();
drop trigger if exists day_plan_areas on public.day_plans;
drop function if exists private.day_plan_areas();
drop index if exists public.idx_day_plans_area_ids;
alter table public.day_plans drop column if exists area_ids;
commit;
