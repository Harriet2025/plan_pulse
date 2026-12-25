-- Removes everything supabase/calendar_events.sql (part 13) added, and nothing else. Every event is deleted.
begin;
drop table if exists public.calendar_events;
drop function if exists private.calendar_events_touch();
commit;
