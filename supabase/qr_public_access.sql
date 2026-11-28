-- Allow unauthenticated tenants to validate an active QR code and see only
-- the property details displayed on the registration form.
-- Safe to rerun.

grant select (property_id) on public.registration_tokens to anon;
grant select (id, name, address, unit_name, monthly_rent) on public.properties to anon;

create or replace function public.has_active_registration_token(p_property_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.registration_tokens
    where registration_tokens.property_id = p_property_id
      and registration_tokens.is_active = true
      and registration_tokens.expires_at > now()
      and registration_tokens.use_count < registration_tokens.max_uses
  );
$$;

revoke all on function public.has_active_registration_token(uuid) from public;
grant execute on function public.has_active_registration_token(uuid) to anon;

drop policy if exists "Public can view properties with active registration tokens" on public.properties;
create policy "Public can view properties with active registration tokens" on public.properties
  for select to anon using (public.has_active_registration_token(properties.id));

notify pgrst, 'reload schema';
