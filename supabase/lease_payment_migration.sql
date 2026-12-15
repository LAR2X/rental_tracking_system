-- Run this in Supabase SQL Editor after the base rental schema and payments table exist.
-- Safe to rerun: the column is added only when missing and the RPC is replaced in place.

alter table public.leases
  add column if not exists rent_due_day integer not null default 1;

alter table public.leases
  add column if not exists advance_rent numeric not null default 0;

alter table public.leases
  drop constraint if exists leases_rent_due_day_check;

alter table public.leases
  add constraint leases_rent_due_day_check check (rent_due_day between 1 and 31);

create or replace function public.record_rent_payment(
  p_lease_id uuid,
  p_amount numeric,
  p_payment_date date default current_date,
  p_payment_method text default 'cash',
  p_late_fee numeric default 0,
  p_receipt_url text default null,
  p_notes text default null
)
returns table (success boolean, message text, payment_id uuid)
language plpgsql
as $$
declare
  v_lease record;
  v_payment_id uuid;
  v_payment_date date := coalesce(p_payment_date, current_date);
  v_due_date date;
begin
  select * into v_lease
  from public.leases
  where id = p_lease_id
  for update;

  if not found then
    return query select false, 'Lease not found', null::uuid;
    return;
  end if;

  if p_amount is null or p_amount <= 0 then
    return query select false, 'Payment amount must be greater than zero', null::uuid;
    return;
  end if;

  v_due_date := date_trunc('month', v_payment_date)::date
    + least(
      coalesce(v_lease.rent_due_day, 1),
      extract(day from (date_trunc('month', v_payment_date) + interval '1 month - 1 day'))::integer
    ) - 1;

  insert into public.payments (
    lease_id, tenant_id, property_id, amount, due_date, payment_date,
    payment_method, status, late_fee, receipt_url, notes, created_at, updated_at
  ) values (
    p_lease_id, v_lease.tenant_id, v_lease.property_id, p_amount, v_due_date,
    v_payment_date, p_payment_method, 'paid', coalesce(p_late_fee, 0),
    p_receipt_url, p_notes, now(), now()
  )
  returning id into v_payment_id;

  return query select true, 'Payment recorded successfully', v_payment_id;
end;
$$;
