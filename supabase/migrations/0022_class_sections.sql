-- Sections belong to classes 9 and 10 only.
--
-- 11 and 12 are single cohorts at this school — there is no section to pick,
-- so a section stored against one is not a smaller mistake than a bad grade,
-- it is a value that cannot be true. The browser disables the field; this is
-- the half a student cannot skip.
--
-- Existing rows are cleaned first so the constraint can be added without
-- failing on data written before the rule existed.

update public.users set section = null where grade in (11, 12);

do $$ begin
  alter table public.users
    add constraint users_section_only_in_lower_classes
    check (grade is null or grade < 11 or section is null);
exception when duplicate_object then null;
end $$;
