-- Owner decision (2026-12-14): remove the global username uniqueness
-- check. Usernames may repeat; same-name accounts are distinguished at
-- login by their own password, and each account's synthetic auth email
-- carries a random suffix so Supabase Auth identities stay unique.
--
-- Safe to run repeatedly. Dropping the index does not delete or rewrite
-- any account rows. Until this migration runs, creating a second account
-- with an existing username still fails at the profiles insert (the API
-- reports that migration 0011 is required).

drop index if exists public.profiles_username_unique;

-- Non-unique lookup index for username -> candidate profiles at login.
create index if not exists profiles_username_lookup_idx
  on public.profiles (lower(username)) where username is not null;
