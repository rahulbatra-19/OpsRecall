-- Existing OpsRecall schema (UUID document IDs, 768-dimensional vectors).
-- Run in Supabase SQL Editor before deploying this branch.
-- Old documents remain intact but are not exposed to new workspaces.
begin;

alter table public.documents add column if not exists workspace_id text;

-- Replace global duplicate detection with per-workspace duplicate detection.
alter table public.documents drop constraint if exists documents_content_hash_key;
drop index if exists public.documents_content_hash_key;
create unique index if not exists documents_workspace_content_hash_idx
  on public.documents (workspace_id, content_hash) where workspace_id is not null;

create index if not exists documents_created_at_idx on public.documents (created_at);

-- Ensure removing a document also removes its chunks and vectors.
-- The original schema already has ON DELETE CASCADE; reapply that FK explicitly.
alter table public.document_chunks
  drop constraint if exists document_chunks_document_id_fkey;
alter table public.document_chunks
  add constraint document_chunks_document_id_fkey
    foreign key (document_id) references public.documents(id) on delete cascade;

-- Full-text search prerequisites (skip creation when already present).
alter table public.document_chunks add column if not exists content_tsv tsvector
  generated always as (to_tsvector('english', coalesce(content, ''))) stored;
create index if not exists document_chunks_content_tsv_gin_idx
  on public.document_chunks using gin (content_tsv);

-- All database access must go through the Next.js server.
alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
revoke all on table public.documents, public.document_chunks
  from public, anon, authenticated;
grant select, insert, update, delete on public.documents, public.document_chunks to service_role;

-- Disable old unscoped search signatures before installing workspace-scoped ones.
drop function if exists public.match_document_chunks(extensions.vector, integer, uuid);
drop function if exists public.hybrid_match_document_chunks(
  extensions.vector, text, integer, uuid, integer, integer
);
-- A previously installed overload must not provide an unscoped bypass.
do $$
declare f record;
begin
  for f in select oid::regprocedure as signature from pg_proc
    where pronamespace = 'public'::regnamespace
      and proname in ('match_document_chunks', 'hybrid_match_document_chunks')
      and prokind = 'f'
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.signature);
  end loop;
end $$;

create or replace function public.match_document_chunks(
  query_embedding extensions.vector(768),
  filter_workspace_id text,
  match_count integer default 5,
  filter_document_id uuid default null
)
returns table (
  id uuid,
  document_id uuid,
  filename text,
  content text,
  chunk_index integer,
  similarity double precision,
  metadata jsonb
)
language sql stable security invoker
set search_path = pg_catalog, public, extensions
as $$
  select dc.id, dc.document_id, d.filename, dc.content, dc.chunk_index,
    (1 - (dc.embedding <=> query_embedding))::double precision, dc.metadata
  from public.document_chunks dc
  join public.documents d on d.id = dc.document_id
  where d.workspace_id = filter_workspace_id
    and (filter_document_id is null or dc.document_id = filter_document_id)
  order by dc.embedding <=> query_embedding, dc.id
  limit least(greatest(match_count, 1), 100);
$$;

create or replace function public.hybrid_match_document_chunks(
  query_embedding extensions.vector(768),
  query_text text,
  filter_workspace_id text,
  match_count integer default 5,
  filter_document_id uuid default null,
  rrf_k integer default 60,
  candidate_count integer default 40
)
returns table (
  id uuid,
  document_id uuid,
  filename text,
  content text,
  chunk_index integer,
  similarity double precision,
  metadata jsonb
)
language sql stable security invoker
set search_path = pg_catalog, public, extensions
as $$
  with vector_candidates as (
    select dc.id, dc.embedding <=> query_embedding as distance
    from public.document_chunks dc
    join public.documents d on d.id = dc.document_id
    where d.workspace_id = filter_workspace_id
      and (filter_document_id is null or dc.document_id = filter_document_id)
    order by dc.embedding <=> query_embedding
    limit least(greatest(candidate_count, match_count, 1), 200)
  ),
  vector_ranked as (
    select vc.id, row_number() over (order by vc.distance, vc.id) as rank
    from vector_candidates vc
  ),
  fts_candidates as (
    select dc.id, ts_rank_cd(dc.content_tsv, websearch_to_tsquery('english', query_text)) as score
    from public.document_chunks dc
    join public.documents d on d.id = dc.document_id
    where d.workspace_id = filter_workspace_id
      and (filter_document_id is null or dc.document_id = filter_document_id)
      and dc.content_tsv @@ websearch_to_tsquery('english', query_text)
    order by score desc
    limit least(greatest(candidate_count, match_count, 1), 200)
  ),
  fts_ranked as (
    select fc.id, row_number() over (order by fc.score desc, fc.id) as rank
    from fts_candidates fc
  ),
  fused as (
    select coalesce(v.id, f.id) as id,
      coalesce(1.0 / (greatest(rrf_k, 1) + v.rank), 0)
      + coalesce(1.0 / (greatest(rrf_k, 1) + f.rank), 0) as rrf_score
    from vector_ranked v full outer join fts_ranked f on f.id = v.id
  )
  select dc.id, dc.document_id, d.filename, dc.content, dc.chunk_index,
    (1 - (dc.embedding <=> query_embedding))::double precision, dc.metadata
  from fused
  join public.document_chunks dc on dc.id = fused.id
  join public.documents d on d.id = dc.document_id
  where d.workspace_id = filter_workspace_id
  order by fused.rrf_score desc, dc.id
  limit least(greatest(match_count, 1), 100);
$$;

revoke all on function public.match_document_chunks(
  extensions.vector, text, integer, uuid
) from public, anon, authenticated;
grant execute on function public.match_document_chunks(
  extensions.vector, text, integer, uuid
) to service_role;

revoke all on function public.hybrid_match_document_chunks(
  extensions.vector, text, text, integer, uuid, integer, integer
) from public, anon, authenticated;
grant execute on function public.hybrid_match_document_chunks(
  extensions.vector, text, text, integer, uuid, integer, integer
) to service_role;

notify pgrst, 'reload schema';
commit;
