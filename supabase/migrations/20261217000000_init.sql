-- Rightsize schema. Apply with the Supabase CLI (`supabase db push`) or paste
-- into the SQL editor. The app talks to these tables only from the server,
-- with the service-role key; row level security is on with no policies, so
-- the public anon key can read or write nothing.

-- Public reports: workload + computed result only. No contact details here.
create table if not exists public.reports (
  id          text primary key check (id ~ '^[A-Za-z0-9]{10}$'),
  created_at  timestamptz not null default now(),
  workload    jsonb not null,
  result      jsonb not null
);

-- Leads: kept apart from reports so a public report can never leak them.
create table if not exists public.leads (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  report_id   text not null references public.reports (id) on delete cascade,
  kind        text not null check (kind in ('report', 'price-alert')),
  email       text not null check (char_length(email) <= 254),
  company     text check (char_length(company) <= 120),
  role        text check (char_length(role) <= 120),
  spend_band  text,
  wants_call  boolean not null default false
);
create index if not exists leads_report_id_idx on public.leads (report_id);

-- Fixed-window rate limit counters, keyed by route + hashed IP.
create table if not exists public.rate_limits (
  bucket        text not null,
  window_start  timestamptz not null,
  hits          integer not null default 0,
  primary key (bucket, window_start)
);

-- LLM spend per UTC day, in USD. Reservations are added before each call and
-- corrected to the real cost afterwards.
create table if not exists public.llm_spend (
  day        date primary key,
  spent_usd  numeric(12, 6) not null default 0,
  calls      integer not null default 0
);

alter table public.reports     enable row level security;
alter table public.leads       enable row level security;
alter table public.rate_limits enable row level security;
alter table public.llm_spend   enable row level security;

-- Count one hit; true while the bucket is within its limit for this window.
create or replace function public.hit_rate_limit(p_bucket text, p_window_seconds integer, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into rate_limits as r (bucket, window_start, hits)
  values (p_bucket || ':' || p_window_seconds, v_window, 1)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;

  -- Opportunistic cleanup so the table doesn't grow forever.
  delete from rate_limits where window_start < now() - interval '2 days';

  return v_hits <= p_limit;
end;
$$;

-- Atomically reserve spend for today if it stays within the cap. The row lock
-- taken by the upsert serialises concurrent reservations, so two requests can
-- never both squeeze under the cap.
create or replace function public.reserve_llm_spend(p_amount numeric, p_cap numeric)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_spent numeric;
begin
  insert into llm_spend (day) values (v_day) on conflict (day) do nothing;
  select spent_usd into v_spent from llm_spend where day = v_day for update;
  if v_spent + p_amount > p_cap then
    return false;
  end if;
  update llm_spend set spent_usd = spent_usd + p_amount, calls = calls + 1 where day = v_day;
  return true;
end;
$$;

-- Replace a reservation with what the call actually cost.
create or replace function public.settle_llm_spend(p_reserved numeric, p_actual numeric)
returns void
language sql
security definer
set search_path = public
as $$
  update llm_spend
  set spent_usd = greatest(0, spent_usd - p_reserved + p_actual)
  where day = (now() at time zone 'utc')::date;
$$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.reserve_llm_spend(numeric, numeric) from public, anon, authenticated;
revoke all on function public.settle_llm_spend(numeric, numeric) from public, anon, authenticated;
