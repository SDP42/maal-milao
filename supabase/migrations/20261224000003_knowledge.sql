-- What the assistant may say about the app and shop rules, searchable by meaning.
create extension if not exists vector with schema extensions;

create table public.knowledge (
  id text primary key,
  title text not null,
  body text not null,
  source text,
  url text,
  embedding extensions.vector(768) not null,
  updated_at timestamptz not null default now()
);
create index knowledge_meaning on public.knowledge using hnsw (embedding extensions.vector_cosine_ops);

alter table public.knowledge enable row level security;
revoke all on public.knowledge from anon, authenticated;
grant select, insert, update, delete on public.knowledge to service_role;

create function public.match_knowledge(query extensions.vector(768), min_score float, max_rows int)
returns table (id text, score float)
language sql stable set search_path = ''
as $$
  select k.id, 1 - (k.embedding operator(extensions.<=>) query) as score
  from public.knowledge k
  where 1 - (k.embedding operator(extensions.<=>) query) >= min_score
  order by k.embedding operator(extensions.<=>) query
  limit max_rows;
$$;
revoke all on function public.match_knowledge from public, anon, authenticated;
grant execute on function public.match_knowledge to service_role;
