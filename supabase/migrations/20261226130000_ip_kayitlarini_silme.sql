-- Yanlış kod denemelerindeki IP adresleri en fazla yaklaşık 1 gün saklanır (#6).
-- Katılma isteği hiç gelmese de silinsin diye saatlik zamanlanmış iş.
-- Proje duraklatılmışsa iş çalışmayabilir; kayıtlar proje açılınca silinir.

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

-- İstemci rolleri zamanlanmış işleri göremez ve iş ekleyemez.
revoke all on schema cron from public, anon, authenticated;
revoke all on all tables in schema cron from public, anon, authenticated;
revoke all on all functions in schema cron from public, anon, authenticated;

-- pg_cron her çalışmayı kaydeder ve kendisi silmez.
create function private.purge_cron_history()
returns void
language sql
volatile
set search_path = ''
as $$
  delete from cron.job_run_details
  where coalesce(end_time, start_time) < now() - interval '7 days'
$$;

revoke all on function private.purge_cron_history()
from public, anon, authenticated, service_role;

-- Aynı adla yeniden çağrılırsa var olan iş güncellenir, ikincisi oluşmaz.
select cron.schedule('purge-join-attempts', '17 * * * *', 'select private.purge_join_attempts()');
select cron.schedule('purge-cron-history', '43 3 * * *', 'select private.purge_cron_history()');
