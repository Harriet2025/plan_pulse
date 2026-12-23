-- AuraGoal on Supabase, part 10: "Continue with Google". Run after live_pages.sql.
--   Google sign-in itself is Supabase Auth's own: the app sends Google's ID token to signInWithIdToken, and Supabase
--   checks its signature, audience (our Google client ID) and expiry, then finds the account with that verified email
--   or creates one, with the same kind of session as an email sign-in. Nothing here is needed for that.
--   What this file adds: a new Google account is named from Google's first name (given_name), then its full name,
--   instead of falling back to the part of the email before the @.

/** Every new account gets a profile, named from the sign-up form, or from Google for a Google sign-in. */
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(
    nullif(left(btrim(new.raw_user_meta_data ->> 'display_name'), 100), ''),
    nullif(left(btrim(new.raw_user_meta_data ->> 'given_name'), 100), ''),
    nullif(left(btrim(new.raw_user_meta_data ->> 'full_name'), 100), ''),
    nullif(left(btrim(new.raw_user_meta_data ->> 'name'), 100), ''),
    left(split_part(new.email, '@', 1), 100),
    'Friend'));
  return new;
end $$;
