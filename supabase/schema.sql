-- Initial database setup for a NEW Supabase project.
-- Run before the workspace isolation and cleanup migrations.
begin;

create schema if not exists extensions;
create extension if not exists vector with schema extensions;

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  file_type text not null check (file_type in ('pdf', 'txt', 'md')),
  content_hash text not null,
  created_at timestamptz not null default now()
);

create table public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null
    references public.documents(id) on delete cascade,
  content text not null,
  chunk_index integer not null,
  embedding extensions.vector(768) not null,
  metadata jsonb not null default '{}'::jsonb,
  unique (document_id, chunk_index)
);

create index document_chunks_embedding_hnsw_idx
  on public.document_chunks
  using hnsw (embedding extensions.vector_cosine_ops);

alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
revoke all on table public.documents, public.document_chunks
  from public, anon, authenticated;
grant select, insert, update, delete
  on table public.documents, public.document_chunks to service_role;

commit;
