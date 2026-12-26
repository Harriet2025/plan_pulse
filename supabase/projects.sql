-- Daylo on Supabase, part 14: projects and richer tasks. Run after calendar_events.sql (part 13). Undo with projects_down.sql.
--
-- A project is a goal with kind = 'project', not a separate table, so progress, points, badges, partners, the
-- planner, the calendar and "What should I do now?" all keep working with it. Its tasks are the goal's steps
-- (sub_plans), which gain:
--   * stage       TODO / DOING / BLOCKED while not done (done is still is_completed, ticked through set_task_done)
--   * priority    HIGH / MEDIUM / LOW, or none
--   * due_date    a deadline, shown on the calendar
--   * is_milestone a checkpoint on the way (main tasks only)
--   * parent_id   one level of subtasks under a main task of the same goal; deleting a task deletes its subtasks
-- Everything is additive: every existing goal becomes kind 'goal' and every step keeps working as before.
-- Tests: supabase/tests/projects.sql. It runs as one transaction.

begin;

alter table public.goals add column kind text not null default 'goal' check (kind in ('goal', 'project'));
create index idx_goals_user_kind on public.goals (user_id, kind);

alter table public.sub_plans
  add column stage        text not null default 'TODO' check (stage in ('TODO', 'DOING', 'BLOCKED')),
  add column priority     text check (priority in ('HIGH', 'MEDIUM', 'LOW')),
  add column due_date     date,
  add column is_milestone boolean not null default false,
  add column parent_id    bigint references public.sub_plans (id) on delete cascade;
create index idx_sub_plans_parent on public.sub_plans (parent_id) where parent_id is not null;

/** Subtasks stay one level deep and inside their own goal; milestones are main tasks; a goal holds at most 300 tasks. */
create function private.sub_plan_shape() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.sub_plans where goal_id = new.goal_id) >= 300 then
    raise exception 'A project can have at most 300 tasks.';
  end if;
  if new.parent_id is not null then
    if new.parent_id = new.id then raise exception 'A task cannot be its own subtask.'; end if;
    if not exists (select 1 from public.sub_plans p where p.id = new.parent_id and p.goal_id = new.goal_id and p.parent_id is null) then
      raise exception 'A subtask goes under a main task of the same project.';
    end if;
    if tg_op = 'UPDATE' and exists (select 1 from public.sub_plans c where c.parent_id = new.id) then
      raise exception 'This task has subtasks of its own, so it cannot become a subtask.';
    end if;
    if new.is_milestone then raise exception 'A subtask cannot be a milestone.'; end if;
  end if;
  return new;
end $$;
create trigger sub_plans_shape before insert or update of parent_id, is_milestone on public.sub_plans
  for each row execute function private.sub_plan_shape();

-- The new columns are the user's to set; goal_id stays fixed after insert as before
grant insert (kind) on public.goals to authenticated;
grant update (kind) on public.goals to authenticated;
grant insert (stage, priority, due_date, is_milestone, parent_id) on public.sub_plans to authenticated;
grant update (stage, priority, due_date, is_milestone, parent_id) on public.sub_plans to authenticated;

/** A goal (or project) and its plans, together or not at all. Returns the new goal's id. */
create or replace function public.create_goal(p_goal jsonb, p_tasks text[]) returns bigint
language plpgsql set search_path = '' as $$
declare v_id bigint;
begin
  if coalesce(array_length(p_tasks, 1), 0) > 50 then raise exception 'A goal can have at most 50 plans.'; end if;
  insert into public.goals (title, category_id, priority, timeframe, due_date, quote, is_private, kind)
  values (p_goal->>'title', (p_goal->>'category_id')::bigint, coalesce(p_goal->>'priority', 'MEDIUM'), coalesce(p_goal->>'timeframe', 'WEEKLY'),
          (p_goal->>'due_date')::date, nullif(btrim(p_goal->>'quote'), ''), coalesce((p_goal->>'is_private')::boolean, false),
          coalesce(p_goal->>'kind', 'goal'))
  returning id into v_id;
  insert into public.sub_plans (goal_id, task_description) select v_id, t from unnest(p_tasks) as t;
  return v_id;
end $$;

notify pgrst, 'reload schema';
commit;
