-- Customer feedback, reached only through our server.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  shop_code text not null check (shop_code ~ '^[0-9a-f]{20}$'),
  body text not null check (char_length(body) between 1 and 300),
  kind text not null check (kind in ('damaged', 'expired', 'not_found', 'price', 'praise', 'other')),
  item text check (char_length(item) <= 80)
);
create index feedback_shop on public.feedback (shop_code, created_at desc);

-- No policies on purpose: the public keys can read and write nothing.
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant select, insert on public.feedback to service_role;
