-- Allow landlords to delete tenant profiles associated with their properties.
-- Existing lease/payment foreign keys may prevent deletion when history is linked.
create policy "Owners can delete tenants of their properties" on public.tenants
  for delete using (
    exists (
      select 1
      from public.properties
      where properties.id = tenants.property_id
        and properties.user_id = auth.uid()
    )
  );
