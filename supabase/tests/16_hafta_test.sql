-- Haftalık hedef, ödül ve ev sağlığı (docs/specs/puanli-oyun.md, H29-H32).
-- Ev A: 1 ve 2, İstanbul. Ev B: 3, Los Angeles. Evi olmayan: 4. İkisinde de oyun açık.
-- Her bölüm "temel" noktasına döner: 3 Ocak 2027 pazar, A'nın görevleri yeni eklenmiş.
begin;
create extension if not exists pgtap with schema extensions;
select plan(180);

insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       'u' || n || '@example.com', jsonb_build_object('display_name', 'Kisi' || n)
from generate_series(1, 4) n;
insert into public.households (id, name, type, create_request_id, timezone, game_enabled) values
  ('00000000-0000-0000-0000-00000000000a', 'Ev A', 'couple', gen_random_uuid(), 'Europe/Istanbul', true),
  ('00000000-0000-0000-0000-00000000000b', 'Ev B', 'family', gen_random_uuid(), 'America/Los_Angeles', true);
insert into public.household_members (id, household_id, user_id, slot, joined_at) values
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 1, '2026-12-05 12:00+03'),
  ('11111111-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000002', 2, '2026-12-20 12:00+03'),
  ('11111111-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000003', 1, '2026-12-01 12:00+03');

-- Testin saati; pg_temp.an() ile değişir.
create or replace function private.clock() returns timestamptz language sql stable set search_path = ''
as $$ select current_setting('test.simdi')::timestamptz $$;
create function pg_temp.an(simdi text) returns void language sql as $f$
  select set_config('test.simdi', simdi, true)
$f$;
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
create function pg_temp.sonuc(s jsonb) returns text language sql as $f$ select coalesce(s ->> 'error', 'tamam') $f$;
create function pg_temp.istek(ad text) returns uuid language sql as $f$ select md5(ad)::uuid $f$;
create function pg_temp.ev(harf text default 'a') returns uuid language sql as $f$
  select ('00000000-0000-0000-0000-00000000000' || harf)::uuid
$f$;
create function pg_temp.ekle(ad text, zorluk text, tekrar text, gun int default null, kisi int default 1, harf text default 'a') returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.create_task(%L, %L, %L, %L, %L, %L, %L)',
    pg_temp.ev(harf), ad, zorluk, tekrar, pg_temp.istek(ad), gun, gun)))
$f$;
create function pg_temp.gorev(ad text) returns uuid language sql as $f$
  select id from private.tasks where create_request_id = pg_temp.istek(ad)
$f$;
create function pg_temp.degistir(ad text, zorluk text, tekrar text, gun int default null, baslik text default null) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(1, format('public.update_task(%L, %L, %L, %L, %L, %L, null)',
    pg_temp.gorev(ad), coalesce(baslik, ad), zorluk, tekrar, gun, gun)))
$f$;
create function pg_temp.sil(ad text) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(1, format('public.delete_task(%L)', pg_temp.gorev(ad))))
$f$;
create function pg_temp.yap(kisi int, ad text, kayit text, birlikte boolean default false) returns text language plpgsql as $f$
begin
  perform set_config('test.simdi', (private.clock() + interval '1 second')::text, true);
  return pg_temp.sonuc(pg_temp.cagir(kisi, format('public.complete_task(%L, %L, %L, %L)', pg_temp.gorev(ad),
    (select private.pending_due(t, private.household_today(t.household_id)) from private.tasks t where t.id = pg_temp.gorev(ad)),
    birlikte, pg_temp.istek(kayit))));
end;
$f$;
create function pg_temp.gerial(kisi int, kayit text) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.undo_completion(%L)',
    (select id from private.task_completions where request_id = pg_temp.istek(kayit)))))
$f$;
create function pg_temp.oyun(acik boolean) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(1, format('public.set_game_enabled(%L, %L, gen_random_uuid())', pg_temp.ev(), acik)))
$f$;
create function pg_temp.odulyaz(kisi int, metin text, kimlik text default null, harf text default 'a') returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.set_reward(%L, %L, %L)', pg_temp.ev(harf), metin,
    coalesce(pg_temp.istek(kimlik), gen_random_uuid()))))
$f$;
create function pg_temp.odulkaldir(kisi int, kimlik text default null) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.remove_reward(%L, %L)', pg_temp.ev(), coalesce(pg_temp.istek(kimlik), gen_random_uuid()))))
$f$;
create function pg_temp.odul(metin text) returns uuid language sql as $f$ select id from private.rewards where title = metin $f$;
create function pg_temp.yaptik(kisi int, kimlik uuid) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.finish_reward(%L)', kimlik)))
$f$;
-- "45/52", ulaşıldıysa "55/52 tamam", hedef yoksa "20/-"; oyun kapalıysa "kapalı".
create function pg_temp.hafta(kisi int default 1) returns text language sql as $f$
  select case when s ->> 'error' is not null then s ->> 'error' when s -> 'points' is null then 'kapalı'
    else (s ->> 'points') || '/' || coalesce(s ->> 'goal', '-') || case when (s ->> 'reached')::boolean then ' tamam' else '' end end
  from pg_temp.cagir(kisi, 'public.get_home_week()') s
$f$;
-- "Film | Gezi, Yürüyüş | kilitli": bekleyen, açılanlar, bu hafta yazılabilir mi.
create function pg_temp.oduller(kisi int default 1) returns text language sql as $f$
  select coalesce(s #>> '{reward,title}', '-') || ' | '
    || coalesce((select string_agg(o ->> 'title', ', ' order by n) from jsonb_array_elements(s -> 'opened_rewards') with ordinality x(o, n)), '-')
    || case when (s ->> 'reward_locked')::boolean then ' | kilitli' else ' | açık' end
  from pg_temp.cagir(kisi, 'public.get_home_week()') s
$f$;
create function pg_temp.alan(ad text, kisi int default 1) returns text language sql as $f$
  select pg_temp.cagir(kisi, 'public.get_home_week()') ->> ad
$f$;
create function pg_temp.saglik(kisi int default 1) returns text language sql as $f$
  select coalesce((s #>> '{health,value}') || ' ' || (s #>> '{health,waiting}'), 'yok') from pg_temp.cagir(kisi, 'public.get_home_week()') s
$f$;
create function pg_temp.haberler() returns text language plpgsql as $f$
declare s text;
begin
  select string_agg(distinct event || ' ' || right(topic, 1), ', ') into s from realtime.messages;
  delete from realtime.messages;
  return coalesce(s, 'yok');
end;
$f$;

-- H29.1 örneği: 7 x 5 + 10 + 20 + 0 = 65, hedef 52. Haftalıklar salı ve çarşamba.
select pg_temp.an('2027-01-03 12:00+03');
select is(pg_temp.hafta() || ' ' || pg_temp.alan('next_week_has_goal') || ' ' || pg_temp.saglik(), '0/- false yok', 'Görevsiz ev: hedef ve sağlık yok');
select pg_temp.ekle('Bulaşık', 'easy', 'daily'), pg_temp.ekle('Cam', 'hard', 'weekly', 2), pg_temp.ekle('Çamaşır', 'medium', 'weekly', 3),
  pg_temp.ekle('Filtre', 'easy', 'monthly', 20), pg_temp.ekle('Temizlik', 'hard', 'as_needed');
select is(pg_temp.hafta() || ' ' || pg_temp.alan('next_week_has_goal'), '0/- true', 'Hafta ortasında başlayan evde hedef gelecek pazartesi (H29.8)');
select is(pg_temp.ekle('Çiçek', 'easy', 'daily', null, 3, 'b'), 'tamam', 'B''nin görevi');
savepoint temel;

-- Hafta sınırı ve saat dilimi ---------------------------------------------------------
select pg_temp.an('2027-01-03 23:59:59+03');
select is(pg_temp.hafta() || ' ' || pg_temp.alan('days_left') || ' ' || pg_temp.alan('week_start'), '0/- 1 2026-12-28', 'Pazar gecesi eski hafta');
select pg_temp.an('2027-01-04 00:00+03');
select is(pg_temp.hafta() || ' ' || pg_temp.alan('days_left') || ' ' || pg_temp.alan('week_start'), '0/52 7 2027-01-04', 'Pazartesi 00:00''da hedef 52, 7 gün (H29.1)');
select is(pg_temp.alan('day_ends_at')::timestamptz, '2027-01-05 00:00+03'::timestamptz, 'Gün sonu');
select is((select week_start from private.weeks where household_id = pg_temp.ev()), '2026-12-28'::date, 'Okuma hiçbir şey yazmaz');
select is(pg_temp.hafta(3) || ' ' || pg_temp.alan('days_left', 3), '0/- 1', 'Los Angeles''ta hâlâ pazar');
select pg_temp.an('2027-01-03 23:59:59-08');
select is(pg_temp.hafta(3), '0/-', 'B: pazar gecesi');
select pg_temp.an('2027-01-04 00:00-08');
select is(pg_temp.hafta(3), '0/28', 'B: kendi pazartesisinde başlar');
select is(pg_temp.hafta(), '0/52', 'A aynı anda kendi haftasında');
rollback to temel;
select pg_temp.an('2027-01-03 23:59:59+03');
select pg_temp.ekle('Son anda', 'medium', 'daily');
select pg_temp.an('2027-01-04 00:00:01+03');
select pg_temp.ekle('Geç', 'medium', 'daily');
select is(pg_temp.hafta(), '0/108', 'Pazar son anda eklenen plandadır (65 + 70), pazartesi eklenen değil');
rollback to temel;
-- Gece yarısından önce başlayıp kilidi sonra alan işlem yeni haftayı bozmaz.
select pg_temp.an('2027-01-04 00:00:01+03');
select pg_temp.yap(2, 'Bulaşık', 'p');
select pg_temp.an('2027-01-03 23:59:58+03');
select is(pg_temp.ekle('Yarışan', 'hard', 'daily') || ' ' || (select week_start from private.weeks where household_id = pg_temp.ev()), 'tamam 2027-01-04', 'Hafta geri dönmez');
select is(pg_temp.hafta(), '5/52', 'Plan ve puan aynı');
rollback to temel;
-- Ayın günü haftaya düşünce plana girer; kısa ayda son gün.
select pg_temp.an('2027-01-18 09:00+03');
select is(pg_temp.hafta(), '0/56', '20 Ocak bu haftada: 70, hedef 56');
select pg_temp.an('2027-02-20 09:00+03');
select pg_temp.ekle('Ay sonu', 'hard', 'monthly', 31);
select pg_temp.an('2027-02-22 09:00+03');
select is(pg_temp.hafta(), '0/68', 'Ayın 31''i şubatta 28''idir: 65 + 20');
rollback to temel;

-- Haftanın ilk işlemi ne olursa olsun plan pazartesidekidir ------------------------------
select pg_temp.oyun(false);
savepoint ilk;
select pg_temp.an('2027-01-06 10:00+03');
select is(pg_temp.sil('Cam'), 'tamam', 'Oyun kapalı, kimse açmamış, ilk işlem silme');
select is((select sum(points) from private.week_plan where household_id = pg_temp.ev()), 45::bigint, 'Plan silmeden önce oluşur, sonra 20 düşer');
select is(pg_temp.hafta(), 'kapalı', 'Kapalıyken hedef dönmez');
select is(pg_temp.oyun(true) || ' ' || pg_temp.hafta(), 'tamam 0/36', 'Açılınca doğru hedef');
rollback to ilk;
select pg_temp.an('2027-01-06 10:00+03');
select is(pg_temp.sil('Bulaşık') || ' ' || pg_temp.oyun(true) || ' ' || pg_temp.hafta(), 'tamam tamam 0/32', 'Günlük görevde pazartesi ve salı planda kalır: 10 + 10 + 20');
rollback to ilk;
select pg_temp.an('2027-01-06 10:00+03');
select is(pg_temp.ekle('Yeni', 'hard', 'daily') || ' ' || pg_temp.oyun(true) || ' ' || pg_temp.hafta(), 'tamam tamam 0/52', 'İlk işlem ekleme');
rollback to ilk;
select pg_temp.an('2027-01-06 10:00+03');
select is(pg_temp.degistir('Cam', 'easy', 'weekly', 2) || ' ' || pg_temp.oyun(true) || ' ' || pg_temp.hafta(), 'tamam tamam 0/40', 'İlk işlem zorluk düşürme: 65 - 15');
rollback to ilk;
select pg_temp.an('2027-01-06 10:00+03');
select is(pg_temp.degistir('Cam', 'hard', 'daily') || ' ' || pg_temp.oyun(true) || ' ' || pg_temp.hafta(), 'tamam tamam 0/36', 'İlk işlem tekrar değişikliği');
rollback to ilk;
select pg_temp.an('2027-01-06 10:00+03');
select is(pg_temp.yap(1, 'Cam', 'c') || ' ' || pg_temp.sil('Çamaşır') || ' ' || pg_temp.oyun(true) || ' ' || pg_temp.hafta(), 'tamam tamam tamam 20/44', 'İlk işlem tamamlama, sonra silme');
rollback to ilk;
select pg_temp.an('2027-01-03 20:00+03');
select pg_temp.yap(1, 'Bulaşık', 'pazar');
select pg_temp.an('2027-01-04 10:00+03');
select is(pg_temp.gerial(2, 'pazar') || ' ' || pg_temp.sil('Cam') || ' ' || pg_temp.oyun(true) || ' ' || pg_temp.hafta(), 'tamam tamam tamam 0/36', 'İlk işlem geri alma, sonra silme');
rollback to temel;
select pg_temp.an('2027-01-06 10:00+03');
select is(pg_temp.odulyaz(1, 'Film') || ' ' || pg_temp.sil('Cam') || ' ' || pg_temp.hafta(), 'tamam tamam 0/36', 'İlk işlem ödül, sonra silme');
rollback to temel;
select pg_temp.an('2027-01-06 10:00+03');
select is(pg_temp.cagir(2, $$public.leave_household('11111111-0000-0000-0000-000000000002')$$) ->> 'ok', 'true', 'İlk işlem ayrılma');
insert into public.household_members (household_id, user_id, slot) values (pg_temp.ev(), '00000000-0000-0000-0000-000000000004', 2);
delete from auth.users where id = '00000000-0000-0000-0000-000000000004';
select is(pg_temp.sil('Cam') || ' ' || pg_temp.hafta(), 'tamam 0/36', 'Katılma ve hesap silmeden sonra da plan aynı (H32.4, H32.6)');
rollback to temel;
-- İki hafta hiç işlem yoksa
select pg_temp.an('2027-01-20 10:00+03');
select is(pg_temp.sil('Cam') || ' ' || pg_temp.hafta(), 'tamam 0/40', 'Haftalarca işlem yokken de içinde bulunulan haftanın planı: 70 - 20');
select is((select count(*) from private.weeks where household_id = pg_temp.ev()), 1::bigint, 'Ev başına tek hafta tutulur');
rollback to temel;

-- H29.3: hafta ortası değişiklik ----------------------------------------------------------
select pg_temp.an('2027-01-07 10:00+03'); -- perşembe; salı ve çarşamba işleri gecikmiş
savepoint persembe;
select is(pg_temp.sil('Cam') || ' ' || pg_temp.hafta(), 'tamam 0/36', 'Spec örneği: gecikmiş zor iş silinir, hedeften 16 düşer');
rollback to persembe;
select is(pg_temp.yap(1, 'Cam', 'c') || pg_temp.sil('Cam') || ' ' || pg_temp.hafta(), 'tamamtamam 20/52', 'Yapılmış gün planda, puan evde kalır');
rollback to persembe;
select is(pg_temp.yap(1, 'Bulaşık', 'b') || pg_temp.sil('Bulaşık') || ' ' || pg_temp.hafta(), 'tamamtamam 5/40', 'Günlük: geçen üç gün ve yapılan bugün kalır, üç gün düşer');
rollback to persembe;
select is(pg_temp.degistir('Cam', 'hard', 'weekly', 5) || ' ' || pg_temp.hafta(), 'tamam 0/36', 'Gün değişince eski gün düşer, yenisi girmez');
select is(pg_temp.degistir('Cam', 'hard', 'weekly', 2) || ' ' || pg_temp.hafta(), 'tamam 0/36', 'Eskiye dönmek hedefi yükseltmez');
select is(pg_temp.degistir('Cam', 'hard', 'daily') || pg_temp.yap(1, 'Cam', 'c') || ' ' || pg_temp.hafta(), 'tamamtamam 20/36', 'Yeni gün yapılırsa puanı eklenir');
select pg_temp.an('2027-01-11 10:00+03');
select is(pg_temp.hafta(), '0/148', 'Gelecek hafta yeni tekrarla: 45 + 140');
rollback to persembe;
select is(pg_temp.degistir('Temizlik', 'hard', 'daily') || ' ' || pg_temp.hafta(), 'tamam 0/52', 'Gerektiğinde görev tekrarlı olunca bu hafta plana girmez');
select is(pg_temp.degistir('Çamaşır', 'medium', 'as_needed') || ' ' || pg_temp.hafta(), 'tamam 0/44', 'Tekrarlı görev gerektiğinde olunca düşer');
rollback to persembe;
select is(pg_temp.degistir('Cam', 'easy', 'weekly', 2) || ' ' || pg_temp.hafta(), 'tamam 0/40', 'Zorluk düşer: kalan gün yeni puanla');
select is(pg_temp.degistir('Cam', 'hard', 'weekly', 2) || ' ' || pg_temp.hafta(), 'tamam 0/40', 'Yeniden artınca hedef artmaz');
select is(pg_temp.degistir('Bulaşık', 'hard', 'daily') || ' ' || pg_temp.hafta(), 'tamam 0/40', 'Zorluk artar: değişmez');
select is(pg_temp.yap(2, 'Bulaşık', 'b') || ' ' || pg_temp.hafta(), 'tamam 20/40', 'Yeni iş yeni puanla');
rollback to persembe;
select is(pg_temp.yap(1, 'Cam', 'c') || pg_temp.degistir('Cam', 'easy', 'weekly', 2) || ' ' || pg_temp.hafta(), 'tamamtamam 20/52', 'Yapılmış gün eski puanıyla kalır');
select is(pg_temp.gerial(1, 'c') || ' ' || pg_temp.hafta(), 'tamam 0/40', 'Geri alınınca kalan gün olur, yeni puanla sayılır');
rollback to persembe;
select is(pg_temp.yap(1, 'Cam', 'c') || pg_temp.degistir('Cam', 'hard', 'weekly', 6) || pg_temp.gerial(1, 'c') || ' ' || pg_temp.hafta(), 'tamamtamamtamam 0/36', 'Günü değişmiş görevin geri alınan eski günü de düşer');
rollback to persembe;
select is(pg_temp.degistir('Cam', 'hard', 'weekly', 2, 'Camlar') || ' ' || pg_temp.hafta(), 'tamam 0/52', 'Başlık değişince aynı');
select is(pg_temp.ekle('Yeni', 'hard', 'weekly', 7) || ' ' || pg_temp.sil('Yeni') || ' ' || pg_temp.hafta(), 'tamam tamam 0/52', 'Bu hafta eklenen silinse de aynı');
rollback to persembe;
-- Reddedilen istek planı değiştirmez
select is(pg_temp.degistir('Cam', 'yok', 'weekly', 2) || ' ' || pg_temp.hafta(), 'invalid_input 0/52', 'Geçersiz düzenleme');
rollback to temel;

-- H29.4, H26.2: evin puanı ------------------------------------------------------------------
select pg_temp.an('2027-01-11 10:00+03');
select is(pg_temp.yap(1, 'Cam', 'eski') || ' ' || pg_temp.hafta(), 'tamam 20/52', 'Geçen haftadan gecikmiş iş bu haftaya sayılır');
select is(pg_temp.yap(1, 'Bulaşık', 'b', true) || ' ' || pg_temp.hafta(2), 'tamam 25/52', 'Birlikte yapılan bir kez');
select pg_temp.yap(1, 'Temizlik', 't' || n) from generate_series(1, 3) n;
select is(pg_temp.hafta(), '65/52 tamam', 'Gerektiğinde günde iki kez sayılır');
select is(pg_temp.cagir(2, format('public.thank_completion(%L)', (select id from private.task_completions where request_id = pg_temp.istek('eski')))) ->> 'ok', 'true', 'Teşekkür');
select is(pg_temp.hafta(), '65/52 tamam', 'Teşekkür evin puanına girmez');
select pg_temp.an('2027-01-12 10:00+03');
select is(pg_temp.yap(1, 'Cam', 'yeni') || ' ' || pg_temp.hafta(), 'tamam 85/52 tamam', 'Bu haftanın günü ayrıca yapılır');
rollback to temel;

-- H29.5-H29.7, H30: ulaşma, geri alma, ödül -----------------------------------------------------
select pg_temp.an('2027-01-06 10:00+03');
delete from realtime.messages;
select is(pg_temp.odulyaz(1, '  Film gecesi '), 'tamam', 'Ödül yazılır');
select is(pg_temp.haberler(), 'tasks_changed 1, tasks_changed 2', 'İki telefona haber gider (H32.8)');
select is(pg_temp.oduller(2) || ' ' || pg_temp.alan('has_reward'), 'Film gecesi | - | açık true', 'Eş de görür');
select is(pg_temp.odulyaz(2, 'Film gecesi') || ' ' || pg_temp.haberler(), 'tamam yok', 'Aynı metin haber üretmez');
select is(pg_temp.odulyaz(2, 'Uzun yürüyüş', 'r2') || ' ' || pg_temp.oduller(), 'tamam Uzun yürüyüş | - | açık', 'Eş değiştirir, haftada tek ödül');
select is(pg_temp.odulyaz(1, 'Kahvaltı') || ' ' || pg_temp.odulyaz(2, 'Uzun yürüyüş', 'r2') || ' ' || pg_temp.oduller(), 'tamam tamam Kahvaltı | - | açık', 'Yineleme eşin değişikliğini ezmez (H32.9)');
select is(pg_temp.odulkaldir(1, 'k1') || ' ' || pg_temp.oduller() || ' ' || pg_temp.alan('has_reward'), 'tamam - | - | açık false', 'Kaldırılır');
select pg_temp.odulyaz(2, 'Film');
select is(pg_temp.odulkaldir(1, 'k1') || ' ' || pg_temp.oduller(), 'tamam Film | - | açık', 'Yinelenen kaldırma yeni ödülü silmez');
select is(pg_temp.odulyaz(1, m), 'invalid_input', 'Geçersiz metin: ' || coalesce(left(m, 5), 'null')) from unnest(array['', '   ', repeat('a', 51), U&'\200B', null]) m;
select is(pg_temp.oduller(), 'Film | - | açık', 'Reddedilen yazma eskisini silmez');
select is(pg_temp.odulyaz(1, repeat('ş', 50)) || pg_temp.odulyaz(1, 'Film'), 'tamamtamam', '50 karakter geçerli');
select is(pg_temp.yaptik(1, pg_temp.odul('Film')), 'reward_not_open', 'Açılmamış ödüle Yaptık denmez');
-- 20 + 20 + 5 = 45, hedef 52
select pg_temp.yap(1, 'Temizlik', 't1'), pg_temp.yap(1, 'Temizlik', 't2'), pg_temp.yap(1, 'Bulaşık', 'b1');
select is(pg_temp.hafta() || ' ' || pg_temp.oduller(), '45/52 Film | - | açık', 'Hedefin altında ödül bekler');
savepoint kirkbes;
select is(pg_temp.yap(2, 'Çamaşır', 'ç1') || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(2), 'tamam 55/52 tamam - | Film | kilitli', 'Ulaşılınca ödül açılır ve kilitlenir');
select is(pg_temp.odulyaz(1, 'Başka') || ' ' || pg_temp.odulkaldir(1), 'reward_locked reward_locked', 'Açılan ödül değişmez (H30.4)');
select is(pg_temp.ekle('Ek', 'hard', 'daily') || pg_temp.degistir('Bulaşık', 'hard', 'daily') || ' ' || pg_temp.hafta(), 'tamamtamam 55/52 tamam', 'Görev değişikliği ulaşılanı geri almaz');
select is(pg_temp.gerial(1, 'ç1') || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 45/52 Film | - | açık', 'Geri alma: yeniden sürüyor, ödül bekliyor');
select is(pg_temp.odulyaz(2, 'Gezi'), 'tamam', 'Yeniden yazılabilir');
select is(pg_temp.yap(1, 'Çamaşır', 'ç2') || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 55/52 tamam - | Gezi | kilitli', 'Yeniden ulaşılır');
-- "Yaptık"
select set_config('test.odul', pg_temp.odul('Gezi')::text, true);
delete from realtime.messages;
select is(pg_temp.yaptik(2, pg_temp.odul('Gezi')) || ' ' || pg_temp.oduller() || ' ' || pg_temp.haberler(), 'tamam - | - | kilitli tasks_changed 1, tasks_changed 2', 'Yaptık ödülü kaldırır');
select is(pg_temp.yaptik(1, current_setting('test.odul')::uuid) || ' ' || pg_temp.haberler(), 'tamam yok', 'Eşin ardından ya da yineleyerek Yaptık: hata yok');
select is((select count(*) from private.rewards), 0::bigint, 'Yapılan ödülün metni tutulmaz');
select is(pg_temp.gerial(1, 'ç2') || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 45/52 - | - | kilitli', 'Yapıldıysa geri alma yeni ödüle izin vermez');
select is(pg_temp.odulyaz(1, 'İkinci'), 'reward_locked', 'Haftada en çok bir ödül (H30.1)');
select pg_temp.an('2027-01-11 10:00+03');
select is(pg_temp.odulyaz(1, 'Yeni hafta') || ' ' || pg_temp.oduller(), 'tamam Yeni hafta | - | açık', 'Yeni haftada yazılır');
rollback to kirkbes;
-- Silmeyle ulaşma; eşitlik yeter
select is(pg_temp.sil('Çamaşır') || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 45/44 tamam - | Film | kilitli', 'Silme hedefi indirince ulaşılır (H29.5)');
rollback to kirkbes;
select pg_temp.gerial(1, 'b1'), pg_temp.ekle('Ufak', 'easy', 'as_needed'), pg_temp.sil('Çamaşır');
select is(pg_temp.hafta(), '40/44', '4 eksik');
select is(pg_temp.degistir('Cam', 'medium', 'weekly', 2) || ' ' || pg_temp.hafta(), 'tamam 40/36 tamam', 'Zorluk düşmesiyle de ulaşılır');
rollback to temel;
select pg_temp.an('2027-01-04 10:00+03');
select pg_temp.sil('Bulaşık'), pg_temp.sil('Çamaşır'), pg_temp.ekle('B5', 'easy', 'as_needed'), pg_temp.ekle('B10', 'medium', 'as_needed');
select pg_temp.yap(1, 'B5', 'b5'), pg_temp.yap(1, 'B10', 'b10');
select is(pg_temp.hafta(), '15/16', 'Bir eksik');
rollback to temel;
select pg_temp.an('2027-01-05 10:00+03');
select pg_temp.degistir('Cam', 'medium', 'weekly', 2), pg_temp.sil('Çamaşır'), pg_temp.sil('Filtre');
select pg_temp.an('2027-01-11 10:00+03');
select pg_temp.degistir('Bulaşık', 'easy', 'daily'), pg_temp.ekle('H', 'easy', 'weekly', 1);
select pg_temp.an('2027-01-18 10:00+03'); -- 35 + 10 + 5 = 50, hedef 40
select pg_temp.yap(1, 'Temizlik', 'x1'), pg_temp.yap(1, 'Temizlik', 'x2');
select is(pg_temp.hafta(), '40/40 tamam', 'Tam eşitlikte ulaşılır');
rollback to temel;

-- H29.6, H30.5, H30.6: hafta biter ------------------------------------------------------------------
select pg_temp.an('2027-01-10 22:00+03');
select pg_temp.odulyaz(1, 'Film');
select pg_temp.yap(1, 'Temizlik', 't1'), pg_temp.yap(1, 'Temizlik', 't2'), pg_temp.yap(1, 'Bulaşık', 'b1');
savepoint pazar;
select pg_temp.an('2027-01-11 00:00+03');
select is(pg_temp.hafta() || ' ' || pg_temp.oduller(), '0/52 Film | - | açık', 'Kaçan hafta: 0''dan başlar, ödül taşınır');
select is(pg_temp.ekle('Yaz', 'easy', 'daily') || ' ' || pg_temp.oduller(), 'tamam Film | - | açık', 'İlk yazmadan sonra da');
rollback to pazar;
select pg_temp.yap(1, 'Çamaşır', 'ç1');
select pg_temp.an('2027-01-11 10:00+03');
select is(pg_temp.hafta() || ' ' || pg_temp.oduller(), '0/52 - | Film | açık', 'Açılan ödül görünmeyi sürdürür, yeni hafta ödülsüz başlar');
select is(pg_temp.gerial(1, 'ç1') || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 0/52 - | Film | açık', 'Pazartesi geri almak biten haftayı değiştirmez');
select is(pg_temp.yap(1, 'Çamaşır', 'ç2') || ' ' || pg_temp.hafta(), 'tamam 10/52', 'Yeniden yapılırsa yeni haftaya girer (bilinen risk)');
select pg_temp.odulyaz(2, 'Gezi');
select pg_temp.yap(1, 'Temizlik', 't3'), pg_temp.yap(1, 'Temizlik', 't4'), pg_temp.yap(1, 'Bulaşık', 'b2');
select is(pg_temp.hafta() || ' ' || pg_temp.oduller(), '55/52 tamam - | Film, Gezi | kilitli', 'İki açık ödül, eskisi üstte');
select is(pg_temp.yaptik(1, pg_temp.odul('Film')) || ' ' || pg_temp.oduller(), 'tamam - | Gezi | kilitli', 'Eskisi kalkar');
select is(pg_temp.gerial(1, 'b2') || ' ' || pg_temp.oduller(), 'tamam Gezi | - | açık', 'Eski haftanın Yaptık''ı bu haftanın ödülünü kilitlemez');
rollback to temel;

-- H29.7: plan 0 -----------------------------------------------------------------------------------
select pg_temp.an('2027-01-04 10:00+03');
select pg_temp.odulyaz(1, 'Film');
select pg_temp.yap(1, 'Temizlik', 't1'), pg_temp.yap(1, 'Temizlik', 't2');
savepoint sifir;
select pg_temp.sil('Bulaşık'), pg_temp.sil('Çamaşır');
select is(pg_temp.hafta(), '40/16 tamam', 'Ulaşıldı');
select is(pg_temp.sil('Cam') || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 40/- tamam - | Film | kilitli', 'Plan 0''a inince ulaşılan kalır');
select is(pg_temp.alan('next_week_has_goal') || ' ' || pg_temp.saglik(), 'false 100 0', 'Yalnızca günü düşmeyen aylık görev: gelecek hafta da hedef yok');
select is(pg_temp.gerial(1, 't1') || ' ' || pg_temp.hafta(), 'tamam 20/- tamam', 'Hedef 0 iken geri alma ulaşılanı bozmaz');
select pg_temp.an('2027-01-11 10:00+03');
select is(pg_temp.hafta() || ' ' || pg_temp.alan('next_week_has_goal'), '0/- true', 'Aylık görev 20 Ocak''ta: gelecek hafta hedef var');
select is(pg_temp.odulyaz(1, 'Hedefsiz') || ' ' || pg_temp.oduller(), 'tamam Hedefsiz | Film | açık', 'Hedefsiz haftada ödül yazılır (H30.8)');
select is(pg_temp.yap(1, 'Temizlik', 't5') || ' ' || pg_temp.hafta(), 'tamam 20/-', 'Hedefsiz haftada puan kazanılır, ulaşıldı denmez');
select is(pg_temp.sil('Filtre') || ' ' || pg_temp.alan('next_week_has_goal') || ' ' || pg_temp.saglik(), 'tamam false yok', 'Tekrarlı görev yok: sağlık null');
rollback to sifir;
select pg_temp.gerial(1, 't1'), pg_temp.gerial(1, 't2');
select pg_temp.sil('Bulaşık'), pg_temp.sil('Çamaşır'), pg_temp.sil('Cam');
select is(pg_temp.hafta() || ' ' || pg_temp.oduller(), '0/- Film | - | açık', 'Ulaşılmadan 0''a inen planda hedef yok');
rollback to temel;

-- Tek iş yapılır, günü değişir, geri alınır: plan da puan da 0'a iner
select pg_temp.an('2027-01-04 10:00+03');
select pg_temp.sil('Bulaşık'), pg_temp.sil('Çamaşır');
select pg_temp.odulyaz(1, 'Film');
select pg_temp.an('2027-01-12 10:00+03');
select is(pg_temp.yap(1, 'Cam', 'tek') || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 20/16 tamam - | Film | kilitli', 'Tek işle ulaşılır');
select is(pg_temp.degistir('Cam', 'hard', 'weekly', 4) || ' ' || pg_temp.hafta(), 'tamam 20/16 tamam', 'Günü değişir, yapılan gün planda');
savepoint tek;
select is(pg_temp.gerial(2, 'tek') || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 0/- Film | - | açık', 'Puan da 0''a inince ulaşılmış sayılmaz, ödül yeniden bekler');
select is(pg_temp.odulyaz(2, 'Gezi') || ' ' || pg_temp.oduller(), 'tamam Gezi | - | açık', 'Ödül yeniden değiştirilebilir');
rollback to tek;
select pg_temp.yaptik(1, pg_temp.odul('Film'));
select is(pg_temp.gerial(2, 'tek') || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 0/- - | - | kilitli', 'Yaptık denmişse öyle kalır, o hafta yenisi yazılmaz (H30.4)');
select pg_temp.an('2027-01-18 10:00+03');
select is(pg_temp.odulyaz(1, 'Yeni') || ' ' || pg_temp.oduller(), 'tamam Yeni | - | açık', 'Sonraki hafta yazılır');
rollback to temel;

-- H32.1-H32.3: oyun kapalı ---------------------------------------------------------------------------
select pg_temp.an('2027-01-05 10:00+03');
select pg_temp.odulyaz(1, 'Film'), pg_temp.oyun(false);
select is(pg_temp.cagir(2, 'public.get_home_week()'), jsonb_build_object('ok', true, 'household_id', pg_temp.ev(), 'game_enabled', false, 'has_reward', true), 'Kapalıyken yalnızca ödül olup olmadığı döner (H32.5)');
select is(pg_temp.odulyaz(1, 'x') || ' ' || pg_temp.odulkaldir(1) || ' ' || pg_temp.yaptik(1, pg_temp.odul('Film')), 'game_disabled game_disabled game_disabled', 'Kapalıyken ödül yazılmaz');
select pg_temp.yap(1, 'Temizlik', 't1'), pg_temp.yap(1, 'Temizlik', 't2'), pg_temp.yap(1, 'Cam', 'c1');
select is((select reached from private.weeks where household_id = pg_temp.ev()), false, 'Kapalıyken sonuç oluşmaz');
savepoint kapali;
select is(pg_temp.oyun(true) || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 60/52 tamam - | Film | kilitli', 'Açılınca pazartesiden beri sayılır, ödül o anda açılır');
select pg_temp.oyun(false);
select pg_temp.gerial(1, 'c1');
select is((select reached::text from private.weeks where household_id = pg_temp.ev()) || (select count(*) from private.rewards where opened_week is null), 'false1', 'Kapalıyken geri alma ödülü yeniden bekletir');
select is(pg_temp.oyun(true) || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 40/52 Film | - | açık', 'Açılınca sürüyor');
rollback to kapali;
select pg_temp.an('2027-01-11 10:00+03');
select is(pg_temp.oyun(true) || ' ' || pg_temp.hafta() || ' ' || pg_temp.oduller(), 'tamam 0/52 Film | - | açık', 'Hafta kapalı bitti: sonuç yok, ödül taşınır');
rollback to kapali;
select pg_temp.oyun(true), pg_temp.oyun(false);
select pg_temp.an('2027-01-11 10:00+03');
select is(pg_temp.oyun(true) || ' ' || pg_temp.oduller(), 'tamam - | Film | açık', 'Açıkken açılmış ödül kapalı dönemde durur');
rollback to temel;

-- H32.4-H32.7: ayrılma, katılma, hesap silme, yalıtım ------------------------------------------------------
select pg_temp.an('2027-01-05 10:00+03');
select pg_temp.odulyaz(1, 'Film');
select pg_temp.yap(1, 'Temizlik', 't1'), pg_temp.yap(2, 'Temizlik', 't2'), pg_temp.yap(2, 'Cam', 'c1');
select pg_temp.an('2027-01-11 10:00+03');
select pg_temp.odulyaz(2, 'Gezi'), pg_temp.yap(2, 'Temizlik', 't3');
select is(pg_temp.hafta() || ' ' || pg_temp.saglik() || ' ' || pg_temp.oduller(), '20/52 62 2 Gezi | Film | açık', 'Ayrılmadan önce');
-- Başka evin kişisi ve evsiz kişi
select is(pg_temp.hafta(3) || ' ' || pg_temp.oduller(3) || ' ' || pg_temp.alan('has_reward', 3), '0/28 - | - | açık false', 'B yalnızca kendi haftasını görür');
select is(pg_temp.odulyaz(3, 'x') || ' ' || pg_temp.odulyaz(4, 'x') || ' ' || pg_temp.odulyaz(3, 'x', null, 'a'), 'not_member not_member not_member', 'Başka evin ödülü yazılmaz');
select is(pg_temp.sonuc(pg_temp.cagir(3, format('public.remove_reward(%L, gen_random_uuid())', pg_temp.ev()))), 'not_member', 'Başka evin ödülü kaldırılmaz');
select is(pg_temp.yaptik(3, pg_temp.odul('Film')) || ' ' || (pg_temp.cagir(3, format('public.finish_reward(%L)', pg_temp.odul('Film'))) ->> 'household_id'), 'tamam ' || pg_temp.ev('b'), 'Başka evin ödülü, olmayan ödülle aynı yanıtı verir');
select is(pg_temp.yaptik(4, pg_temp.odul('Film')) || ' ' || pg_temp.hafta(4), 'no_household no_household', 'Evi olmayan');
select is(pg_temp.oduller(), 'Gezi | Film | açık', 'A''nın ödülleri yerinde');
select is(pg_temp.sonuc(pg_temp.cagir(1, format('public.set_reward(null, %L, gen_random_uuid())', 'x'))) || ' ' || pg_temp.sonuc(pg_temp.cagir(1, format('public.set_reward(%L, %L, null)', pg_temp.ev(), 'x'))), 'not_member invalid_input', 'Eksik girdi');
savepoint iki;
select is(pg_temp.cagir(2, $$public.leave_household('11111111-0000-0000-0000-000000000002')$$) ->> 'ok', 'true', 'Kişi 2 ayrılır');
select is(pg_temp.hafta() || ' ' || pg_temp.saglik() || ' ' || pg_temp.oduller() || ' ' || pg_temp.alan('has_reward'), '20/52 62 2 - | - | açık false', 'Puan, hedef ve sağlık aynı; iki ödül de silinir');
select is((select count(*) from private.rewards), 0::bigint, 'Metin veritabanında da kalmaz');
select is(pg_temp.hafta(2) || ' ' || pg_temp.odulyaz(2, 'x'), 'no_household not_member', 'Ayrılan okuyamaz ve yazamaz');
select is(pg_temp.odulyaz(1, 'Tek') || pg_temp.yap(1, 'Temizlik', 't4') || pg_temp.yap(1, 'Cam', 'c2') || ' ' || pg_temp.hafta(), 'tamamtamamperiod_changed 40/52', 'Tek üye sürdürür');
insert into public.household_members (household_id, user_id, slot) values (pg_temp.ev(), '00000000-0000-0000-0000-000000000004', 2);
select is(pg_temp.hafta(4) || ' ' || pg_temp.oduller(4), '40/52 Tek | - | açık', 'Yeni üye süren haftayı görür, eski ödülleri görmez');
delete from public.household_members where user_id = '00000000-0000-0000-0000-000000000004';
select is(pg_temp.oduller(), '- | - | açık', 'Yeni üye ayrılınca da silinir');
insert into public.household_members (household_id, user_id, slot) values (pg_temp.ev(), '00000000-0000-0000-0000-000000000002', 2);
select is(pg_temp.hafta(2) || ' ' || pg_temp.oduller(2), '40/52 - | - | açık', 'Dönen kişi haftayı görür, ödüller geri gelmez');
rollback to iki;
select pg_temp.oyun(false);
select pg_temp.cagir(2, $$public.leave_household('11111111-0000-0000-0000-000000000002')$$);
select is((select count(*) from private.rewards), 0::bigint, 'Oyun kapalıyken de ayrılma ödülleri siler');
rollback to iki;
delete from auth.users where id = '00000000-0000-0000-0000-000000000002';
select is(pg_temp.hafta() || ' ' || pg_temp.oduller(), '20/52 - | - | açık', 'Hesap silme: puan kalır, ödüller silinir');
select is(pg_temp.cagir(1, format('public.delete_household(%L)', pg_temp.ev())) ->> 'ok', 'true', 'Ev silinir');
select is((select count(*) from private.weeks where household_id = pg_temp.ev()) + (select count(*) from private.week_plan where household_id = pg_temp.ev())
  + (select count(*) from private.rewards) + (select count(*) from private.reward_requests), 0::bigint, 'Hedef ve ödül de silinir');
rollback to temel;
-- Ulaşılmış hafta içinde ayrılma
select pg_temp.an('2027-01-05 10:00+03');
select pg_temp.odulyaz(1, 'Film'), pg_temp.yap(1, 'Temizlik', 't1'), pg_temp.yap(1, 'Temizlik', 't2'), pg_temp.yap(1, 'Cam', 'c1');
select pg_temp.cagir(2, $$public.leave_household('11111111-0000-0000-0000-000000000002')$$);
select is(pg_temp.hafta() || ' ' || pg_temp.oduller(), '60/52 tamam - | - | kilitli', 'Ulaşılan hedef kalır, o haftaya yeni ödül yazılmaz');
rollback to temel;

-- H31: ev sağlığı -----------------------------------------------------------------------------------
select pg_temp.an('2027-01-10 12:00+03');
select pg_temp.sil('Çamaşır'), pg_temp.sil('Cam'), pg_temp.sil('Filtre'), pg_temp.sil('Bulaşık');
select is(pg_temp.saglik(), 'yok', 'Yalnızca gerektiğinde: sağlık yok (H31.4)');
-- Spec örneği: günlük kolay, haftalık orta (pazar) ve zor (salı), aylık kolay
select pg_temp.ekle('Günlük', 'easy', 'daily'), pg_temp.ekle('Orta', 'medium', 'weekly', 7), pg_temp.ekle('Zor', 'hard', 'weekly', 2), pg_temp.ekle('Aylık', 'easy', 'monthly', 20);
select is(pg_temp.saglik(), '100 0', 'Günü bugün olan iş düşürmez (H31.3)');
select is(pg_temp.yap(1, 'Günlük', 'g1') || pg_temp.yap(1, 'Orta', 'o1'), 'tamamtamam', 'Pazar işleri');
select pg_temp.an('2027-01-12 12:00+03');
select is(pg_temp.saglik(), '87 1', 'Dünkü günlük yapılmadı, bugünkü de: 35/40, aşağı yuvarlanır');
savepoint gunluk;
select is(pg_temp.yap(2, 'Günlük', 'g2') || ' ' || pg_temp.saglik(), 'tamam 100 0', 'Bugün yapılınca hemen döner');
select pg_temp.an('2027-01-13 12:00+03');
select is(pg_temp.saglik(), '50 1', 'Spec örneği: yalnızca zor iş gecikmiş');
select is(pg_temp.degistir('Zor', 'easy', 'weekly', 2) || ' ' || pg_temp.saglik(), 'tamam 80 1', 'Bugünkü zorlukla: 20/25');
select pg_temp.degistir('Zor', 'hard', 'weekly', 2);
select is(pg_temp.yap(1, 'Zor', 'z1') || ' ' || pg_temp.saglik(), 'tamam 100 0', 'Yapılınca 100');
select is(pg_temp.gerial(1, 'z1') || ' ' || pg_temp.saglik(), 'tamam 50 1', 'Geri alınınca yeniden bekler');
select is(pg_temp.sil('Zor') || ' ' || pg_temp.saglik(), 'tamam 100 0', 'Silinen iş hesaptan çıkar');
rollback to gunluk;
select pg_temp.an('2027-01-25 12:00+03');
select is(pg_temp.saglik(), '0 4', 'Hepsi bekliyor: 0, 4 iş');
select pg_temp.ekle('Yeni günlük', 'easy', 'daily');
select is(pg_temp.saglik(), '11 4', 'Bugün eklenen günlük beklemez: 5/45');
select pg_temp.an('2027-01-26 12:00+03');
select is(pg_temp.saglik(), '44 4', 'Ertesi gün bekler; salı işinin yeni günü bugün olduğu için o beklemez');
rollback to temel;

-- Haber (H32.8): yazan her işlem eski adlarla duyurulur ---------------------------------------------------
select pg_temp.an('2027-01-05 10:00+03');
select pg_temp.odulyaz(1, 'Film');
delete from realtime.messages;
select pg_temp.odulkaldir(2);
select is(pg_temp.haberler(), 'tasks_changed 1, tasks_changed 2', 'Kaldırma iki telefona duyurulur');
select pg_temp.odulkaldir(2);
select is(pg_temp.haberler(), 'yok', 'Olmayan ödülü kaldırma haber üretmez');
select pg_temp.odulyaz(1, 'Film');
select ok((select bool_and(payload - 'id' = '{}' and private) from realtime.messages), 'Haber ödül metnini taşımaz');
delete from realtime.messages;
select pg_temp.cagir(2, $$public.leave_household('11111111-0000-0000-0000-000000000002')$$);
select is(pg_temp.haberler(), 'household_changed 1, household_changed 2', 'Ayrılma tek tür haber verir');
create function pg_temp.reddet() returns trigger language plpgsql as 'begin raise exception ''kapalı''; end';
create trigger reddet before insert on realtime.messages for each row execute function pg_temp.reddet();
select is(pg_temp.odulyaz(1, 'Habersiz') || ' ' || pg_temp.oduller(), 'tamam Habersiz | - | açık', 'Haber gitmese de ödül yazılır');
rollback to temel;

-- Yetkiler ve kısıtlar --------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select throws_ok(c, '42501', null, 'Üyeye kapalı: ' || c) from unnest(array[
  'select 1 from private.weeks', 'select 1 from private.week_plan', 'select 1 from private.rewards', 'select 1 from private.reward_requests',
  'select private.home_week_json(null)', 'select private.write_reward(null, null, null)', 'select private.refresh_week(null)',
  'select private.ensure_week(null)', 'select private.planned_days(null, null)', 'select private.health_json(null, null)']) c;
set local role anon;
select throws_ok('select public.' || c, '42501', null, 'anon: ' || c) from unnest(array[
  'get_home_week()', 'set_reward(null, null, null)', 'remove_reward(null, null)', 'finish_reward(null)']) c;
reset role;
select throws_ok(format('select pg_temp.cagir(99, %L)', c), '42501', 'Hesap bulunamadı', 'Hesapsız: ' || c) from unnest(array[
  'public.get_home_week()', 'public.set_reward(null, null, null)', 'public.finish_reward(null)']) c;
reset role;
select throws_ok(format('insert into private.rewards (household_id, title) values (%L, %L), (%L, %L)', pg_temp.ev(), 'a', pg_temp.ev(), 'b'), '23505', null, 'Bekleyen tek ödül');
select throws_ok(format('update private.weeks set week_start = %L where household_id = %L', '2027-01-05', pg_temp.ev()), '23514', null, 'Hafta pazartesi başlar');
select is((select indexdef like '%(task_id, completed_on) WHERE (undone_at IS NULL)' from pg_indexes where indexname = 'task_completions_done_on_idx'), true, 'Günlük sınırın indeksi');

select * from finish();
rollback;
