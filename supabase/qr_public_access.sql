-- Let unauthenticated tenants validate a QR code through a narrowly scoped
-- function. Visitors do not receive direct access to either table.
-- Safe to rerun.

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

notify pgrst, 'reload schema';
