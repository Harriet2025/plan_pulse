-- Removes part 20 (habit_doses.sql). Habits with doses become ordinary habits: their done days, streak and points are
-- kept, only the dose times, dose name and per-dose ticks go. Run as one transaction.

begin;
drop function if exists public.mark_dose(bigint, date, integer, boolean);
drop table if exists public.day_plan_doses;
alter table public.day_plans
  drop constraint if exists day_plans_doses_not_weekly,
  drop constraint if exists day_plans_doses_habit,
  drop column if exists dose_label,
  drop column if exists dose_times;
commit;
