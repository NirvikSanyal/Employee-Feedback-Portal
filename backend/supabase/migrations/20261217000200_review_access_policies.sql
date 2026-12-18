-- These narrow security-definer helpers prevent recursive profile RLS lookups.
create function private.current_profile_id()
returns text language sql stable security definer set search_path = '' as $$
  select id from public.profiles where auth_user_id = (select auth.uid());
$$;

create function private.current_manager_id()
returns text language sql stable security definer set search_path = '' as $$
  select manager_id from public.profiles where auth_user_id = (select auth.uid());
$$;

create function private.can_review(target_employee text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles employee join public.profiles manager on manager.id = employee.manager_id
    where employee.id = target_employee and employee.role = 'employee'
      and manager.role = 'manager' and manager.auth_user_id = (select auth.uid())
  );
$$;

revoke all on function private.current_profile_id(), private.current_manager_id(), private.can_review(text) from public;
grant usage on schema private to authenticated;
grant execute on function private.current_profile_id(), private.current_manager_id(), private.can_review(text) to authenticated;
revoke all on function private.validate_manager_assignment(), private.validate_review() from public;

grant select on public.profiles, public.reviews to authenticated;
grant insert(employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment)
  on public.reviews to authenticated;
grant update(employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment)
  on public.reviews to authenticated;

create policy profiles_read_scope on public.profiles for select to authenticated using (
  auth_user_id = (select auth.uid())
  or manager_id = (select private.current_profile_id())
  or id = (select private.current_manager_id())
);
create policy reviews_read_scope on public.reviews for select to authenticated using (
  employee_id = (select private.current_profile_id()) or private.can_review(employee_id)
);
create policy manager_insert_reviews on public.reviews for insert to authenticated with check (
  manager_id = (select private.current_profile_id()) and private.can_review(employee_id)
);
create policy manager_update_reviews on public.reviews for update to authenticated using (
  manager_id = (select private.current_profile_id()) and private.can_review(employee_id)
) with check (
  manager_id = (select private.current_profile_id()) and private.can_review(employee_id)
);
-- There are intentionally no authenticated profile writes or review deletes.

create function public.consume_ai_quota()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  caller text;
  used integer;
begin
  caller := private.current_profile_id();
  if caller is null then
    raise exception 'A provisioned user is required.' using errcode = '42501';
  end if;
  insert into private.ai_usage(profile_id, usage_day, request_count)
  values (caller, (now() at time zone 'Asia/Kolkata')::date, 1)
  on conflict (profile_id, usage_day) do update
    set request_count = private.ai_usage.request_count + 1
    where private.ai_usage.request_count < 60
  returning request_count into used;
  return used is not null;
end;
$$;
revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;
