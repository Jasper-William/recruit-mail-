-- Personal account management: avatar image (small validated data URL).
-- Additive only. Avatar bytes are validated server-side (png/jpeg/webp,
-- magic bytes, <=512KB decoded) before storage; length check is a backstop.
alter table public.profiles
  add column if not exists avatar_url text;
alter table public.profiles
  drop constraint if exists profiles_avatar_url_length;
alter table public.profiles
  add constraint profiles_avatar_url_length
  check (avatar_url is null or char_length(avatar_url) <= 800000);
