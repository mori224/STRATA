-- Run with: supabase test db
begin;
select plan(16);

select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'profiles has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.wallets'::regclass), 'wallets has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.user_progress'::regclass), 'user_progress has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.beginner_progress'::regclass), 'beginner_progress has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.user_inventory'::regclass), 'user_inventory has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.coin_events'::regclass), 'coin_events has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.learning_notes'::regclass), 'learning_notes has RLS enabled');

select ok(not has_table_privilege('authenticated', 'public.wallets', 'UPDATE'), 'authenticated cannot update wallet balances directly');
select ok(not has_table_privilege('authenticated', 'public.wallets', 'INSERT'), 'authenticated cannot create wallet rows directly');
select ok(not has_table_privilege('authenticated', 'public.user_progress', 'UPDATE'), 'authenticated cannot rewrite completed levels');
select ok(not has_table_privilege('authenticated', 'public.user_progress', 'DELETE'), 'authenticated cannot delete completed levels');
select ok(not has_table_privilege('authenticated', 'public.beginner_progress', 'DELETE'), 'authenticated cannot delete beginner completions');
select ok(not has_table_privilege('authenticated', 'public.user_inventory', 'DELETE'), 'authenticated cannot remove purchased tools');
select ok(not has_table_privilege('authenticated', 'public.coin_events', 'INSERT'), 'authenticated cannot forge coin events');
select ok(has_table_privilege('authenticated', 'public.learning_notes', 'DELETE'), 'authenticated can delete their own notes subject to RLS');
select ok(not has_schema_privilege('authenticated', 'private', 'USAGE'), 'private trigger schema is not exposed to authenticated clients');

select * from finish();
rollback;
