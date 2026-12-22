-- Run AFTER 20261222_session_isolation.sql successfully.
-- In Supabase, enable Cron from Integrations if extension setup is unavailable.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'opsrecall-cleanup-expired-sessions',
  '* * * * *',
  $$delete from public.sessions where expires_at <= now()$$
);
