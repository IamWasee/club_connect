-- Add the School Admin role.
--
-- Keep this enum change in its own migration. PostgreSQL does not allow a new
-- enum value to be referenced until the transaction that adds it commits.

alter type public.user_role add value if not exists 'school_admin';
