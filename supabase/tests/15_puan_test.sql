-- Puan, puanlı yarış ve teşekkür (docs/specs/puanli-oyun.md, H26, H27, H28, H32).
-- Ev A: 1 ve 2, oyunlaştırma açık. Ev B: 3, açık. Evi olmayan: 4.
begin;
create extension if not exists pgtap with schema extensions;
select plan(120);

insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       'u' || n || '@example.com', jsonb_build_object('display_name', 'Kisi' || n)
from generate_series(1, 4) n;
insert into public.households (id, name, type, create_request_id, timezone, game_enabled) values
  ('00000000-0000-0000-0000-00000000000a', 'Ev A', 'couple', gen_random_uuid(), 'Europe/Istanbul', true),
  ('00000000-0000-0000-0000-00000000000b', 'Ev B', 'family', gen_random_uuid(), 'Europe/Istanbul', true);
insert into public.household_members (id, household_id, user_id, slot, joined_at) values
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 1, '2026-10-05 12:00+03'),
  ('11111111-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000002', 2, '2026-10-20 12:00+03'),
  ('11111111-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000003', 1, '2026-10-01 12:00+03');

-- Testin saati; pg_temp.an() ile değişir.
create or replace function private.clock() returns timestamptz language sql stable set search_path = ''
as $$ select current_setting('test.simdi')::timestamptz $$;
create function pg_temp.an(simdi text) returns void language sql as $f$
  select set_config('test.simdi', simdi, true)
$f$;
-- Her kayıt ayrı bir anda olsun diye saati bir saniye ilerletir.
create function pg_temp.ilerle() returns void language sql as $f$
  select set_config('test.simdi', (private.clock() + interval '1 second')::text, true)
$f$;
select pg_temp.an('2026-11-10 12:00+03');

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
create function pg_temp.istek(ad text) returns uuid language sql as $f$ select md5(ad)::uuid $f$;
create function pg_temp.ekle(ad text, zorluk text, tekrar text default 'as_needed', kisi int default 1, ev text default 'a') returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format('public.create_task(%L, %L, %L, %L, %L, p_weekday => 1)',
    '00000000-0000-0000-0000-00000000000' || ev, ad, zorluk, tekrar, pg_temp.istek(ad)))
$f$;
create function pg_temp.gorev(ad text) returns uuid language sql as $f$
  select id from private.tasks where create_request_id = pg_temp.istek(ad)
$f$;
create function pg_temp.degistir(ad text, zorluk text, tekrar text) returns text language sql as $f$
  select pg_temp.cagir(1, format('public.update_task(%L, %L, %L, %L, 1, null, null)', pg_temp.gorev(ad), ad, zorluk, tekrar)) ->> 'ok'
$f$;
-- Başarı 'tamam' yazar. "kayit": tamamlamanın testteki adı.
create function pg_temp.yap(kisi int, ad text, kayit text, birlikte boolean default false) returns text language plpgsql as $f$
declare s jsonb;
begin
  perform pg_temp.ilerle();
  s := pg_temp.cagir(kisi, format('public.complete_task(%L, %L, %L, %L)', pg_temp.gorev(ad),
    (select private.pending_due(t, private.household_today(t.household_id)) from private.tasks t where t.id = pg_temp.gorev(ad)),
    birlikte, pg_temp.istek(kayit)));
  return coalesce(s ->> 'error', 'tamam');
end;
$f$;
create function pg_temp.kimlik(kayit text) returns uuid language sql as $f$
  select id from private.task_completions where request_id = pg_temp.istek(kayit)
$f$;
create function pg_temp.gerial(kisi int, kayit text) returns text language sql as $f$
  select coalesce(s ->> 'error', 'tamam') from pg_temp.cagir(kisi, format('public.undo_completion(%L)', pg_temp.kimlik(kayit))) s
$f$;
create function pg_temp.tesekkur(kisi int, kayit text) returns text language sql as $f$
  select coalesce(s ->> 'error', 'tamam') from pg_temp.cagir(kisi, format('public.thank_completion(%L)', pg_temp.kimlik(kayit))) s
$f$;
-- Satırdaki puan ve teşekkür: "12 sent", "5 -"; oyun kapalıysa "yok".
create function pg_temp.satir(kisi int, kayit text) returns text language sql as $f$
  select coalesce((k #>> '{game,points}') || ' ' || coalesce(k #>> '{game,thanks}', '-'), 'yok')
  from jsonb_path_query(pg_temp.cagir(kisi, 'public.get_tasks()'), '$.tasks[*].*[*] ? (@.can_undo != null)') k
  where k ->> 'id' = pg_temp.kimlik(kayit)::text
  limit 1
$f$;
-- Yarış, ekrandaki sırayla: "Kisi2 70/4, Kisi1 64/11 [+teşekkür]"; değilse "ortak 3".
create function pg_temp.hal(kisi int, ay text default null) returns text language sql as $f$
  select case s ->> 'view'
    when 'shared' then 'ortak ' || (s ->> 'total')
    when 'race' then (select string_agg(format('%s %s/%s', u ->> 'display_name', u ->> 'points', u ->> 'count'), ', ' order by (u ->> 'place')::int)
        from jsonb_array_elements(s -> 'members') u)
      || case when (s ->> 'includes_thanks')::boolean then ' +teşekkür' else '' end
    else s ->> 'error' end
  from pg_temp.cagir(kisi, format('public.get_month_chores(%L)', ay)) s
$f$;
create function pg_temp.oyun(acik boolean) returns text language sql as $f$
  select pg_temp.cagir(1, format('public.set_game_enabled(%L, %L, gen_random_uuid())', '00000000-0000-0000-0000-00000000000a', acik)) ->> 'ok'
$f$;
create function pg_temp.haberler() returns text language plpgsql as $f$
declare s text;
begin
  select string_agg(event || ' ' || right(topic, 1), ', ' order by event, topic) into s from realtime.messages;
  delete from realtime.messages;
  return coalesce(s, 'yok');
end;
$f$;

-- H26.2: zorluğa göre, yapana -----------------------------------------------------
select pg_temp.ekle('Kolay', 'easy', 'daily'), pg_temp.ekle('Orta', 'medium', 'daily'), pg_temp.ekle('Zor', 'hard', 'daily');
select is(pg_temp.yap(1, 'Kolay', 'k1') || pg_temp.yap(2, 'Orta', 'o1') || pg_temp.yap(1, 'Zor', 'z1', true), 'tamamtamamtamam', 'Üç iş yapılır');
select is(pg_temp.satir(1, kayit), beklenen, 'Satırda: ' || kayit) from (values ('k1', '5 -'), ('o1', '10 available'), ('z1', '20 -')) v(kayit, beklenen);
select is(pg_temp.hal(1), 'Kisi2 30/2, Kisi1 25/2', 'Birlikte yapılan iki kişiye de tam puan');
select is(pg_temp.hal(2), pg_temp.hal(1), 'İki telefonda aynı sıra');
select is((select sum(private.chore_points(c)) from private.task_completions c), 35::bigint, 'Evin puanında her iş bir kez (#112 bunu toplar)');
-- Yineleme (H26.6)
select is(pg_temp.cagir(1, format('public.complete_task(%L, %L, false, %L)', pg_temp.gorev('Kolay'), '2026-11-10', pg_temp.istek('k1'))) ->> 'ok', 'true', 'Yinelenen istek başarılı');
select is(pg_temp.cagir(2, format('public.complete_task(%L, %L, false, gen_random_uuid())', pg_temp.gorev('Kolay'), '2026-11-10')) ->> 'already_completed', 'true', 'Eş geç kaldı');
select is(pg_temp.hal(1), 'Kisi2 30/2, Kisi1 25/2', 'İkinci puan oluşmaz');
-- Zorluk sonradan değişir, görev silinir (H26.4)
select is(pg_temp.degistir('Kolay', 'hard', 'daily'), 'true', 'Kolay iş zora çevrilir');
select is(pg_temp.satir(1, 'k1'), '5 -', 'Eski tamamlamanın puanı aynı');
select is(pg_temp.cagir(1, format('public.delete_task(%L)', pg_temp.gorev('Orta'))) ->> 'ok', 'true', 'Görev silinir');
select is(pg_temp.hal(1), 'Kisi2 30/2, Kisi1 25/2', 'Silinen görevin puanı kalır');
select is(pg_temp.tesekkur(1, 'o1'), 'task_deleted', 'Silinen görevin işine teşekkür edilmez');
-- Geri alma (H26.5)
select is(pg_temp.gerial(2, 'z1'), 'tamam', 'Birlikte yapılan geri alınır');
select is(pg_temp.hal(1), 'Kisi2 10/1, Kisi1 5/1', 'Puan ikisinden de kalkar');
select is(pg_temp.gerial(2, 'k1'), 'tamam', 'Eşin işi geri alınır');
select is(pg_temp.hal(1), 'Kisi2 10/1, Kisi1 0/0', 'Puan 0''ın altına inmez');
select is(pg_temp.yap(1, 'Kolay', 'k2') || pg_temp.satir(1, 'k2'), 'tamam20 -', 'Yeniden yapılınca o anki zorlukla');
-- Sorumlusu başkası, gecikmiş
select pg_temp.ekle('Haftalık', 'medium', 'weekly');
update private.tasks set assignee_member_id = '11111111-0000-0000-0000-000000000001', start_date = '2026-11-01' where id = pg_temp.gorev('Haftalık');
select is(pg_temp.cagir(1, 'public.get_tasks()') @? '$.tasks[*] ? (@.title == "Haftalık" && @.status == "overdue")', true, 'Pazartesi işi gecikmiş');
select is(pg_temp.yap(2, 'Haftalık', 'h1') || pg_temp.satir(2, 'h1'), 'tamam10 -', 'Gecikmiş iş tam puan, sorumluya değil yapana');
select is(pg_temp.hal(1), 'Kisi1 20/1, Kisi2 20/2', 'Puanlar eşit: iş sayısı farklı olsa da önce katılan üstte (H27.2)');

-- H26.3: "gerektiğinde" günde iki kez -----------------------------------------------
select pg_temp.an('2026-12-05 12:00+03');
select pg_temp.ekle('Çöp', 'easy'), pg_temp.ekle('Cam', 'medium');
select is(pg_temp.yap(1, 'Çöp', 'c1') || pg_temp.yap(2, 'Çöp', 'c2') || pg_temp.yap(1, 'Çöp', 'c3') || pg_temp.yap(2, 'Çöp', 'c4'), 'tamamtamamtamamtamam', 'Dört kez yapılır');
select is(string_agg(pg_temp.satir(1, k), ', ' order by k), '5 -, 5 available, 0 -, 0 available', 'İlk ikisi puanlı; kimin yaptığı fark etmez') from unnest(array['c1', 'c2', 'c3', 'c4']) k;
select is(pg_temp.hal(1), 'Kisi1 5/2, Kisi2 5/2', 'Puansız iş sayıda vardır');
select is(pg_temp.yap(1, 'Cam', 'cam1') || pg_temp.satir(1, 'cam1'), 'tamam10 -', 'Sınır görev başınadır');
-- Puansız işe teşekkür: kaydedilir, puan eklemez (H28.2)
select is(pg_temp.tesekkur(1, 'c4'), 'tamam', 'Puansız işe teşekkür edilir');
select is(pg_temp.satir(1, 'c4') || ' ' || pg_temp.satir(2, 'c4'), '0 sent 0 received', 'Teşekkür görünür, puan yok');
select is(pg_temp.hal(1), 'Kisi1 15/3, Kisi2 5/2', 'Puansız işin teşekkürü puan vermez, cümlesi de çıkmaz');
-- Sınırdaki kaydın geri alınması
select is(pg_temp.gerial(1, 'c1'), 'tamam', 'İlki geri alınır');
select is(string_agg(pg_temp.satir(1, k), ', ' order by k), '5 available, 5 -, 0 sent', 'Üçüncü puanlı olur') from unnest(array['c2', 'c3', 'c4']) k;
select is(pg_temp.gerial(1, 'c4') || pg_temp.satir(1, 'c3'), 'tamam5 -', 'Sınırı aşan geri alınınca öbürleri aynı');
select pg_temp.yap(2, 'Çöp', 'c5');
select is(pg_temp.tesekkur(1, 'c5') || ' ' || pg_temp.satir(2, 'c5'), 'tamam 0 received', 'Yeni üçüncü yine puansız');
select is(pg_temp.gerial(2, 'c2') || ' ' || pg_temp.satir(2, 'c5'), 'tamam 7 received', 'İş puanlı olunca teşekkürün 2 puanı da sayılır');
select is(pg_temp.hal(1), 'Kisi1 15/2, Kisi2 7/1 +teşekkür', 'Ayın puanına da girer');
-- Sınır gün başınadır
select pg_temp.an('2026-12-05 23:59:50+03');
select is(pg_temp.yap(1, 'Çöp', 'gece') || pg_temp.satir(1, 'gece'), 'tamam0 -', 'Gün bitmeden sınır sürer');
select pg_temp.an('2026-12-06 00:00+03');
select is(pg_temp.yap(1, 'Çöp', 'sabah') || pg_temp.satir(1, 'sabah'), 'tamam5 -', 'Gece yarısından sonra yeniden puanlı');
-- Tekrarı aynı gün değişen görev: eski kayıtların puanı değişmez
select pg_temp.yap(1, 'Cam', 'cam' || n) from generate_series(2, 4) n;
select is(pg_temp.degistir('Cam', 'medium', 'daily'), 'true', 'Gerektiğinde, her gün olur');
select is((select string_agg(private.chore_points(c)::text, ',' order by c.completed_at) from private.task_completions c where c.task_id = pg_temp.gorev('Cam') and c.completed_on = '2026-12-06'), '10,10,0', 'Sınır kaydın türüne bakar');
-- Gün bazlı görev aynı gün çok kez yapılsa sınıra takılmaz: geri al, yeniden yap
select is(pg_temp.yap(1, 'Zor', 'z' || n) || pg_temp.satir(1, 'z' || n) || pg_temp.gerial(1, 'z' || n), 'tamam20 -tamam', 'Günlük görev, tur ' || n) from generate_series(5, 8) n;

-- H27: spec örneği ------------------------------------------------------------------
select pg_temp.ekle('K' || n, 'easy'), pg_temp.ekle('Z' || n, 'hard') from generate_series(1, 10) n;
select pg_temp.an('2027-01-15 12:00+03');
select pg_temp.yap(1, 'K' || n, 'ok' || n) from generate_series(1, 10) n;
select pg_temp.yap(2, 'Z' || n, 'oz' || n) from generate_series(1, 3) n;
select pg_temp.ekle('Ortak', 'medium');
select pg_temp.yap(1, 'Ortak', 'ort', true);
select is(pg_temp.tesekkur(2, 'ok1') || pg_temp.tesekkur(2, 'ok2'), 'tamamtamam', 'İki teşekkür');
select is(pg_temp.hal(1), 'Kisi2 70/4, Kisi1 64/11 +teşekkür', 'Spec örneği');
select is((s ->> 'total') || ' ' || (s #>> '{members,0,display_name}'), '14 Kisi1', 'Toplam 14; dizinin ilk kişisi eski uygulama için işi çok olan')
from pg_temp.cagir(1, 'public.get_month_chores()') s;
-- Ortak görünümde puan yok (H27.4); kapalı dönemin işi açılınca puanlı (H32.2)
select is(pg_temp.oyun(false), 'true', 'Kapatılır');
select is(pg_temp.hal(1), 'ortak 14', 'Kapalıyken yalnızca iş sayısı');
select ok(pg_temp.cagir(k, 'public.get_month_chores()')::text !~ 'points|thanks|place|members', format('Kapalıyken kişi %s puan almaz', k)) from (values (1), (2)) v(k);
select ok(pg_temp.cagir(k, 'public.get_tasks()')::text !~ 'points|thanks|"game"', format('Kapalıyken listede puan ve teşekkür yok, kişi %s', k)) from (values (1), (2)) v(k);
select is(pg_temp.cagir(1, 'public.get_tasks()') ->> 'game_enabled', 'false', 'Liste ayarı söyler');
select is(pg_temp.yap(2, 'Z4', 'kapali') || ' ' || pg_temp.satir(1, 'kapali'), 'tamam yok', 'Kapalıyken iş yapılır, satırda puan yok');
select is(pg_temp.tesekkur(1, 'kapali') || ' ' || pg_temp.tesekkur(2, 'ok1'), 'game_disabled game_disabled', 'Kapalıyken teşekkür ve yinelemesi reddedilir');
select is(pg_temp.oyun(true), 'true', 'Açılır');
select is(pg_temp.hal(1), 'Kisi2 90/5, Kisi1 64/11 +teşekkür', 'Kapalı dönemin işi puanlı, eski teşekkürler durur');
select is(pg_temp.cagir(1, 'public.get_tasks()') ->> 'game_enabled', 'true', 'Liste açık der');
-- H27.3: teşekkür işin ayında sayılır
select pg_temp.an('2027-01-31 23:00+03');
select pg_temp.yap(1, 'K1', 'ayson');
select pg_temp.an('2027-02-01 10:00+03');
select is(pg_temp.tesekkur(2, 'ayson'), 'tamam', 'Ertesi ay teşekkür edilir');
select is(pg_temp.hal(1, '2027-01-01') || ' | ' || pg_temp.hal(1), 'Kisi2 90/5, Kisi1 71/12 +teşekkür | Kisi1 0/0, Kisi2 0/0', 'Teşekkür işin ayındadır');

-- H28: teşekkür ----------------------------------------------------------------------
select pg_temp.an('2027-02-10 12:00+03');
select is(pg_temp.yap(1, 'K1', 't1') || pg_temp.yap(1, 'K2', 't2', true), 'tamamtamam', 'Tek ve birlikte iş');
delete from realtime.messages;
select is(pg_temp.tesekkur(1, 't1'), 'not_thankable', 'Kendi işine teşekkür edilmez');
select is(pg_temp.tesekkur(k, 't2'), 'not_thankable', format('Birlikte yapılana teşekkür edilmez, kişi %s', k)) from (values (1), (2)) v(k);
select is(pg_temp.haberler(), 'yok', 'Reddedilen teşekkür haber üretmez');
select is(pg_temp.satir(2, 't1'), '5 available', 'Eş için teşekkür açık');
select is(pg_temp.tesekkur(2, 't1'), 'tamam', 'Eş teşekkür eder');
select is((select string_agg(event || ' ' || right(topic, 1), ', ' order by topic) from realtime.messages), 'tasks_changed 1, tasks_changed 2', 'İki telefona haber gider (H32.8)');
select ok((select bool_and(payload - 'id' = '{}' and private) from realtime.messages), 'Haber veri taşımaz');
delete from realtime.messages;
select is(pg_temp.satir(1, 't1') || ', ' || pg_temp.satir(2, 't1'), '7 received, 7 sent', 'İki telefonda da görünür (H28.4)');
select is(pg_temp.tesekkur(2, 't1'), 'tamam', 'İkinci teşekkür hata vermez');
select is(pg_temp.satir(1, 't1') || ' ' || pg_temp.haberler(), '7 received yok', 'İkinci teşekkür sayılmaz, haber gitmez');
-- 24 saat
select is(pg_temp.yap(1, 'K3', 't3') || pg_temp.yap(1, 'K4', 't4'), 'tamamtamam', 'İki iş daha');
select pg_temp.an((completed_at + interval '24 hours' - interval '1 second')::text) from private.task_completions where id = pg_temp.kimlik('t3');
select is(pg_temp.tesekkur(2, 't3'), 'tamam', '24 saat dolmadan edilir');
select pg_temp.an((completed_at + interval '24 hours')::text) from private.task_completions where id = pg_temp.kimlik('t4');
select is(pg_temp.satir(2, 't4') || ' ' || pg_temp.tesekkur(2, 't4'), '5 - too_late', 'Tam 24 saatte kapanır');
select is(pg_temp.tesekkur(2, 't3') || ' ' || pg_temp.satir(2, 't3'), 'tamam 7 sent', 'Edilmiş teşekkürün yinelemesi süreden sonra da başarılı');
-- Geri alma teşekkürü de kaldırır
select pg_temp.yap(1, 'K5', 't5');
select pg_temp.tesekkur(2, 't5');
select is((select sum(points) || ' ' || sum(thanks_points) from private.point_events where completion_id = pg_temp.kimlik('t5')), '7 2', 'İş ve teşekkür');
select is(pg_temp.gerial(1, 't5'), 'tamam', 'İş geri alınır');
select is((select count(*) from private.point_events where completion_id = pg_temp.kimlik('t5')), 0::bigint, 'Puanı ve teşekkürü kalkar');
select is(pg_temp.tesekkur(2, 't5'), 'completion_undone', 'Geri alınmış işe teşekkür edilemez');
select is(pg_temp.yap(1, 'K5', 't5b') || ' ' || pg_temp.satir(2, 't5b'), 'tamam 5 available', 'Yeniden yapılan iş teşekkürsüz başlar');
-- Puandan önceki kayıt (H26.7)
select pg_temp.yap(1, 'K6', 'eski');
update private.task_completions set backfilled = true where id = pg_temp.kimlik('eski');
select is(pg_temp.satir(2, 'eski') || ' ' || pg_temp.tesekkur(2, 'eski'), '5 - not_thankable', 'Eski kayıt puanlı ama teşekkür edilemez');

-- Yalıtım (H32.7) ---------------------------------------------------------------------
select is(pg_temp.tesekkur(k, 't5b'), 'not_found', format('Kişi %s başka evin işine teşekkür edemez', k)) from (values (3), (4)) v(k);
select is(pg_temp.cagir(3, 'public.thank_completion(null)') ->> 'error', 'not_found', 'Kimliksiz istek');
select is(pg_temp.cagir(3, 'public.thank_completion(gen_random_uuid())'), '{"ok": false, "error": "not_found"}'::jsonb, 'Olmayan kayıtla başka evinki ayırt edilmez');
select is(pg_temp.hal(3) || ' ' || jsonb_array_length(pg_temp.cagir(3, 'public.get_tasks()') -> 'tasks'), 'ortak 0 0', 'B, A''dan hiçbir şey görmez');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select throws_ok(c, '42501', null, 'Üyeye kapalı: ' || c) from unnest(array[
  'select 1 from private.point_events', 'select thanked_by from private.task_completions',
  'select private.chore_points(null)', 'select private.thanks_points(null)', 'select private.thanks_obstacle(null, null, null)']) c;
set local role anon;
select throws_ok('select public.thank_completion(null)', '42501', null, 'anon teşekkür edemez');
reset role;
grant select on private.point_events to authenticated;
set local role authenticated;
select throws_ok('select 1 from private.point_events', '42501', null, 'Görünüme yanlışlıkla yetki verilse de tablo yetkisi aranır');
reset role;
revoke all on private.point_events from authenticated;
select throws_ok($$select pg_temp.cagir(99, 'public.thank_completion(null)')$$, '42501', 'Hesap bulunamadı', 'Hesapsız teşekkür');
reset role;

-- Kısıtlar
select throws_ok(format('update private.task_completions set %s where id = %L', d, pg_temp.kimlik('t2')), '23514', null, 'Kısıt: ' || d)
from unnest(array['thanked_at = now()', $$difficulty = 'x'$$]) d;
select throws_ok(format('update private.task_completions set thanked_by = done_by where id = %L', pg_temp.kimlik('t5b')), '23514', null, 'Zamansız teşekkür olmaz');

-- Haber gönderilemezse teşekkür yine kaydedilir
savepoint bozuk;
create function pg_temp.reddet() returns trigger language plpgsql as 'begin raise exception ''kapalı''; end';
create trigger reddet before insert on realtime.messages for each row execute function pg_temp.reddet();
select is(pg_temp.tesekkur(2, 't5b'), 'tamam', 'Haber gitmese de teşekkür edilir');
rollback to bozuk;

-- Ayrılma, dönme, tek üye ---------------------------------------------------------------
select pg_temp.an('2027-03-10 12:00+03');
select is(pg_temp.yap(1, 'K1', 'a1') || pg_temp.yap(2, 'Z1', 'a2') || pg_temp.yap(1, 'Z2', 'a3', true) || pg_temp.yap(2, 'K3', 'a4'), 'tamamtamamtamamtamam', 'Mart işleri');
select is(pg_temp.tesekkur(2, 'a1') || pg_temp.tesekkur(1, 'a2'), 'tamamtamam', 'Karşılıklı teşekkür');
select is(pg_temp.hal(1), 'Kisi2 47/3, Kisi1 27/2 +teşekkür', 'Ayrılmadan önce');
select is(pg_temp.cagir(2, $$public.leave_household('11111111-0000-0000-0000-000000000002')$$) ->> 'ok', 'true', 'Kişi 2 ayrılır');
select is(pg_temp.hal(1), 'ortak 4', 'Tek üyeli evde kişi puanı dönmez');
select is(pg_temp.satir(1, 'a4') || ' ' || pg_temp.tesekkur(1, 'a4'), '5 - member_left', 'Ayrılanın işine teşekkür edilemez');
select is(pg_temp.satir(1, 'a1'), '7 received', 'Ayrılandan alınan teşekkür kalır');
select is(pg_temp.yap(1, 'K7', 'tek') || ' ' || pg_temp.satir(1, 'tek'), 'tamam 5 -', 'Tek üye de satırda puanını görür');
select is(pg_temp.tesekkur(2, 'a1') || ' ' || pg_temp.hal(2), 'not_found no_household', 'Ayrılan, eski eve teşekkür edemez ve puanını okuyamaz');
-- Yeni üye, ayrılanın teşekkürünü görmez
insert into public.household_members (household_id, user_id, slot, joined_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000004', 2, '2027-03-10 12:30+03');
select is(pg_temp.hal(4), 'Kisi1 32/3, Kisi4 0/0 +teşekkür', 'Ayrılanın puanı hiç kimseye yazılmaz');
select is(pg_temp.satir(4, 'a1') || ' ' || pg_temp.tesekkur(4, 'a1') || ' ' || pg_temp.satir(4, 'a1'), '7 - tamam 7 -', 'Edilmiş teşekkür yeni üyeye açılmaz, ikinci puan eklenmez');
select is((select thanked_by from private.task_completions where id = pg_temp.kimlik('a1')), '00000000-0000-0000-0000-000000000002', 'İlk teşekkür eden kalır');
delete from public.household_members where user_id = '00000000-0000-0000-0000-000000000004';
-- Aynı kişi döner
insert into public.household_members (household_id, user_id, slot, joined_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000002', 2, '2027-03-10 13:00+03');
select is(pg_temp.hal(1), 'Kisi2 47/3, Kisi1 32/3 +teşekkür', 'Dönen kişinin puanı yeniden onun (H23.6)');
select is(pg_temp.satir(2, 'a1') || ', ' || pg_temp.satir(2, 'a2') || ', ' || pg_temp.satir(1, 'a4'), '7 sent, 22 received, 5 available', 'Teşekkürler de eskisi gibi');
select is(pg_temp.hal(1, '2027-02-01'), 'ortak ' || (select count(*) from private.task_completions where undone_at is null and completed_on between '2027-02-01' and '2027-02-28'), 'Katıldığı aydan önce puan dönmez');

-- Hesap silme: teşekkür kalır, bağ kalkar
delete from auth.users where id = '00000000-0000-0000-0000-000000000002';
select is((select thanked_by is null and thanked_at is not null from private.task_completions where id = pg_temp.kimlik('a1')), true, 'Hesabı silinenin bağı kalkar');
select is(pg_temp.satir(1, 'a1'), '7 received', 'Alınan teşekkür ve puanı kalır');
select is(pg_temp.satir(1, 'a4') || ' ' || pg_temp.tesekkur(1, 'a4'), '5 - member_left', 'Hesabı silinenin işine teşekkür edilemez');

-- Ev silme (H32.7)
select is(pg_temp.cagir(1, $$public.delete_household('00000000-0000-0000-0000-00000000000a')$$) ->> 'ok', 'true', 'Ev silinir');
select is((select count(*) from private.task_completions) + (select count(*) from private.point_events), 0::bigint, 'Puan ve teşekkür kalmaz');

select * from finish();
rollback;
