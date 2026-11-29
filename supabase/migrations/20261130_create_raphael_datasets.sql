-- Migration: Create public.raphael_datasets for RC-1 Training Dataset Feeder (/workspace)

create extension if not exists pgcrypto;

create table if not exists public.raphael_datasets (
  id uuid primary key default gen_random_uuid(),
  module text not null check (
    module in ('ToM-Sensor', 'BROCA-BRIDGE', 'DSL-Solver', 'SAS-Engine')
  ),
  input_text text not null,
  reasoning_or_tone text,
  target_output text not null,
  status text not null default 'RAW' check (
    status in ('RAW', 'VERIFIED')
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_raphael_datasets_module_created_at
  on public.raphael_datasets (module, created_at desc);

create index if not exists idx_raphael_datasets_status
  on public.raphael_datasets (status);

-- Enable Row Level Security (RLS).
-- No anon/public policies are granted: all reads/writes are mediated server-side
-- through Next.js API routes authenticated via HttpOnly session cookie + SUPABASE_SERVICE_ROLE_KEY.
alter table public.raphael_datasets enable row level security;
