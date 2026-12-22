-- Run after the workspace-isolation migration.
-- Enable Supabase Cron in Integrations if needed.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'opsrecall-cleanup-old-documents',
  '* * * * *',
  $$delete from public.documents
    where workspace_id is not null
      and created_at <= now() - interval '2 hours'$$
);
