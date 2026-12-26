-- Removes everything supabase/projects.sql (part 14) added, and nothing else. Projects become ordinary goals;
-- subtasks stay as ordinary steps of their goal; stages, priorities, due dates and milestones on steps are lost.
begin;

create or replace function public.create_goal(p_goal jsonb, p_tasks text[]) returns bigint
language plpgsql set search_path = '' as $$
declare v_id bigint;
begin
  if coalesce(array_length(p_tasks, 1), 0) > 50 then raise exception 'A goal can have at most 50 plans.'; end if;
  insert into public.goals (title, category_id, priority, timeframe, due_date, quote, is_private)
  values (p_goal->>'title', (p_goal->>'category_id')::bigint, coalesce(p_goal->>'priority', 'MEDIUM'), coalesce(p_goal->>'timeframe', 'WEEKLY'),
          (p_goal->>'due_date')::date, nullif(btrim(p_goal->>'quote'), ''), coalesce((p_goal->>'is_private')::boolean, false))
  returning id into v_id;
  insert into public.sub_plans (goal_id, task_description) select v_id, t from unnest(p_tasks) as t;
  return v_id;
end $$;

drop trigger if exists sub_plans_shape on public.sub_plans;
drop function if exists private.sub_plan_shape();
-- Dropping a column also drops its column grants
alter table public.sub_plans drop column if exists parent_id, drop column if exists is_milestone, drop column if exists due_date,
  drop column if exists priority, drop column if exists stage;
drop index if exists public.idx_goals_user_kind;
alter table public.goals drop column if exists kind;

notify pgrst, 'reload schema';
commit;
