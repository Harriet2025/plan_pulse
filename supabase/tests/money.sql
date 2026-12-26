-- Tests for supabase/money.sql. Run the WHOLE file in the Supabase SQL editor after money.sql.
-- One transaction ending with ROLLBACK: the test users and everything they make are discarded.
-- Success: the last result is "All money checks passed". Failure: it stops at the first "FAIL ..." error.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000a7', 'authenticated', 'authenticated', 'money-test-a@example.invalid', '{"display_name":"Money A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-0000000000b7', 'authenticated', 'authenticated', 'money-test-b@example.invalid', '{"display_name":"Money B"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a7","role":"authenticated"}', true);

-- M1: accounts, prefs, savings and budgets for the owner
do $t$ declare cash bigint; momo bigint; s bigint; g bigint; failed boolean := false; begin
  insert into public.money_prefs (currency) values ('GHS');
  insert into public.money_accounts (name, kind, opening) values ('  Cash ', 'CASH', 150) returning id into cash;
  insert into public.money_accounts (name, kind) values ('MoMo', 'MOBILE') returning id into momo;
  if (select name from public.money_accounts where id = cash) <> 'Cash' then raise exception 'FAIL M1a: name trimmed'; end if;
  begin insert into public.money_accounts (name) values ('cash'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M1b: account names are unique per person'; end if;
  g := public.create_goal('{"title":"New laptop"}'::jsonb, array[]::text[]);
  insert into public.money_savings (name, target, goal_id) values ('Laptop fund', 2000, g) returning id into s;
  insert into public.money_budgets (category, monthly_limit) values ('Food', 600);
  failed := false; begin insert into public.money_budgets (category, monthly_limit) values (' food ', 100); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M1c: one budget per category'; end if;
  failed := false; begin insert into public.money_prefs (currency) values ('cedis'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M1d: currency is a 3-letter code'; end if;
  perform set_config('t.cash', cash::text, true); perform set_config('t.momo', momo::text, true); perform set_config('t.save', s::text, true);
end $t$;

-- M2: each kind of transaction, and the shape rules
do $t$ declare cash bigint := current_setting('t.cash')::bigint; momo bigint := current_setting('t.momo')::bigint; s bigint := current_setting('t.save')::bigint; failed boolean; begin
  insert into public.money_tx (kind, amount, occurred_on, account_id, category, note) values ('INCOME', 1200, current_date, momo, 'Salary', ' November ');
  insert into public.money_tx (kind, amount, occurred_on, account_id, category) values ('EXPENSE', 45.50, current_date, cash, 'Food');
  insert into public.money_tx (kind, amount, occurred_on, account_id, to_account_id) values ('TRANSFER', 200, current_date, momo, cash);
  insert into public.money_tx (kind, amount, occurred_on, account_id, savings_id) values ('SAVE', 300, current_date, momo, s);
  insert into public.money_tx (kind, amount, occurred_on, account_id, savings_id) values ('UNSAVE', 50, current_date, momo, s);
  if (select note from public.money_tx where kind = 'INCOME') <> 'November' then raise exception 'FAIL M2a: note trimmed'; end if;
  failed := false; begin insert into public.money_tx (kind, amount, occurred_on, account_id) values ('EXPENSE', 0, current_date, cash); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M2b: amount above zero'; end if;
  failed := false; begin insert into public.money_tx (kind, amount, occurred_on, account_id) values ('TRANSFER', 10, current_date, cash); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M2c: a transfer needs a second account'; end if;
  failed := false; begin insert into public.money_tx (kind, amount, occurred_on, account_id, to_account_id) values ('TRANSFER', 10, current_date, cash, cash); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M2d: not to the same account'; end if;
  failed := false; begin insert into public.money_tx (kind, amount, occurred_on, account_id) values ('SAVE', 10, current_date, cash); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M2e: saving needs a savings goal'; end if;
  failed := false; begin insert into public.money_tx (kind, amount, occurred_on, account_id, to_account_id, category) values ('TRANSFER', 10, current_date, cash, momo, 'Food'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M2f: categories only on income and spending'; end if;
  failed := false; begin insert into public.money_tx (kind, amount, occurred_on, account_id) values ('GIFT', 10, current_date, cash); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M2g: kind from the list'; end if;
  update public.money_tx set amount = 50 where kind = 'EXPENSE';
  if (select amount from public.money_tx where kind = 'EXPENSE') <> 50 then raise exception 'FAIL M2h: owner can edit'; end if;
end $t$;

-- M3: someone else sees nothing and cannot use A's accounts, savings or goals
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000b7","role":"authenticated"}', true);
do $t$ declare n int; failed boolean; mine bigint; begin
  select (select count(*) from public.money_accounts) + (select count(*) from public.money_tx) + (select count(*) from public.money_savings)
    + (select count(*) from public.money_budgets) + (select count(*) from public.money_prefs) into n;
  if n <> 0 then raise exception 'FAIL M3a: B sees nothing of A''s (%)', n; end if;
  failed := false; begin insert into public.money_tx (kind, amount, occurred_on, account_id) values ('EXPENSE', 5, current_date, current_setting('t.cash')::bigint); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M3b: cannot spend from A''s account'; end if;
  insert into public.money_accounts (name) values ('B cash') returning id into mine;
  failed := false; begin insert into public.money_tx (kind, amount, occurred_on, account_id, to_account_id) values ('TRANSFER', 5, current_date, mine, current_setting('t.cash')::bigint); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M3c: cannot transfer into A''s account'; end if;
  failed := false; begin insert into public.money_tx (kind, amount, occurred_on, account_id, savings_id) values ('SAVE', 5, current_date, mine, current_setting('t.save')::bigint); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M3d: cannot save into A''s savings goal'; end if;
  update public.money_accounts set name = 'Taken' where id = current_setting('t.cash')::bigint;
  delete from public.money_tx;   -- only B's own (none)
end $t$;

-- M4: A's rows are untouched; B tying savings to a goal id it cannot see is refused
do $t$ declare failed boolean := false; ag bigint; begin
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a7","role":"authenticated"}', true);
  if (select name from public.money_accounts where id = current_setting('t.cash')::bigint) <> 'Cash' then raise exception 'FAIL M4a: B could rename A''s account'; end if;
  if (select count(*) from public.money_tx) <> 5 then raise exception 'FAIL M4b: B could delete A''s rows'; end if;
  select goal_id into ag from public.money_savings where id = current_setting('t.save')::bigint;
  perform set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000b7","role":"authenticated"}', true);
  begin insert into public.money_savings (name, target, goal_id) values ('Sneaky 2', 10, ag); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M4c: cannot tie savings to someone else''s goal'; end if;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a7","role":"authenticated"}', true);
end $t$;

-- M5: deleting a savings goal returns its moves (they go with it); deleting the goal leaves the savings goal
do $t$ begin
  delete from public.goals where title = 'New laptop';
  if (select goal_id from public.money_savings where id = current_setting('t.save')::bigint) is not null then raise exception 'FAIL M5a: goal link cleared'; end if;
  delete from public.money_savings where id = current_setting('t.save')::bigint;
  if exists (select 1 from public.money_tx where kind in ('SAVE', 'UNSAVE')) then raise exception 'FAIL M5b: its moves go with it'; end if;
end $t$;

-- M6: the account limit (20)
do $t$ declare failed boolean := false; begin
  insert into public.money_accounts (name) select 'Account ' || i from generate_series(1, 18) i;
  begin insert into public.money_accounts (name) values ('One too many'); exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M6: at most 20 accounts'; end if;
end $t$;

-- M7: signed-out visitors get nothing
reset role;
set local role anon;
do $t$ declare failed boolean := false; begin
  begin perform 1 from public.money_tx limit 1; exception when others then failed := true; end;
  if not failed then raise exception 'FAIL M7: anon cannot read money'; end if;
end $t$;

select 'All money checks passed' as result;
rollback;
