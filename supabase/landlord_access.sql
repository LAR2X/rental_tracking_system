-- Landlord account allowlist and admin controls.
-- Run once after the base and extension schemas have been installed.

create table if not exists public.landlord_access (
  email text primary key,
  role text not null default 'landlord' check (role in ('admin', 'landlord')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by text
);

alter table public.landlord_access enable row level security;
revoke all on public.landlord_access from anon, authenticated;

create or replace function public.has_active_landlord_access()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.landlord_access as access
    where access.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and access.is_active = true
  );
$$;

revoke all on function public.has_active_landlord_access() from public;
grant execute on function public.has_active_landlord_access() to authenticated;

-- Enforce the allowlist in the database as well as in the app routes.
drop policy if exists "Users can view their own properties" on public.properties;
drop policy if exists "Users can insert their own properties" on public.properties;
drop policy if exists "Users can update their own properties" on public.properties;
drop policy if exists "Approved landlords can view their own properties" on public.properties;
drop policy if exists "Approved landlords can insert their own properties" on public.properties;
drop policy if exists "Approved landlords can update their own properties" on public.properties;

create policy "Approved landlords can view their own properties" on public.properties
  for select to authenticated
  using (auth.uid() = user_id and public.has_active_landlord_access());

create policy "Approved landlords can insert their own properties" on public.properties
  for insert to authenticated
  with check (auth.uid() = user_id and public.has_active_landlord_access());

create policy "Approved landlords can update their own properties" on public.properties
  for update to authenticated
  using (auth.uid() = user_id and public.has_active_landlord_access())
  with check (auth.uid() = user_id and public.has_active_landlord_access());

create or replace function public.get_my_landlord_access()
returns table (role text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select access.role
  from public.landlord_access as access
  where access.email = lower(coalesce(auth.jwt() ->> 'email', ''))
    and access.is_active = true
  limit 1;
$$;

drop function if exists public.list_landlord_access();
create function public.list_landlord_access()
returns setof jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.landlord_access as access
    where access.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and access.role = 'admin' and access.is_active = true
  ) then
    raise exception 'Administrator access is required.';
  end if;

  return query
  select jsonb_build_object(
    'email', access.email,
    'role', access.role,
    'is_active', access.is_active,
    'created_at', access.created_at
  )
  from public.landlord_access as access
  order by access.role, access.email;
end;
$$;

create or replace function public.set_landlord_access(
  p_email text,
  p_role text,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(trim(p_email));
  v_existing_role text;
  v_existing_active boolean;
  v_active_admins bigint;
begin
  if not exists (
    select 1 from public.landlord_access as admin_access
    where admin_access.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and admin_access.role = 'admin' and admin_access.is_active = true
  ) then
    raise exception 'Administrator access is required.';
  end if;

  if v_email is null or v_email = '' or v_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address.';
  end if;
  if p_role is null or p_role not in ('admin', 'landlord') then
    raise exception 'Role must be admin or landlord.';
  end if;

  select existing_access.role, existing_access.is_active into v_existing_role, v_existing_active
  from public.landlord_access as existing_access
  where existing_access.email = v_email;

  if v_existing_role = 'admin' and v_existing_active
     and (p_role <> 'admin' or not p_is_active) then
    select count(*) into v_active_admins
    from public.landlord_access as active_admin
    where active_admin.role = 'admin' and active_admin.is_active = true;
    if v_active_admins <= 1 then
      raise exception 'You cannot disable the last active administrator.';
    end if;
  end if;

  insert into public.landlord_access (email, role, is_active, updated_at, created_by)
  values (v_email, p_role, p_is_active, now(), lower(coalesce(auth.jwt() ->> 'email', '')))
  on conflict (email) do update
  set role = excluded.role,
      is_active = excluded.is_active,
      updated_at = now();
end;
$$;

revoke all on function public.get_my_landlord_access() from public;
revoke all on function public.list_landlord_access() from public;
revoke all on function public.set_landlord_access(text, text, boolean) from public;
grant execute on function public.get_my_landlord_access() to authenticated;
grant execute on function public.list_landlord_access() to authenticated;
grant execute on function public.set_landlord_access(text, text, boolean) to authenticated;

-- Bootstrap the first administrator. This email must match the Supabase Auth login.
insert into public.landlord_access (email, role, is_active)
values ('larrypaullague@gmail.com', 'admin', true)
on conflict (email) do update
set role = 'admin', is_active = true, updated_at = now();

notify pgrst, 'reload schema';
