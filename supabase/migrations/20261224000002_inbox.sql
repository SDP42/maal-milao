-- Counts sent by a helper and answers sent by a supplier. Reached only through our server.
create table public.inbox (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  code text not null check (code ~ '^[0-9a-f]{20}$'),
  body jsonb not null check (pg_column_size(body) < 16000)
);
create index inbox_code on public.inbox (code, created_at desc);

alter table public.inbox enable row level security;
revoke all on public.inbox from anon, authenticated;
grant select, insert on public.inbox to service_role;
