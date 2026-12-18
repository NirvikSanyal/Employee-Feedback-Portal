-- One read-only result so HTTP query clients return every check together.
-- No employee feedback or authentication secrets are returned.
select
  json_build_object(
    'profiles', (select count(*) from public.profiles),
    'managers', (select count(*) from public.profiles where role = 'manager'),
    'employees', (select count(*) from public.profiles where role = 'employee'),
    'linked_auth_accounts', (select count(*) from public.profiles where auth_user_id is not null),
    'reviews', (select count(*) from public.reviews)
  ) as row_counts,
  (select json_agg(json_build_object(
    'schema', n.nspname, 'table', c.relname, 'enabled', c.relrowsecurity
  ) order by n.nspname, c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where (n.nspname = 'public' and c.relname in ('profiles', 'reviews'))
      or (n.nspname = 'private' and c.relname = 'ai_usage')) as row_level_security,
  (select json_agg(json_build_object(
    'table', tablename, 'policy', policyname, 'command', cmd, 'roles', roles
  ) order by tablename, policyname)
   from pg_policies where schemaname = 'public' and tablename in ('profiles', 'reviews')) as access_policies,
  json_build_object(
    'anon_can_read_profiles', has_table_privilege('anon', 'public.profiles', 'SELECT'),
    'anon_can_read_reviews', has_table_privilege('anon', 'public.reviews', 'SELECT'),
    'users_can_update_profiles', has_table_privilege('authenticated', 'public.profiles', 'UPDATE'),
    'users_can_delete_reviews', has_table_privilege('authenticated', 'public.reviews', 'DELETE')
  ) as forbidden_permissions,
  (select json_agg(version order by version) from supabase_migrations.schema_migrations) as applied_migrations;
