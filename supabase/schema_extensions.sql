-- ============================================
-- Rental Tracking System - Schema Extensions
-- Run this AFTER supabase/schema.sql
-- ============================================

-- ---------------------------------------------------------
-- 5. PAYMENTS (rent collection tracking)
-- ---------------------------------------------------------
create table payments (
  id uuid default gen_random_uuid() primary key,
  lease_id uuid references leases(id) on delete cascade,
  tenant_id uuid references tenants(id) on delete cascade,
  property_id uuid references properties(id) on delete cascade,
  amount numeric not null,
  due_date date not null,
  payment_date date,
  payment_method text check (payment_method in ('cash','bank_transfer','online','check','gcash','paymaya')),
  status text default 'pending' check (status in ('pending','paid','partial','overdue')),
  late_fee numeric default 0,
  receipt_url text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ---------------------------------------------------------
-- 6. MAINTENANCE REQUESTS
-- ---------------------------------------------------------
create table maintenance_requests (
  id uuid default gen_random_uuid() primary key,
  property_id uuid references properties(id) on delete cascade,
  tenant_id uuid references tenants(id) on delete cascade,
  title text not null,
  description text,
  category text check (category in ('plumbing','electrical','cleaning','pest_control','appliance','structural','other')),
  priority text default 'medium' check (priority in ('low','medium','high','urgent')),
  status text default 'open' check (status in ('open','in_progress','completed','cancelled')),
  assigned_vendor text,
  estimated_cost numeric,
  actual_cost numeric,
  completed_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ---------------------------------------------------------
-- 7. EXPENSES (landlord operating expenses)
-- ---------------------------------------------------------
create table expenses (
  id uuid default gen_random_uuid() primary key,
  property_id uuid references properties(id) on delete cascade,
  category text check (category in ('maintenance','utilities','tax','insurance','marketing','supplies','other')),
  amount numeric not null,
  expense_date date not null,
  description text,
  receipt_url text,
  created_at timestamptz default now()
);


-- ---------------------------------------------------------
-- ROW LEVEL SECURITY for new tables
-- ---------------------------------------------------------
alter table payments enable row level security;
alter table maintenance_requests enable row level security;
alter table expenses enable row level security;

-- Payments: owners manage their property payments
create policy "Owners can select payments for their properties" on payments
  for select using (
    exists (select 1 from properties where properties.id = payments.property_id and properties.user_id = auth.uid())
  );

create policy "Owners can insert payments for their properties" on payments
  for insert with check (
    exists (select 1 from properties where properties.id = payments.property_id and properties.user_id = auth.uid())
  );

create policy "Owners can update payments for their properties" on payments
  for update using (
    exists (select 1 from properties where properties.id = payments.property_id and properties.user_id = auth.uid())
  );

-- Maintenance requests: owners manage; tenants can insert/view
create policy "Owners can manage maintenance for their properties" on maintenance_requests
  for all using (
    exists (select 1 from properties where properties.id = maintenance_requests.property_id and properties.user_id = auth.uid())
  );


-- ============================================
-- SECURITY DEFINER FUNCTION: Record rent payment
-- ============================================
create or replace function public.record_rent_payment(
  p_lease_id uuid,
  p_amount numeric,
  p_payment_date date default current_date,
  p_payment_method text default 'cash',
  p_late_fee numeric default 0,
  p_receipt_url text default null,
  p_notes text default null
)
returns table (
  success boolean,
  message text,
  payment_id uuid
)
language plpgsql
as $$
declare
  v_lease record;
  v_payment_id uuid;
  v_now timestamptz := now();
begin
  select * into v_lease
  from leases
  where id = p_lease_id
  for update;

  if not found then
    return query select false, 'Lease not found', null;
  end if;

  insert into payments (
    lease_id, tenant_id, property_id, amount, due_date,
    payment_date, payment_method, status, late_fee,
    receipt_url, notes, created_at, updated_at
  )
  values (
    p_lease_id, v_lease.tenant_id, v_lease.property_id,
    p_amount, v_lease.start_date,
    p_payment_date, p_payment_method,
    case when p_amount > 0 then 'paid' else 'pending' end,
    p_late_fee, p_receipt_url, p_notes, v_now, v_now
  )
  returning id into v_payment_id;

  return query select true, 'Payment recorded successfully', v_payment_id;
end;
$$;

-- ============================================
-- SECURITY DEFINER FUNCTION: Submit maintenance request
-- ============================================
create or replace function public.submit_maintenance_request(
  p_property_id uuid,
  p_tenant_id uuid,
  p_title text,
  p_description text,
  p_category text,
  p_priority text
)
returns table (
  success boolean,
  message text,
  request_id uuid
)
language plpgsql
as $$
declare
  v_request_id uuid;
begin
  insert into maintenance_requests (
    property_id, tenant_id, title, description,
    category, priority, status, created_at, updated_at
  )
  values (
    p_property_id, p_tenant_id, p_title, p_description,
    p_category, p_priority, 'open', now(), now()
  )
  returning id into v_request_id;

  return query select true, 'Maintenance request submitted', v_request_id;
end;
$$;

-- ============================================
-- VIEW: Financial summary per property
-- ============================================
create or replace view v_property_financials as
select
  p.id as property_id,
  p.name as property_name,
  p.unit_name,
  p.monthly_rent,
  count(distinct t.id) as tenant_count,
  count(distinct case when t.status = 'active' then t.id end) as active_tenants,
  coalesce(sum(pay.amount) filter (where pay.status = 'paid'), 0) as total_paid,
  coalesce(sum(pay.amount) filter (where pay.status = 'overdue'), 0) as total_overdue,
  coalesce(sum(ex.amount), 0) as total_expenses,
  (coalesce(sum(pay.amount) filter (where pay.status = 'paid'), 0) - coalesce(sum(ex.amount), 0)) as net_income
from properties p
left join tenants t on t.property_id = p.id
left join payments pay on pay.property_id = p.id
left join expenses ex on ex.property_id = p.id
group by p.id, p.name, p.unit_name, p.monthly_rent;

grant select on v_property_financials to authenticated;
create policy "Tenants can insert maintenance for their property" on maintenance_requests
  for insert with check (true);

create policy "Tenants can view maintenance for their property" on maintenance_requests
  for select using (true);

-- Expenses: owners only
create policy "Owners can manage expenses for their properties" on expenses
  for all using (
    exists (select 1 from properties where properties.id = expenses.property_id and properties.user_id = auth.uid())
  );
-- ---------------------------------------------------------
-- ENHANCE LEASES with more fields
-- ---------------------------------------------------------
alter table leases add column if not exists deposit_amount numeric default 0;
alter table leases add column if not exists advance_rent numeric not null default 0;
alter table leases add column if not exists deposit_returned boolean default false;
alter table leases add column if not exists rent_increase_percent numeric default 0;
alter table leases add column if not exists renewal_notice_days integer default 30;
alter table leases add column if not exists signed_lease_url text;
alter table leases add column if not exists rent_due_day integer not null default 1 check (rent_due_day between 1 and 31);

-- A payment is dated to the lease's configured due day in the month it was received.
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
  v_due_date date;
begin
  select * into v_lease from leases where id = p_lease_id for update;
  if not found then
    return query select false, 'Lease not found', null;
    return;
  end if;
  if p_amount <= 0 then
    return query select false, 'Payment amount must be greater than zero', null;
    return;
  end if;

  v_due_date := date_trunc('month', coalesce(p_payment_date, current_date))::date
    + least(coalesce(v_lease.rent_due_day, 1),
      extract(day from (date_trunc('month', coalesce(p_payment_date, current_date)) + interval '1 month - 1 day'))::integer) - 1;

  insert into payments (lease_id, tenant_id, property_id, amount, due_date, payment_date,
    payment_method, status, late_fee, receipt_url, notes, created_at, updated_at)
  values (p_lease_id, v_lease.tenant_id, v_lease.property_id, p_amount, v_due_date,
    p_payment_date, p_payment_method, 'paid', p_late_fee, p_receipt_url, p_notes, now(), now())
  returning id into v_payment_id;
  return query select true, 'Payment recorded successfully', v_payment_id;
end;
$$;

-- Refresh PostgREST after all extension tables, functions, and lease fields exist.
notify pgrst, 'reload schema';
