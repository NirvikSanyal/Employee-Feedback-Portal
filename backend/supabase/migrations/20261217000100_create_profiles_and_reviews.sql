-- Profiles use stable demo IDs; Supabase Auth IDs are linked by the provisioning script.
create schema if not exists private;
revoke all on schema private from public;

create table public.profiles (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,64}$'),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  username text not null unique check (username ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text not null check (char_length(name) between 1 and 120),
  title text not null check (char_length(title) between 1 and 120),
  role text not null check (role in ('manager', 'employee')),
  manager_id text references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  check ((role = 'manager' and manager_id is null) or (role = 'employee' and manager_id is not null)),
  check (manager_id is distinct from id)
);

create function private.validate_manager_assignment()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.manager_id is not null and not exists (
    select 1 from public.profiles where id = new.manager_id and role = 'manager'
  ) then
    raise exception 'An employee must be assigned to a manager profile.' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and new.role <> old.role and exists (
    select 1 from public.profiles where manager_id = old.id
  ) then
    raise exception 'Reassign team members before changing a manager role.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger validate_manager_assignment
before insert or update on public.profiles
for each row execute function private.validate_manager_assignment();

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  employee_id text not null references public.profiles(id) on delete restrict,
  manager_id text not null references public.profiles(id) on delete restrict,
  review_month date not null check (extract(day from review_month) = 1),
  output_quality smallint not null check (output_quality between 1 and 5),
  attendance smallint not null check (attendance between 1 and 5),
  teamwork smallint not null check (teamwork between 1 and 5),
  comment text not null check (char_length(btrim(comment, E' \t\r\n')) between 20 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, review_month)
);
create index reviews_manager_month_idx on public.reviews(manager_id, review_month desc);

create function private.validate_review()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.review_month > date_trunc('month', now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Future review months are not allowed.' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.profiles e join public.profiles m on m.id = e.manager_id
    where e.id = new.employee_id and e.role = 'employee'
      and m.id = new.manager_id and m.role = 'manager'
  ) then
    raise exception 'The reviewer must be the employee assigned manager.' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' then
    if new.id <> old.id or new.employee_id <> old.employee_id
      or new.manager_id <> old.manager_id or new.review_month <> old.review_month then
      raise exception 'Review identity and period cannot be changed.' using errcode = '23514';
    end if;
    new.created_at := old.created_at;
  end if;
  new.comment := btrim(new.comment, E' \t\r\n');
  new.updated_at := now();
  return new;
end;
$$;

create trigger validate_review
before insert or update on public.reviews
for each row execute function private.validate_review();

-- Atomic, per-profile AI request allowance; never exposed as a readable table.
create table private.ai_usage (
  profile_id text not null references public.profiles(id) on delete cascade,
  usage_day date not null,
  request_count integer not null check (request_count between 1 and 60),
  primary key (profile_id, usage_day)
);

-- RLS is enabled before any grants are added by the next migration.
alter table public.profiles enable row level security;
alter table public.reviews enable row level security;
alter table private.ai_usage enable row level security;
revoke all on public.profiles, public.reviews from anon, authenticated;
grant all on public.profiles, public.reviews to service_role;
revoke all on private.ai_usage from public, anon, authenticated;
