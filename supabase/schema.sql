-- ============================================
-- Rental Tracking System - Supabase Schema
-- Run this in the Supabase SQL Editor
-- ============================================

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------
-- 1. PROPERTIES (owned by landlord)
-- ---------------------------------------------------------
create table properties (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  name text not null,
  address text,
  unit_name text,
  monthly_rent numeric,
  status text default 'active',
  created_at timestamptz default now()
);

-- ---------------------------------------------------------
-- 2. REGISTRATION TOKENS (QR codes for tenant self-signup)
-- ---------------------------------------------------------
create table registration_tokens (
  id uuid default gen_random_uuid() primary key,
  property_id uuid references properties(id) on delete cascade,
  token text unique not null,
  expires_at timestamptz not null,
  max_uses integer default 1,
  use_count integer default 0,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- ---------------------------------------------------------
-- 3. TENANTS (self-registered via QR, approved by landlord)
-- ---------------------------------------------------------
create table tenants (
  id uuid default gen_random_uuid() primary key,
  property_id uuid references properties(id),
  full_name text not null,
  email text unique not null,
  phone text,
  id_number text,
  emergency_contact_name text,
  emergency_contact_phone text,
  address text,
  status text default 'pending', -- pending, active, inactive
  created_at timestamptz default now()
);

-- ---------------------------------------------------------
-- 4. LEASES
-- ---------------------------------------------------------
create table leases (
  id uuid default gen_random_uuid() primary key,
  property_id uuid references properties(id),
  tenant_id uuid references tenants(id),
  start_date date,
  end_date date,
  monthly_rent numeric,
  advance_rent numeric not null default 0,
  deposit_amount numeric default 0,
  rent_due_day integer not null default 1 check (rent_due_day between 1 and 31),
  status text default 'pending',
  created_at timestamptz default now()
);

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

alter table properties enable row level security;
alter table registration_tokens enable row level security;
alter table tenants enable row level security;
alter table leases enable row level security;

-- Properties: owners can manage their own
create policy "Users can view their own properties" on properties
  for select using (auth.uid() = user_id);

create policy "Users can insert their own properties" on properties
  for insert with check (auth.uid() = user_id);

create policy "Users can update their own properties" on properties
  for update using (auth.uid() = user_id);

-- Registration tokens: owners can manage their own
create policy "Owners can view tokens for their properties" on registration_tokens
  for select using (
    exists (select 1 from properties where properties.id = registration_tokens.property_id and properties.user_id = auth.uid())
  );

create policy "Owners can insert tokens for their properties" on registration_tokens
  for insert with check (
    exists (select 1 from properties where properties.id = registration_tokens.property_id and properties.user_id = auth.uid())
  );

create policy "Owners can update tokens for their properties" on registration_tokens
  for update using (
    exists (select 1 from properties where properties.id = registration_tokens.property_id and properties.user_id = auth.uid())
  );

-- Public can read active tokens (for QR validation)
create policy "Public can view active registration tokens" on registration_tokens
  for select using (is_active = true and expires_at > now());

-- Tenants: public can insert (self-registration); owners can view their property tenants
create policy "Public can insert tenant profile" on tenants
  for insert with check (true);

create policy "Owners can view tenants of their properties" on tenants
  for select using (
    exists (select 1 from properties where properties.id = tenants.property_id and properties.user_id = auth.uid())
  );

create policy "Owners can update tenants of their properties" on tenants
  for update using (
    exists (select 1 from properties where properties.id = tenants.property_id and properties.user_id = auth.uid())
  );

create policy "Owners can delete tenants of their properties" on tenants
  for delete using (
    exists (select 1 from properties where properties.id = tenants.property_id and properties.user_id = auth.uid())
  );

-- Leases: owners can manage leases for their properties
create policy "Owners can manage leases for their properties" on leases
  for all using (
    exists (select 1 from properties where properties.id = leases.property_id and properties.user_id = auth.uid())
  );

-- ============================================
-- SECURITY DEFINER FUNCTION: Tenant self-registration
-- ============================================
-- Called from frontend via supabase.rpc('register_tenant_via_qr', {...})
-- This atomically validates the QR token, creates the tenant, and increments usage.

create or replace function public.register_tenant_via_qr(
  p_token text,
  p_property_id uuid,
  p_full_name text,
  p_email text,
  p_phone text,
  p_id_number text,
  p_emergency_contact_name text,
  p_emergency_contact_phone text,
  p_address text
)
returns table (
  success boolean,
  message text,
  tenant_id uuid
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token record;
  v_now timestamptz := now();
begin
  -- Lock and validate the token
  select * into v_token
  from registration_tokens
  where token = p_token
    and is_active = true
    and expires_at > v_now
    and use_count < max_uses
    and property_id = p_property_id
  for update;

  if not found then
    return query select false, 'Invalid or expired QR token', null;
    return;
  end if;

  -- Prevent duplicate email
  if exists (select 1 from tenants where email = p_email) then
    return query select false, 'Email is already registered', null;
    return;
  end if;

  -- Create the tenant profile (status = pending for landlord approval)
  insert into tenants (
    property_id, full_name, email, phone, id_number,
    emergency_contact_name, emergency_contact_phone, address, status
  )
  values (
    p_property_id, p_full_name, p_email, p_phone, p_id_number,
    p_emergency_contact_name, p_emergency_contact_phone, p_address, 'pending'
  )
  returning id into tenant_id;

  -- Increment token usage counter
  update registration_tokens
  set use_count = use_count + 1
  where id = v_token.id;

  -- Optionally auto-create a pending lease
  insert into leases (property_id, tenant_id, status)
  values (p_property_id, tenant_id, 'pending');

  return query select true, 'Tenant profile created successfully. Awaiting landlord approval.', tenant_id;
end;
$$;

revoke all on function public.register_tenant_via_qr(text, uuid, text, text, text, text, text, text, text) from public;
grant execute on function public.register_tenant_via_qr(text, uuid, text, text, text, text, text, text, text) to anon, authenticated;

-- Refresh PostgREST so the frontend sees the newly created public tables.
notify pgrst, 'reload schema';
