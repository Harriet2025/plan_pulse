-- Removes part 12 (habits.sql). Habits become ordinary repeating plans again: their check-ins, streak and points
-- are kept, only the habit name tag, icon and weekly target go. Run as one transaction.

begin;
drop index if exists public.idx_day_plans_habits;
alter table public.day_plans
  drop constraint if exists day_plans_per_week_daily,
  drop constraint if exists day_plans_habit_repeats,
  drop constraint if exists day_plans_habit_fields,
  drop column if exists per_week,
  drop column if exists icon,
  drop column if exists kind;
commit;
