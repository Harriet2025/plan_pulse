-- Daylo on Supabase, part 20: habits taken in doses at set times ("8 sachets of water: 07:00, 09:00, ...").
-- Run after habits.sql (part 12). Undo with habit_doses_down.sql.
--
--   * day_plans.dose_times: the times of day for each dose, in order (1 to 24). null = an ordinary habit.
--   * day_plans.dose_label: what one dose is called ("sachet", "glass"), shown as "3 of 8 sachets".
--   * day_plan_doses: which doses were taken on which day. Written only through mark_dose().
--   * mark_dose() ticks or unticks one dose. When every dose of the day is ticked it marks the habit done through the
--     existing mark_day_plan(), so streaks, points and partner sharing work unchanged; unticking one undoes that.
-- The notify worker sends a reminder at each dose time (kind 'dose' in notification_log).
-- Runs as one transaction: it either all applies or nothing does.

begin;

alter table public.day_plans
  add column dose_times time[] check (dose_times is null or cardinality(dose_times) between 1 and 24),
  add column dose_label text check (char_length(dose_label) between 1 and 30),
  add constraint day_plans_doses_habit check (kind = 'habit' or (dose_times is null and dose_label is null)),
  add constraint day_plans_doses_not_weekly check (dose_times is null or per_week is null);

grant insert (dose_times, dose_label) on public.day_plans to authenticated;
grant update (dose_times, dose_label) on public.day_plans to authenticated;

create table public.day_plan_doses (
  day_plan_id bigint not null references public.day_plans (id) on delete cascade,
  on_date     date not null,
  slot        smallint not null check (slot between 0 and 23),   -- index into dose_times
  done_at     timestamptz not null default now(),
  primary key (day_plan_id, on_date, slot)
);

alter table public.day_plan_doses enable row level security;
revoke all on public.day_plan_doses from public, anon, authenticated;   -- Supabase's default grants; only reading is allowed
grant select on public.day_plan_doses to authenticated;
create policy "own plan" on public.day_plan_doses for select to authenticated
  using (exists (select 1 from public.day_plans d where d.id = day_plan_id and d.user_id = (select auth.uid())));

/** Ticks (p_done true) or unticks one dose of a habit on a day. Returns { done, total, streak }. */
create function public.mark_dose(p_id bigint, p_date date, p_slot integer, p_done boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  r public.day_plans;
  v_total integer;
  v_done integer;
  v_state text;
  v_res jsonb;
begin
  select * into r from public.day_plans where id = p_id and user_id = auth.uid();
  if not found then raise exception 'Plan not found.'; end if;
  v_total := coalesce(cardinality(r.dose_times), 0);
  if v_total = 0 then raise exception 'This habit has no doses.'; end if;
  if p_slot is null or p_slot < 0 or p_slot >= v_total then raise exception 'There is no such dose.'; end if;
  if not private.day_plan_occurs(r.plan_date, r.repeat_rule, r.repeat_days, r.repeat_until, p_date) then
    raise exception 'This habit does not happen on that day.';
  end if;
  if p_done then
    insert into public.day_plan_doses (day_plan_id, on_date, slot) values (p_id, p_date, p_slot) on conflict do nothing;
  else
    delete from public.day_plan_doses where day_plan_id = p_id and on_date = p_date and slot = p_slot;
  end if;
  select count(*) into v_done from public.day_plan_doses where day_plan_id = p_id and on_date = p_date and slot < v_total;
  select state into v_state from public.day_plan_marks where day_plan_id = p_id and on_date = p_date;
  if v_done = v_total and v_state is distinct from 'DONE' then
    v_res := public.mark_day_plan(p_id, p_date, 'DONE');
  elsif v_done < v_total and v_state = 'DONE' then
    v_res := public.mark_day_plan(p_id, p_date, null);
  end if;
  return jsonb_build_object('done', v_done, 'total', v_total, 'streak', v_res->'streak');
end $$;

revoke execute on function public.mark_dose(bigint, date, integer, boolean) from public, anon;
grant execute on function public.mark_dose(bigint, date, integer, boolean) to authenticated;

commit;
