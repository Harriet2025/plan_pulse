-- Daylo on Supabase, part 12: habits. Run after pages.sql (part 11). Undo with habits_down.sql.
--
-- A habit is a repeating day plan marked as a habit (docs/daylo-product-vision.md, F and 8.3). Nothing is copied:
--   * check-ins are the existing day_plan_marks, made through the existing mark_day_plan(), so the user's streak,
--     points, perfect days, plan reminders, privacy and partner sharing all work for habits unchanged;
--   * day_plans.kind: 'plan' (every existing row, unchanged) or 'habit';
--   * day_plans.icon: an emoji for the habit;
--   * day_plans.per_week: for "N times a week" habits (1–7). Such a habit repeats DAILY (it can be ticked on any day)
--     and is counted per week; the app leaves it out of a day's plans unless it was done that day.
-- Runs as one transaction: it either all applies or nothing does.

begin;

alter table public.day_plans
  add column kind text not null default 'plan' check (kind in ('plan', 'habit')),
  add column icon text check (char_length(icon) <= 16),
  add column per_week smallint check (per_week between 1 and 7),
  add constraint day_plans_habit_fields check (kind = 'habit' or (icon is null and per_week is null)),
  add constraint day_plans_habit_repeats check (kind = 'plan' or repeat_rule <> 'NONE'),
  add constraint day_plans_per_week_daily check (per_week is null or repeat_rule = 'DAILY');

create index idx_day_plans_habits on public.day_plans (user_id) where kind = 'habit';

-- A plan can be created as a habit; afterwards only its icon and weekly target change (kind stays what it was)
grant insert (kind, icon, per_week) on public.day_plans to authenticated;
grant update (icon, per_week) on public.day_plans to authenticated;

commit;
