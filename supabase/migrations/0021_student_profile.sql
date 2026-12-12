-- Student profile: grade, section and a contact number.
--
-- These live on `public.users` beside the name, not in a second table. The
-- directory, the profile page and the first-run form all read the same row —
-- there is deliberately no separate "student details" record to drift out of
-- step with the account it describes.
--
-- The grade rule is enforced here as well as in the browser. A CHECK is the
-- only version a determined student cannot skip, and it is what makes the
-- 9-to-12 rule true rather than merely displayed.

alter table public.users
  add column if not exists grade smallint;

alter table public.users
  add column if not exists section text;

alter table public.users
  add column if not exists phone text;

-- Whether the first-run customisation has been completed. Kept explicit rather
-- than inferred from "are the fields filled in": a student who later clears a
-- field should get a validation error on the profile page, not be thrown back
-- into first-run setup.
alter table public.users
  add column if not exists profile_completed boolean not null default false;

do $$ begin
  alter table public.users
    add constraint users_grade_range check (grade is null or grade between 9 and 12);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.users
    add constraint users_section_shape
    check (section is null or char_length(trim(section)) between 1 and 8);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.users
    add constraint users_phone_shape
    check (phone is null or char_length(trim(phone)) between 7 and 20);
exception when duplicate_object then null;
end $$;

-- The directory groups by grade and section, and that grouping is built from
-- whatever values students actually saved rather than from a fixed list.
create index if not exists users_grade_section_idx
  on public.users (grade, section);
