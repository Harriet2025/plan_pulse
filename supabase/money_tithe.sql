-- Daylo on Supabase, part 18: the tithe tracker in Money. Run after money.sql (part 15). Undo with money_tithe_down.sql.
--
-- Two settings on money_prefs:
--   * tithe_percent  the share of money in that is owed as tithe (10 for a tenth). null = the tracker is off.
--   * tithe_since    the day tracking started: money in from this day on counts.
-- A tithe paid is an ordinary money-out entry in the category "Tithe" (money_tx), so it comes off an account like
-- any other spending. What is owed is worked out in the app (src/lib/money.js, titheSummary).
-- Tests: supabase/tests/money_tithe.sql. It runs as one transaction.

begin;

alter table public.money_prefs
  add column tithe_percent numeric(5,2) check (tithe_percent is null or (tithe_percent > 0 and tithe_percent <= 100)),
  add column tithe_since date;

grant insert (tithe_percent, tithe_since), update (tithe_percent, tithe_since) on public.money_prefs to authenticated;

notify pgrst, 'reload schema';
commit;
