-- Goossens Heftrucks BV — Module 2: Service Requests (Simplified QR Intake Log)
-- Run once in your Supabase SQL Editor when ready to persist QR submissions in Postgres.

create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  reference_no text unique not null,
  machine_code text not null,
  machine_category text not null default 'forklift',
  machine_brand text not null default 'still',
  operational_status text not null default 'usable',
  request_type text not null default 'breakdown',
  company_location text not null default '',
  hour_meter int,
  contact_name text not null,
  contact_phone text not null,
  description text not null default '',
  photo_urls jsonb not null default '[]'::jsonb,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

alter table public.service_requests
  add column if not exists machine_category text not null default 'forklift',
  add column if not exists machine_brand text not null default 'still',
  add column if not exists operational_status text not null default 'usable',
  add column if not exists request_type text not null default 'breakdown',
  add column if not exists company_location text not null default '',
  add column if not exists hour_meter int;

create index if not exists service_requests_created_at_idx
  on public.service_requests (created_at desc);

create index if not exists service_requests_machine_code_idx
  on public.service_requests (machine_code);

alter table public.service_requests enable row level security;

grant select, insert, update, delete on table public.service_requests to service_role;
