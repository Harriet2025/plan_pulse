-- Removes everything supabase/content.sql (part 16) added, and nothing else. Every content item is deleted.
begin;
drop table if exists public.content_items;
drop function if exists private.content_guard();
notify pgrst, 'reload schema';
commit;
