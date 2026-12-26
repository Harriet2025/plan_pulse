-- Removes everything supabase/money.sql (part 15) added, and nothing else. Every account, transaction, budget and
-- savings goal is deleted. Goals are untouched.
begin;
drop table if exists public.money_tx;
drop table if exists public.money_budgets;
drop table if exists public.money_savings;
drop table if exists public.money_accounts;
drop table if exists public.money_prefs;
drop function if exists private.money_guard();
notify pgrst, 'reload schema';
commit;
