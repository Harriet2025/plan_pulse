-- Removes everything supabase/databases.sql (part 17) added, and nothing else. Every database and row is deleted.
begin;
drop table if exists public.user_db_rows;
drop table if exists public.user_dbs;
drop function if exists private.user_db_guard();
notify pgrst, 'reload schema';
commit;
