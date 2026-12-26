-- Removes what supabase/content_ai.sql (part 19) added.
begin;
drop table if exists public.content_ai_log;
commit;
