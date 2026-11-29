-- Migration: Create public.raphael_datasets for RC-1 Training Dataset Feeder (/workspace)

create extension if not exists pgcrypto;

create table if not exists public.raphael_datasets (
  id uuid primary key default gen_random_uuid(),
  module text not null check (
    module in ('ToM-Sensor', 'BROCA-BRIDGE', 'DSL-Solver', 'SAS-Engine')
  ),
  input_text text not null check (
    char_length(btrim(input_text)) > 0 and char_length(input_text) <= 12000
  ),
  reasoning_or_tone text check (
    reasoning_or_tone is null or char_length(reasoning_or_tone) <= 8000
  ),
  target_output text not null check (
    char_length(btrim(target_output)) > 0 and char_length(target_output) <= 12000
  ),
  status text not null default 'RAW' check (
    status in ('RAW', 'VERIFIED')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_raphael_datasets_created_at
  on public.raphael_datasets (created_at desc);

create index if not exists idx_raphael_datasets_module_created_at
  on public.raphael_datasets (module, created_at desc);

create index if not exists idx_raphael_datasets_status
  on public.raphael_datasets (status);

-- Defense-in-depth: Enable Row Level Security (RLS) and revoke direct anon/authenticated grants.
-- All reads/writes are mediated server-side via Next.js API routes + SUPABASE_SERVICE_ROLE_KEY.
alter table public.raphael_datasets enable row level security;
revoke all on table public.raphael_datasets from anon, authenticated;
