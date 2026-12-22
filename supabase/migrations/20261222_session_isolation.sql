-- Existing OpsRecall UUID / extensions.vector(768) schema required.
-- For a fresh project, first run the README's baseline schema.
-- Protect the live app before applying; the old backend is not session-aware.
-- No legacy document rows are removed or assigned to arbitrary sessions.
begin;

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists sessions_expires_at_idx on public.sessions (expires_at);

alter table public.documents add column if not exists session_id uuid;

-- Make the cascade explicit even if the column was added by an earlier migration.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.documents'::regclass
      and confrelid = 'public.sessions'::regclass
      and contype = 'f' and confdeltype = 'c'
      and conkey = array[(select attnum from pg_attribute
        where attrelid = 'public.documents'::regclass and attname = 'session_id')]
      and confkey = array[(select attnum from pg_attribute
        where attrelid = 'public.sessions'::regclass and attname = 'id')]
  ) then
    alter table public.documents add constraint documents_session_id_fkey
      foreign key (session_id) references public.sessions(id) on delete cascade;
  end if;

  -- Fail safely rather than assuming document deletion cleans up vector rows.
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.document_chunks'::regclass
      and confrelid = 'public.documents'::regclass
      and contype = 'f' and confdeltype = 'c'
      and conkey = array[(select attnum from pg_attribute
        where attrelid = 'public.document_chunks'::regclass and attname = 'document_id')]
      and confkey = array[(select attnum from pg_attribute
        where attrelid = 'public.documents'::regclass and attname = 'id')]
  ) then
    raise exception 'document_chunks.document_id must reference documents.id ON DELETE CASCADE before installing session isolation';
  end if;
end $$;

create index if not exists documents_session_id_idx on public.documents (session_id);

-- Remove the known global uniqueness rule. Legacy unowned rows remain intact.
alter table public.documents drop constraint if exists documents_content_hash_key;
drop index if exists public.documents_content_hash_key;

-- Fail if a different global unique index on content_hash remains, rather than
-- leaking another workspace's duplicate status via a global constraint error.
do $$
begin
  if exists (
    select 1 from pg_index i
    join pg_attribute a on a.attrelid = i.indrelid
      and a.attname = 'content_hash'
    where i.indrelid = 'public.documents'::regclass
      and i.indisunique and i.indnkeyatts = 1 and i.indkey[0] = a.attnum
  ) then
    raise exception 'A global unique content_hash index still exists; inspect and remove it before proceeding';
  end if;
end $$;

create unique index if not exists documents_session_content_hash_idx
  on public.documents (session_id, content_hash) where session_id is not null;

-- Hybrid search was optional previously. Install its prerequisites here.
alter table public.document_chunks add column if not exists content_tsv tsvector
  generated always as (to_tsvector('english', coalesce(content, ''))) stored;
create index if not exists document_chunks_content_tsv_gin_idx
  on public.document_chunks using gin (content_tsv);

-- Revoke direct public access before exposing the replacement functions.
alter table public.sessions enable row level security;
alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
revoke all on table public.sessions, public.documents, public.document_chunks
  from public, anon, authenticated;
grant select, insert, update, delete on table
  public.sessions, public.documents, public.document_chunks to service_role;

-- Remove the known legacy overloads that search the shared knowledge base.
drop function if exists public.match_document_chunks(extensions.vector, integer, uuid);
drop function if exists public.hybrid_match_document_chunks(
  extensions.vector, text, integer, uuid, integer, integer
);

-- Also disable access to any additional historical overloads with these names.
-- Only the session-required signatures below receive execute privileges.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as signature from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('match_document_chunks', 'hybrid_match_document_chunks')
      and p.prokind = 'f'
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', r.signature);
  end loop;
end $$;

create or replace function public.match_document_chunks(
  query_embedding extensions.vector(768),
  filter_session_id uuid,
  match_count integer default 5,
  filter_document_id uuid default null
)
returns table (
  id uuid,
  document_id uuid,
  filename text,
  content text,
  chunk_index integer,
  metadata jsonb,
  similarity double precision
)
language sql stable security invoker
set search_path = pg_catalog, public, extensions
as $$
  select dc.id, dc.document_id, d.filename, dc.content, dc.chunk_index,
    dc.metadata, (1 - (dc.embedding <=> query_embedding))::double precision
  from public.document_chunks dc
  join public.documents d on d.id = dc.document_id
  join public.sessions s on s.id = d.session_id
  where d.session_id = filter_session_id and s.expires_at > now()
    and (filter_document_id is null or dc.document_id = filter_document_id)
  order by dc.embedding <=> query_embedding, dc.id
  limit least(greatest(match_count, 1), 100);
$$;

create or replace function public.hybrid_match_document_chunks(
  query_embedding extensions.vector(768),
  query_text text,
  filter_session_id uuid,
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
    join public.sessions s on s.id = d.session_id
    where d.session_id = filter_session_id and s.expires_at > now()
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
    join public.sessions s on s.id = d.session_id
    where d.session_id = filter_session_id and s.expires_at > now()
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
  join public.sessions s on s.id = d.session_id
  where d.session_id = filter_session_id and s.expires_at > now()
  order by fused.rrf_score desc, dc.id
  limit least(greatest(match_count, 1), 100);
$$;

revoke all on function public.match_document_chunks(
  extensions.vector, uuid, integer, uuid
) from public, anon, authenticated;
grant execute on function public.match_document_chunks(
  extensions.vector, uuid, integer, uuid
) to service_role;

revoke all on function public.hybrid_match_document_chunks(
  extensions.vector, text, uuid, integer, uuid, integer, integer
) from public, anon, authenticated;
grant execute on function public.hybrid_match_document_chunks(
  extensions.vector, text, uuid, integer, uuid, integer, integer
) to service_role;

notify pgrst, 'reload schema';
commit;
