-- Apply in Supabase SQL Editor to store advance rent and allow due days 1–31.
alter table public.leases
  add column if not exists advance_rent numeric not null default 0;

alter table public.leases
  drop constraint if exists leases_rent_due_day_check;

alter table public.leases
  add constraint leases_rent_due_day_check
  check (rent_due_day between 1 and 31);
