-- Remove a tenant profile while preserving lease, payment, and maintenance history.
-- Run this migration in the Supabase SQL Editor.
create or replace function public.delete_tenant_profile(p_tenant_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_property_id uuid;
begin
  select property_id into v_property_id
  from public.tenants
  where id = p_tenant_id;

  if not found or v_property_id is null or not exists (
    select 1 from public.properties
    where id = v_property_id and user_id = auth.uid()
  ) then
    raise exception 'Tenant not found or you do not have permission to delete this tenant.';
  end if;

  -- Keep financial and lease records, but clear their link to the deleted profile.
  update public.leases set tenant_id = null where tenant_id = p_tenant_id;
  update public.payments set tenant_id = null where tenant_id = p_tenant_id;
  update public.maintenance_requests set tenant_id = null where tenant_id = p_tenant_id;
  delete from public.tenants where id = p_tenant_id;
end;
$$;

revoke all on function public.delete_tenant_profile(uuid) from public, anon;
grant execute on function public.delete_tenant_profile(uuid) to authenticated;
