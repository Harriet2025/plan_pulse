-- Removes what supabase/money_tithe.sql (part 18) added. Tithe entries in money_tx stay (they are ordinary entries).
begin;
revoke insert (tithe_percent, tithe_since), update (tithe_percent, tithe_since) on public.money_prefs from authenticated;
alter table public.money_prefs drop column if exists tithe_percent, drop column if exists tithe_since;
notify pgrst, 'reload schema';
commit;
