-- Read-only inspection before applying the approved initial setup.
select
  current_database() as database_name,
  to_regclass('public.profiles') is not null as profiles_exists,
  to_regclass('public.reviews') is not null as reviews_exists,
  to_regclass('private.ai_usage') is not null as ai_usage_exists,
  coalesce((
    select json_agg(json_build_object('schema', schemaname, 'table', tablename) order by schemaname, tablename)
    from pg_tables where schemaname in ('public', 'private')
  ), '[]'::json) as application_tables;
