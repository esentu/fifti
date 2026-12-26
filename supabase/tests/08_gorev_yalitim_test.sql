-- Görevlerde yalıtım (G.7), ayrılanın gizliliği (H14.5), silme ve canlı haberler.
-- Ev A: 1 ve 2. Ev B: 3. Evi olmayan: 4.
begin;
create extension if not exists pgtap with schema extensions;
select plan(56);

insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       'u' || n || '@example.com', jsonb_build_object('display_name', 'Kisi' || n)
from generate_series(1, 4) n;
insert into public.households (id, name, type, create_request_id) values
  ('00000000-0000-0000-0000-00000000000a', 'Ev A', 'couple', gen_random_uuid()),
  ('00000000-0000-0000-0000-00000000000b', 'Ev B', 'family', gen_random_uuid());
insert into public.household_members (id, household_id, user_id, slot) values
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 1),
  ('11111111-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000002', 2),
  ('11111111-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000003', 1);

create function pg_temp.cagir(kisi int, cagri text) returns jsonb language plpgsql as $f$
declare sonuc jsonb;
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-' || lpad(kisi::text, 12, '0'), true);
  perform set_config('role', 'authenticated', true);
  execute 'select ' || cagri into sonuc;
  perform set_config('role', 'none', true);
  return sonuc;
end;
$f$;
create function pg_temp.hata(kisi int, cagri text) returns text language sql as $f$
  select coalesce(s ->> 'error', case when (s ->> 'ok')::boolean then 'ok' end) from pg_temp.cagir(kisi, cagri) s
$f$;
-- Son bakıştan beri giden haberler: "olay kişi" listesi; sonra defteri siler.
create function pg_temp.haberler() returns text language plpgsql as $f$
declare s text;
begin
  select string_agg(event || ' ' || right(topic, 1), ', ' order by event, topic) into s
  from (select event, topic from realtime.messages) m;
  delete from realtime.messages;
  return coalesce(s, 'yok');
end;
$f$;
delete from realtime.messages;

create temp table a as select
  (pg_temp.cagir(1, $$public.create_task('00000000-0000-0000-0000-00000000000a', 'Çöp', 'easy', 'daily',
    'aaaaaaaa-0000-0000-0000-000000000001', null, null, '11111111-0000-0000-0000-000000000002')$$) #>> '{task,id}')::uuid gorev;
select is(pg_temp.haberler(), 'tasks_changed 1, tasks_changed 2', 'Ekleme yalnızca evin üyelerine duyurulur');
create temp table t as select (pg_temp.cagir(2, format('public.complete_task(%L, %L, false, gen_random_uuid())', gorev, private.household_today('00000000-0000-0000-0000-00000000000a')))
  #>> '{task,last_completion,id}')::uuid tamam from a;
select ok((select bool_and(payload - 'id' = '{}') from realtime.messages), 'Haber veri taşımaz');
select is((select bool_and(private) from realtime.messages), true, 'Haber yalnızca özel kanala gider');
select is(pg_temp.haberler(), 'tasks_changed 1, tasks_changed 2', 'Tamamlama duyurulur');

-- Başka evin üyesi ve evi olmayan kişi
select is(pg_temp.cagir(3, 'public.get_tasks()') -> 'tasks', '[]', 'B, A''nın görevlerini görmez');
select is(pg_temp.hata(4, 'public.get_tasks()'), 'no_household', 'Evsiz kişi liste alamaz');
select is(pg_temp.hata(k, format(cagri, gorev, tamam)), beklenen, format('Kişi %s yapamaz: %s', k, left(cagri, 27)))
from a, t, (values (3), (4)) kisi(k), (values
  ($$public.create_task('00000000-0000-0000-0000-00000000000a', 'X', 'easy', 'daily', gen_random_uuid())$$, 'not_member'),
  ($$public.create_task(null, 'X', 'easy', 'daily', gen_random_uuid())$$, 'not_member'),
  ($$public.update_task(%1$L, 'X', 'easy', 'daily', null, null, null)$$, 'not_found'),
  ($$public.delete_task(%1$L)$$, 'not_found'),
  ($$public.complete_task(%1$L, null, false, gen_random_uuid())$$, 'not_found'),
  ($$public.undo_completion(%2$L)$$, 'not_found')
) c(cagri, beklenen);
select is(pg_temp.hata(3, 'public.delete_task(gen_random_uuid())'), 'not_found', 'Olmayan görev, başka evinkiyle aynı yanıtı verir');
select is(pg_temp.hata(3, $$public.create_task('00000000-0000-0000-0000-00000000000b', 'X', 'easy', 'daily',
  gen_random_uuid(), null, null, '11111111-0000-0000-0000-000000000001')$$), 'member_left', 'B, görevini A''nın üyesine veremez');
select is((select title || ' ' || (deleted_at is null) from private.tasks), 'Çöp true', 'A''nın görevi değişmedi');
select is((select count(*) from private.task_completions where undone_at is null), 1::bigint, 'A''nın kaydı değişmedi');
select is(pg_temp.haberler(), 'yok', 'Reddedilen istek haber üretmez');

-- Tablolar üyeye de kapalı; yetki yanlışlıkla verilse RLS tek başına korur
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select throws_ok('select id from private.tasks', '42501', null, 'Görev tablosu doğrudan okunamaz');
select throws_ok('select done_by from private.task_completions', '42501', null, 'Kayıt tablosu doğrudan okunamaz');
select throws_ok($$update private.tasks set title = 'X'$$, '42501', null, 'Görev doğrudan değiştirilemez');
select throws_ok('delete from private.task_completions', '42501', null, 'Kayıt doğrudan silinemez');
select throws_ok('select timezone from public.households', '42501', null, 'Saat dilimi sütunu doğrudan okunamaz');
select throws_ok($$select private.person_json('00000000-0000-0000-0000-000000000002', null, null)$$, '42501', null, 'İç fonksiyon çağrılamaz');
select throws_ok($$select private.notify_users('x', '{}')$$, '42501', null, 'İstemci haber gönderemez');
set local role anon;
select throws_ok('select public.get_tasks()', '42501', null, 'anon liste alamaz');
reset role;
grant select, insert, update, delete on private.tasks, private.task_completions to authenticated;
set local role authenticated;
select is_empty('select id from private.tasks', 'RLS: görev görünmez');
select is_empty('select id from private.task_completions', 'RLS: kayıt görünmez');
select is_empty($$update private.tasks set title = 'X' returning 1$$, 'RLS: görev değişmez');
reset role;
revoke all on private.tasks, private.task_completions from authenticated;

-- Canlı kanal izni: yalnızca kendi kanalı
insert into realtime.messages (topic, extension, event, payload, private) values
  ('user:00000000-0000-0000-0000-000000000001', 'broadcast', 'x', '{}', true),
  ('user:00000000-0000-0000-0000-000000000002', 'broadcast', 'x', '{}', true);
create function pg_temp.dinler(kanal text) returns boolean language plpgsql as $f$
declare s boolean;
begin
  perform set_config('realtime.topic', kanal, true);
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
  perform set_config('role', 'authenticated', true);
  select exists (select 1 from realtime.messages) into s;
  perform set_config('role', 'none', true);
  return s;
end;
$f$;
select is(pg_temp.dinler('user:00000000-0000-0000-0000-000000000001'), true, 'Kişi kendi kanalını dinler');
select is(pg_temp.dinler('user:00000000-0000-0000-0000-000000000002'), false, 'Ev arkadaşının kanalını dinleyemez');
select is(pg_temp.dinler('00000000-0000-0000-0000-00000000000a'), false, 'Başka ada sahip kanalı dinleyemez');
delete from realtime.messages;

-- Üyeliğin bitmesi; ayrılma fonksiyonu 09_ayrilma_test.sql'de
select is(pg_temp.hata(1, format('public.complete_task(%L, null, true, gen_random_uuid())',
  pg_temp.cagir(1, $$public.create_task('00000000-0000-0000-0000-00000000000a', 'Birlikte', 'easy', 'as_needed', gen_random_uuid())$$) #>> '{task,id}')),
  'ok', 'Birlikte yapılan iş kaydedilir');
delete from realtime.messages;
delete from public.household_members where user_id = '00000000-0000-0000-0000-000000000002';
select is(pg_temp.haberler(), 'household_changed 1, household_changed 2, tasks_changed 1', 'Ayrılma ikisine de, görev haberi yalnızca kalana gider');
create temp table kalan as select pg_temp.cagir(1, 'public.get_tasks()') s;
select is(jsonb_path_query_first(s, '$.tasks[*] ? (@.title == "Çöp").assignee'), 'null', 'Ayrılanın görevi "Birlikte" olur (H14.4)') from kalan;
select is(jsonb_path_query_first(s, '$.tasks[*] ? (@.title == "Çöp").status'), '"done"', 'Tamamlanmış görev yeniden açılmaz') from kalan;
select is(jsonb_path_query_first(s, '$.tasks[*] ? (@.title == "Çöp").completed_today[0].people'),
  '[{"member_id": null, "display_name": null, "is_me": false}]'::jsonb, 'Ayrılanın adı ve kimliği dönmez (H14.5)') from kalan;
select is(jsonb_path_query_array(s, '$.tasks[*] ? (@.title == "Birlikte").completed_today[0].people[*].display_name'),
  '["Kisi1", null]'::jsonb, 'Birlikte yapılanda yalnızca kalanın adı var') from kalan;
select ok(s::text !~ '000000000002|Kisi2', 'Yanıtın hiçbir yerinde ayrılanın kimliği ya da adı yok') from kalan;
select is((select count(*) from private.task_completions where '00000000-0000-0000-0000-000000000002' in (done_by, done_with)),
  2::bigint, 'Bağ sunucuda durur (kurucu kararı)');
select is(pg_temp.hata(2, 'public.get_tasks()'), 'no_household', 'Ayrılan artık listeyi okuyamaz');
select is(pg_temp.hata(2, format('public.undo_completion(%L)', tamam)), 'not_found', 'Ayrılan kendi kaydını da değiştiremez') from t;
delete from realtime.messages;
select is(pg_temp.hata(1, format('public.delete_task(%L)', id)), 'ok', 'Kalan görevi siler') from private.tasks where title = 'Birlikte';
select is(pg_temp.haberler(), 'tasks_changed 1', 'Ayrılana artık haber gitmez');

-- Dönüş ve hesap silme
insert into public.household_members (household_id, user_id, slot) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000002', 2);
select is(jsonb_path_query_first(pg_temp.cagir(1, 'public.get_tasks()'), '$.tasks[0].completed_today[0].people[0].display_name'),
  '"Kisi2"', 'Dönen kişinin adı yeniden görünür');
delete from realtime.messages;
delete from auth.users where id = '00000000-0000-0000-0000-000000000002';
select is((select count(*) from private.task_completions where done_by is null or (together and done_with is null)), 2::bigint, 'Hesap silinince kayıt kalır, bağ kalkar');
select is_empty($$select 1 from realtime.messages where topic like '%2'$$, 'Silinen hesaba haber gitmez');
select is(jsonb_path_query_first(pg_temp.cagir(1, 'public.get_tasks()'), '$.tasks[0].completed_today[0].people'),
  '[{"member_id": null, "display_name": null, "is_me": false}]'::jsonb, 'Hesabı silinen, ayrılan gibi görünür');

-- Haber gönderilemezse işlem yine tamamlanır
savepoint bozuk;
create function pg_temp.reddet() returns trigger language plpgsql as 'begin raise exception ''kapalı''; end';
create trigger reddet before insert on realtime.messages for each row execute function pg_temp.reddet();
select is(pg_temp.hata(1, $$public.create_task('00000000-0000-0000-0000-00000000000a', 'Habersiz', 'easy', 'daily', gen_random_uuid())$$),
  'ok', 'Haber gitmese de görev eklenir');
rollback to bozuk;

-- Ev silme (H13.4)
select is(pg_temp.hata(1, $$public.delete_household('00000000-0000-0000-0000-00000000000a')$$), 'ok', 'Ev silinir');
select is((select count(*) from private.tasks) + (select count(*) from private.task_completions), 0::bigint, 'Görevler ve kayıtlar da silinir');

select * from finish();
rollback;
