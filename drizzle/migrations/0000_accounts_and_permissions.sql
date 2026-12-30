create type public.app_role as enum ('manager', 'order_staff', 'content_manager', 'delivery');
create type public.customer_status as enum ('pending', 'approved', 'rejected');

-- Staff roles -----------------------------------------------------------
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  )
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Staff read own role, managers read all"
on public.user_roles for select to authenticated
using (
  user_id = (select auth.uid())
  or (select public.has_role((select auth.uid()), 'manager'))
);

-- Customer profiles -----------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  phone text not null default '',
  status public.customer_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_status_created_idx on public.profiles (status, created_at desc);
create index profiles_created_idx on public.profiles (created_at desc, id);

grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create policy "Customers read own profile, managers read all"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or (select public.has_role((select auth.uid()), 'manager'))
);

create policy "Customers update own name and phone"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create or replace function public.touch_profile_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function public.touch_profile_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 30)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Audit log -------------------------------------------------------------
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  target_user_id uuid not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc, id);
create index audit_log_target_idx on public.audit_log (target_user_id);
grant select on public.audit_log to authenticated;
grant all on public.audit_log to service_role;
alter table public.audit_log enable row level security;

create policy "Managers read audit log"
on public.audit_log for select to authenticated
using ((select public.has_role((select auth.uid()), 'manager')));

create or replace function public.audit_profile_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    insert into public.audit_log (actor_id, action, target_user_id, details)
    values (auth.uid(), 'customer_status_changed', new.id,
            jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return new;
end;
$$;
revoke execute on function public.audit_profile_status() from public, anon, authenticated;
create trigger profiles_audit_status
after update of status on public.profiles
for each row execute function public.audit_profile_status();

create or replace function public.audit_user_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.audit_log (actor_id, action, target_user_id, details)
    values (auth.uid(), 'role_assigned', new.user_id, jsonb_build_object('role', new.role));
    return new;
  end if;
  insert into public.audit_log (actor_id, action, target_user_id, details)
  values (auth.uid(), 'role_removed', old.user_id, jsonb_build_object('role', old.role));
  return old;
end;
$$;
revoke execute on function public.audit_user_role() from public, anon, authenticated;
create trigger user_roles_audit
after insert or delete on public.user_roles
for each row execute function public.audit_user_role();

-- Manager-only actions --------------------------------------------------
create or replace function public.set_customer_status(_user_id uuid, _status public.customer_status)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'manager') then
    raise exception 'manager role required' using errcode = '42501';
  end if;
  update public.profiles set status = _status where id = _user_id;
  if not found then
    raise exception 'account not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke execute on function public.set_customer_status(uuid, public.customer_status) from public, anon;
grant execute on function public.set_customer_status(uuid, public.customer_status) to authenticated;

create or replace function public.set_staff_role(_user_id uuid, _role public.app_role)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'manager') then
    raise exception 'manager role required' using errcode = '42501';
  end if;
  if _user_id = auth.uid() then
    raise exception 'cannot change own role' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = _user_id) then
    raise exception 'account not found' using errcode = 'P0002';
  end if;
  delete from public.user_roles
  where user_id = _user_id and (_role is null or role <> _role);
  if _role is not null then
    insert into public.user_roles (user_id, role) values (_user_id, _role)
    on conflict (user_id, role) do nothing;
  end if;
end;
$$;
revoke execute on function public.set_staff_role(uuid, public.app_role) from public, anon;
grant execute on function public.set_staff_role(uuid, public.app_role) to authenticated;