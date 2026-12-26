-- IP kayıtlarını silen zamanlanmış iş (#6). İşin gerçekten çalıştığı
-- supabase/scripts/api-ve-yaris-testi.sh içinde denenir.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

select results_eq(
  $$select jobname::text, schedule, command, active from cron.job order by jobname$$,
  $$values
    ('purge-cron-history', '43 3 * * *', 'select private.purge_cron_history()', true),
    ('purge-join-attempts', '17 * * * *', 'select private.purge_join_attempts()', true)$$,
  'İki iş kayıtlı ve etkin; yalnızca silme fonksiyonlarını çağırıyor');

select cron.schedule('purge-join-attempts', '17 * * * *', 'select private.purge_join_attempts()');
select is((select count(*) from cron.job), 2::bigint, 'Aynı adla yeniden kurmak ikinci iş oluşturmaz');

insert into private.join_attempts (ip, attempted_at) values
  ('192.0.2.1', now() - interval '61 minutes'),
  ('192.0.2.2', now() - interval '59 minutes');
select private.purge_join_attempts();
select results_eq('select host(ip) from private.join_attempts', array['192.0.2.2'],
  '1 saatten eski IP kaydı silinir, yenisi kalır');

insert into cron.job_run_details (jobid, runid, status, start_time, end_time) values
  (1, -1, 'succeeded', now() - interval '8 days', now() - interval '8 days'),
  (1, -2, 'failed', now() - interval '8 days', null),
  (1, -3, 'succeeded', now() - interval '6 days', now() - interval '6 days');
select private.purge_cron_history();
select results_eq('select runid from cron.job_run_details where runid < 0', array[-3::bigint],
  '7 günden eski çalışma geçmişi silinir, yenisi kalır');

select ok(not has_schema_privilege(rol, 'cron', 'USAGE'), rol || ' cron şemasına giremez')
from unnest(array['anon', 'authenticated']) rol;

set local role authenticated;
select throws_ok('select jobname from cron.job', '42501', null, 'İstemci işleri okuyamaz');
select throws_ok($$select cron.schedule('x', '* * * * *', 'select 1')$$, '42501', null, 'İstemci iş ekleyemez');

reset role;
select * from finish();
rollback;
