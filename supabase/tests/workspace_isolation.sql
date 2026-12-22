-- Run AFTER the workspace migration in SQL Editor.
-- Uses fictional rows only, and rolls everything back; no production data deleted.
begin;

do $$
declare
  workspace_a text := gen_random_uuid()::text;
  workspace_b text := gen_random_uuid()::text;
  doc_a uuid := gen_random_uuid();
  doc_b uuid := gen_random_uuid();
  old_doc uuid := gen_random_uuid();
  hash text := 'test-' || gen_random_uuid()::text;
  embedding extensions.vector(768) :=
    (array[1::real] || array_fill(0::real, array[767]))::extensions.vector;
  hits integer;
begin
  -- Exact same hash in two workspaces is allowed; legacy NULL rows stay hidden.
  insert into public.documents (id, filename, file_type, content_hash, workspace_id) values
    (doc_a, 'fixture-a.txt', 'txt', hash, workspace_a),
    (doc_b, 'fixture-b.txt', 'txt', hash, workspace_b),
    (old_doc, 'fixture-legacy.txt', 'txt', hash, null);

  begin
    insert into public.documents (filename, file_type, content_hash, workspace_id)
    values ('duplicate.txt', 'txt', hash, workspace_a);
    raise exception 'Expected duplicate upload in the same workspace to fail';
  exception when unique_violation then
    null;
  end;

  insert into public.document_chunks (document_id, content, chunk_index, embedding)
  values (doc_a, 'refund alpha', 0, embedding),
         (doc_b, 'refund beta', 0, embedding),
         (old_doc, 'refund legacy', 0, embedding);

  select count(*) into hits from public.match_document_chunks(embedding, workspace_a);
  if hits <> 1 or exists (
    select 1 from public.match_document_chunks(embedding, workspace_a)
    where document_id <> doc_a
  ) then raise exception 'Vector search returned wrong workspace data'; end if;

  select count(*) into hits
  from public.hybrid_match_document_chunks(embedding, 'refund', workspace_b);
  if hits <> 1 or exists (
    select 1 from public.hybrid_match_document_chunks(embedding, 'refund', workspace_b)
    where document_id <> doc_b
  ) then raise exception 'Hybrid search returned wrong workspace data'; end if;

  if exists (select 1 from public.match_document_chunks(embedding, workspace_a, 5, doc_b))
    or exists (
      select 1 from public.hybrid_match_document_chunks(embedding, 'refund', workspace_b, 5, doc_a)
    ) then raise exception 'Cross-workspace document-ID filtering leaked data'; end if;

  if has_table_privilege('anon', 'public.documents', 'SELECT')
    or has_table_privilege('anon', 'public.document_chunks', 'SELECT')
    or has_function_privilege(
      'anon', 'public.match_document_chunks(extensions.vector,text,integer,uuid)', 'EXECUTE')
    or has_function_privilege(
      'anon', 'public.hybrid_match_document_chunks(extensions.vector,text,text,integer,uuid,integer,integer)', 'EXECUTE')
  then raise exception 'Anonymous direct access still granted'; end if;

  -- Simulate the cron predicate using just our fictional fixtures.
  update public.documents set created_at = now() - interval '3 hours'
    where id = doc_a;
  delete from public.documents
    where id in (doc_a, doc_b, old_doc)
      and workspace_id is not null
      and created_at <= now() - interval '2 hours';
  if exists (select 1 from public.documents where id = doc_a)
    or exists (select 1 from public.document_chunks where document_id = doc_a)
  then raise exception 'Cascade cleanup failed'; end if;

  if not exists (select 1 from public.documents where id = doc_b)
    or not exists (select 1 from public.documents where id = old_doc)
  then raise exception 'Cleanup removed a fresh or unowned document'; end if;

  raise notice 'Workspace isolation, duplicate scoping, expiration and cascade tests passed';
end $$;

rollback;
