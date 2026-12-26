-- Tests for supabase/content_ai.sql (part 19). Everything rolls back.
begin;
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-0000000000ca', 'authenticated', 'authenticated', 'ai-test-a@example.invalid', '{"display_name":"A"}', now(), now());

-- C1: the service role (here: the owner) can write and count
insert into public.content_ai_log (user_id, mode, input_tokens, output_tokens) values ('aaaaaaaa-0000-4000-8000-0000000000ca', 'ideas', 300, 900);
do $t$ begin
  if (select count(*) from public.content_ai_log where user_id = 'aaaaaaaa-0000-4000-8000-0000000000ca') <> 1 then raise exception 'FAIL C1'; end if;
end $t$;

-- C2: a signed-in person can neither read nor write it
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000ca","role":"authenticated"}', true);
do $t$ declare failed boolean := false; begin
  begin perform 1 from public.content_ai_log; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'FAIL C2a: readable from the browser'; end if;
  failed := false;
  begin insert into public.content_ai_log (user_id, mode) values ('aaaaaaaa-0000-4000-8000-0000000000ca', 'ideas'); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'FAIL C2b: writable from the browser'; end if;
end $t$;
reset role;

-- C3: a bad mode is refused
do $t$ declare failed boolean := false; begin
  begin insert into public.content_ai_log (user_id, mode) values ('aaaaaaaa-0000-4000-8000-0000000000ca', 'other'); exception when check_violation then failed := true; end;
  if not failed then raise exception 'FAIL C3'; end if;
end $t$;
select 'All content AI checks passed' as result;
rollback;
