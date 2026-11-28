-- Let unauthenticated tenants validate a QR code through a narrowly scoped
-- function. Visitors do not receive direct access to either table.
-- Also apply the signed-in app's table permissions. Safe to rerun.

grant select, insert, update, delete on public.properties, public.leases to authenticated;
grant select, update on public.tenants to authenticated;
grant select, insert, update on public.registration_tokens, public.payments to authenticated;
revoke insert on public.tenants from authenticated;

revoke all on public.registration_tokens from anon;
revoke select (property_id, token, is_active, expires_at) on public.registration_tokens from anon;
revoke all on public.properties from anon;
revoke select (id, name, address, unit_name, monthly_rent) on public.properties from anon;

drop policy if exists "Public can view properties with active registration tokens" on public.properties;
drop function if exists public.has_active_registration_token(uuid);

create or replace function public.get_registration_property(p_token text)
returns table (
  property_id uuid,
  name text,
  address text,
  unit_name text,
  monthly_rent numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.name, p.address, p.unit_name, p.monthly_rent
  from public.registration_tokens as token
  join public.properties as p on p.id = token.property_id
  where token.token = p_token
    and token.is_active = true
    and token.expires_at > now()
    and token.use_count < token.max_uses;
$$;

revoke all on function public.get_registration_property(text) from public;
grant execute on function public.get_registration_property(text) to anon, authenticated;

-- Tenant submission also needs to read and consume its token, then create a
-- tenant and pending lease. Run it as the function owner so public visitors
-- do not need direct table access.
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
returns table (success boolean, message text, tenant_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token record;
  v_now timestamptz := now();
begin
  select * into v_token
  from public.registration_tokens
  where token = p_token
    and is_active = true
    and expires_at > v_now
    and use_count < max_uses
    and property_id = p_property_id
  for update;

  if not found then
    return query select false, 'Invalid or expired QR token', null::uuid;
    return;
  end if;

  if exists (select 1 from public.tenants where email = p_email) then
    return query select false, 'Email is already registered', null::uuid;
    return;
  end if;

  insert into public.tenants (
    property_id, full_name, email, phone, id_number,
    emergency_contact_name, emergency_contact_phone, address, status
  ) values (
    p_property_id, p_full_name, p_email, p_phone, p_id_number,
    p_emergency_contact_name, p_emergency_contact_phone, p_address, 'pending'
  ) returning id into tenant_id;

  update public.registration_tokens
  set use_count = use_count + 1
  where id = v_token.id;

  insert into public.leases (property_id, tenant_id, status)
  values (p_property_id, tenant_id, 'pending');

  return query select true, 'Tenant profile created successfully. Awaiting landlord approval.', tenant_id;
end;
$$;

revoke all on function public.register_tenant_via_qr(text, uuid, text, text, text, text, text, text, text) from public;
grant execute on function public.register_tenant_via_qr(text, uuid, text, text, text, text, text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
