-- Run in the existing OpsRecall Supabase SQL Editor before enabling hybrid search.
-- Assumes the existing documents/document_chunks tables, UUID IDs, and 768-dimension embeddings.
-- No document rows, embeddings, existing RPCs, table grants or RLS policies are replaced.
begin;

alter table public.document_chunks
  add column if not exists content_tsv tsvector
  generated always as (to_tsvector('english', coalesce(content, ''))) stored;

create index if not exists document_chunks_content_tsv_gin_idx
  on public.document_chunks using gin (content_tsv);

create or replace function public.hybrid_match_document_chunks(
  query_embedding extensions.vector(768),
  query_text text,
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
language sql
stable
security invoker
set search_path = pg_catalog, public, extensions
as $$
  with vector_candidates as (
    select dc.id, dc.embedding <=> query_embedding as distance
    from public.document_chunks dc
    where filter_document_id is null or dc.document_id = filter_document_id
    order by dc.embedding <=> query_embedding
    limit greatest(candidate_count, match_count, 1)
  ),
  vector_ranked as (
    select vc.id, row_number() over (order by vc.distance, vc.id) as rank
    from vector_candidates vc
  ),
  fts_candidates as (
    select dc.id,
      ts_rank_cd(dc.content_tsv, websearch_to_tsquery('english', query_text)) as score
    from public.document_chunks dc
    where (filter_document_id is null or dc.document_id = filter_document_id)
      and dc.content_tsv @@ websearch_to_tsquery('english', query_text)
    order by score desc
    limit greatest(candidate_count, match_count, 1)
  ),
  fts_ranked as (
    select fc.id, row_number() over (order by fc.score desc, fc.id) as rank
    from fts_candidates fc
  ),
  fused as (
    select coalesce(v.id, f.id) as id,
      coalesce(1.0 / (greatest(rrf_k, 1) + v.rank), 0)
      + coalesce(1.0 / (greatest(rrf_k, 1) + f.rank), 0) as rrf_score
    from vector_ranked v
    full outer join fts_ranked f on f.id = v.id
  )
  select dc.id, dc.document_id, d.filename, dc.content, dc.chunk_index,
    -- RRF determines ordering; preserve the cosine similarity API contract.
    (1 - (dc.embedding <=> query_embedding))::double precision as similarity,
    dc.metadata
  from fused
  join public.document_chunks dc on dc.id = fused.id
  join public.documents d on d.id = dc.document_id
  order by fused.rrf_score desc, dc.id
  limit greatest(match_count, 1);
$$;

revoke all on function public.hybrid_match_document_chunks(
  extensions.vector, text, integer, uuid, integer, integer
) from public;

grant execute on function public.hybrid_match_document_chunks(
  extensions.vector, text, integer, uuid, integer, integer
) to service_role;

-- Preserve publishable-key access only if the existing vector RPC allows it.
-- SECURITY INVOKER means all existing table grants and RLS still apply.
do $$
declare
  old_rpc regprocedure := to_regprocedure(
    'public.match_document_chunks(extensions.vector,integer,uuid)'
  );
begin
  if old_rpc is not null and has_function_privilege('anon', old_rpc::oid, 'EXECUTE') then
    grant execute on function public.hybrid_match_document_chunks(
      extensions.vector, text, integer, uuid, integer, integer
    ) to anon;
  end if;
end;
$$;

notify pgrst, 'reload schema';
commit;
