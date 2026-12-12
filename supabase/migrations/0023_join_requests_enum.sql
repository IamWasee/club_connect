-- A third membership state: a student asking to join.
--
-- Kept in its own migration on purpose. PostgreSQL will not let a new enum
-- value be used until the transaction that added it has committed, so the
-- policies and trigger that use 'requested' live in 0024. Run this first.

alter type public.member_status add value if not exists 'requested';
