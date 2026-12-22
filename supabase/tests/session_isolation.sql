-- Run AFTER the session migration in SQL Editor.
-- Uses fictional rows only, and rolls everything back; no production data deleted.
begin;

do $$
declare
  session_a uuid := gen_random_uuid();
  session_b uuid := gen_random_uuid();
  doc_a uuid := gen_random_uuid();
  doc_b uuid := gen_random_uuid();
  old_doc uuid := gen_random_uuid();
  hash text := 'test-' || gen_random_uuid()::text;
  embedding extensions.vector(768) :=
    (array[1::real] || array_fill(0::real, array[767]))::extensions.vector;
  hits integer;
begin
  insert into public.sessions (id, token_hash, expires_at) values
    (session_a, 'test-' || session_a::text, now() + interval '15 minutes'),
    (session_b, 'test-' || session_b::text, now() + interval '15 minutes');

  -- Exact same hash in two sessions is allowed; legacy NULL rows stay hidden.
  insert into public.documents (id, filename, file_type, content_hash, session_id) values
    (doc_a, 'fixture-a.txt', 'txt', hash, session_a),
    (doc_b, 'fixture-b.txt', 'txt', hash, session_b),
    (old_doc, 'fixture-legacy.txt', 'txt', hash, null);

  begin
    insert into public.documents (filename, file_type, content_hash, session_id)
    values ('duplicate.txt', 'txt', hash, session_a);
    raise exception 'Expected duplicate upload in the same session to fail';
  exception when unique_violation then
    null;
  end;

  insert into public.document_chunks (document_id, content, chunk_index, embedding)
  values (doc_a, 'refund alpha', 0, embedding),
         (doc_b, 'refund beta', 0, embedding),
         (old_doc, 'refund legacy', 0, embedding);

  select count(*) into hits from public.match_document_chunks(embedding, session_a);
  if hits <> 1 or exists (
    select 1 from public.match_document_chunks(embedding, session_a)
    where document_id <> doc_a
  ) then raise exception 'Vector search returned wrong session data'; end if;

  select count(*) into hits
  from public.hybrid_match_document_chunks(embedding, 'refund', session_b);
  if hits <> 1 or exists (
    select 1 from public.hybrid_match_document_chunks(embedding, 'refund', session_b)
    where document_id <> doc_b
  ) then raise exception 'Hybrid search returned wrong session data'; end if;

  if exists (select 1 from public.match_document_chunks(embedding, session_a, 5, doc_b))
    or exists (
      select 1 from public.hybrid_match_document_chunks(embedding, 'refund', session_b, 5, doc_a)
    ) then raise exception 'Cross-session document-ID filtering leaked data'; end if;

  if has_table_privilege('anon', 'public.documents', 'SELECT')
    or has_table_privilege('anon', 'public.document_chunks', 'SELECT')
    or has_table_privilege('anon', 'public.sessions', 'SELECT')
    or has_function_privilege(
      'anon', 'public.match_document_chunks(extensions.vector,uuid,integer,uuid)', 'EXECUTE')
    or has_function_privilege(
      'anon', 'public.hybrid_match_document_chunks(extensions.vector,text,uuid,integer,uuid,integer,integer)', 'EXECUTE')
  then raise exception 'Anonymous direct access still granted'; end if;

  -- Expiration is enforced even before the cron job physically deletes rows.
  update public.sessions set expires_at = now() - interval '1 second'
    where id = session_a;
  if exists (select 1 from public.match_document_chunks(embedding, session_a))
    or exists (select 1 from public.hybrid_match_document_chunks(embedding, 'refund', session_a))
  then raise exception 'Expired session retrieved data'; end if;

  delete from public.sessions where id = session_a;
  if exists (select 1 from public.documents where id = doc_a)
    or exists (select 1 from public.document_chunks where document_id = doc_a)
  then raise exception 'Cascade cleanup failed'; end if;

  if not exists (select 1 from public.documents where id = doc_b)
  then raise exception 'Cleanup removed another session'; end if;

  raise notice 'Session isolation, duplicate scoping, expiration and cascade tests passed';
end $$;

rollback;
