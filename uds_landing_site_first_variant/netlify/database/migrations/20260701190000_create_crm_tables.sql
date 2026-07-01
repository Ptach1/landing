create extension if not exists pgcrypto;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),

  name text not null,
  contact text not null,
  phone text,
  telegram text,
  email text,

  company text,
  category text,
  marketplace text,
  source text not null default 'site',

  monthly_orders integer not null default 0,
  avg_check integer not null default 0,
  monthly_revenue integer not null default 0,

  goals text[] not null default '{}',
  repeat_purchase text,
  store_url text,
  comment text,
  notes text,

  status text not null default 'new' check (
    status in (
      'new',
      'contact',
      'demo_scheduled',
      'demo_done',
      'trial',
      'payment',
      'implementation',
      'paused',
      'lost'
    )
  ),

  priority text not null default 'warm' check (priority in ('hot', 'warm', 'cold')),
  next_action text,
  next_action_at date,
  assigned_to text,

  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_status_idx on public.leads(status);
create index if not exists leads_priority_idx on public.leads(priority);
create index if not exists leads_source_idx on public.leads(source);
create index if not exists leads_next_action_at_idx on public.leads(next_action_at);
create index if not exists leads_created_at_idx on public.leads(created_at desc);

create table if not exists public.lead_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  event_type text not null,
  event_text text,
  old_status text,
  new_status text,
  created_by text,
  created_at timestamptz not null default now()
);

create index if not exists lead_events_lead_id_idx on public.lead_events(lead_id);
create index if not exists lead_events_created_at_idx on public.lead_events(created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists leads_set_updated_at on public.leads;

create trigger leads_set_updated_at
before update on public.leads
for each row
execute function public.set_updated_at();
