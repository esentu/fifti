-- Görevler (#29). Başlıklardaki numaralar docs/specs/gorevler-ve-bugun.md'dendir.
-- Aynı anda gelen istekler supabase/scripts/api-ve-yaris-testi.sh içinde.
begin;
create extension if not exists pgtap with schema extensions;
select plan(161);

insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       'u' || n || '@example.com', jsonb_build_object('display_name', 'Kisi' || n)
from generate_series(1, 5) n;

-- Saat testte elle ayarlanır (işlemle birlikte geri alınır).
create or replace function private.clock() returns timestamptz language sql stable set search_path = ''
as $f$ select current_setting('test.simdi')::timestamptz $f$;
create function pg_temp.an(simdi text) returns void language sql as $f$
  select set_config('test.simdi', simdi, true)
$f$;

-- Çağrıyı gerçek istemci rolüyle ve verilen kişi olarak yapar.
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
create temp table g (ad text primary key, id uuid);
create function pg_temp.ev() returns uuid language sql as $f$
  select id from public.households where name = 'Ev'
$f$;
create function pg_temp.uye(kisi int) returns uuid language sql as $f$
  select id from public.household_members
  where user_id = ('00000000-0000-0000-0000-' || lpad(kisi::text, 12, '0'))::uuid
$f$;
create function pg_temp.ekle(ad text, tekrar text, gun int default null, sorumlu uuid default null) returns jsonb language plpgsql as $f$
declare s jsonb;
begin
  s := pg_temp.cagir(1, format('public.create_task(%L, %L, %L, %L, gen_random_uuid(), %L, %L, %L)',
    pg_temp.ev(), ad, 'medium', tekrar, gun, gun, sorumlu));
  insert into g values (ad, (s #>> '{task,id}')::uuid) on conflict on constraint g_pkey do update set id = excluded.id;
  return s;
end;
$f$;
create function pg_temp.duzenle(p_ad text, tekrar text, gun int default null, baslik text default null, sorumlu uuid default null) returns text language sql as $f$
  select pg_temp.hata(2, format('public.update_task(%L, %L, %L, %L, %L, %L, %L)',
    (select id from g where g.ad = p_ad), coalesce(baslik, p_ad), 'medium', tekrar, gun, gun, sorumlu))
$f$;
create function pg_temp.gorev(p_ad text) returns jsonb language sql as $f$
  select t from jsonb_array_elements(pg_temp.cagir(1, 'public.get_tasks()') -> 'tasks') t
  where t ->> 'id' = (select id::text from g where g.ad = p_ad)
$f$;
-- gun: ekranda görünen gün; verilmezse güncel bekleyen gün.
create function pg_temp.yap(p_ad text, kisi int default 1, birlikte boolean default false, istek uuid default gen_random_uuid(), gun text default null) returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format('public.complete_task(%L, %L, %L, %L)', (select id from g where g.ad = p_ad),
    coalesce(gun, pg_temp.gorev(p_ad) ->> 'due_on'), birlikte, istek))
$f$;
-- "durum bekleyen-gün sıradaki-gün"
create function pg_temp.durum(p_ad text) returns text language sql as $f$
  select concat_ws(' ', t ->> 'status', coalesce(t ->> 'due_on', '-'), coalesce(t ->> 'next_on', '-')) from pg_temp.gorev(p_ad) t
$f$;
create function pg_temp.geri_al(p_ad text, kisi int default 1) returns text language sql as $f$
  select pg_temp.hata(kisi, format('public.undo_completion(%L)', pg_temp.gorev(p_ad) #>> '{last_completion,id}'))
$f$;

-- Dönem hesabı ------------------------------------------------------------------
select is(private.day_in_month(ay::date, gun), beklenen::date, 'Kısa ay: ' || beklenen)
from (values
  ('2026-01-01', 31, '2026-01-31'), ('2026-02-01', 31, '2026-02-28'), ('2026-02-01', 29, '2026-02-28'),
  ('2028-02-01', 31, '2028-02-29'), ('2028-02-01', 29, '2028-02-29'), ('2028-02-01', 30, '2028-02-29'),
  ('2100-02-01', 29, '2100-02-28'), ('2026-03-01', 31, '2026-03-31'), ('2026-04-01', 31, '2026-04-30'),
  ('2026-04-01', 1, '2026-04-01'), ('2026-12-01', 31, '2026-12-31')
) v(ay, gun, beklenen);

select is(concat_ws(' ', coalesce(o.due::text, '-'), coalesce(o.next_on::text, '-')), beklenen, aciklama)
from (values
  ('daily', null, '2026-01-01', '2026-05-10', '2026-05-10 2026-05-11', 'Her gün: dönem o gündür'),
  ('weekly', 4, '2026-01-01', '2026-12-24', '2026-12-24 2026-12-31', 'Haftalık: gününde (perşembe)'),
  ('weekly', 4, '2026-01-01', '2026-12-26', '2026-12-24 2026-12-31', 'Haftalık: iki gün sonra dönem sürer'),
  ('weekly', 4, '2026-01-01', '2026-12-30', '2026-12-24 2026-12-31', 'Haftalık: dönemin son günü'),
  ('weekly', 4, '2026-01-01', '2026-12-31', '2026-12-31 2027-01-07', 'Haftalık: yeni dönem, yıl geçişi'),
  ('weekly', 7, '2026-01-01', '2026-12-27', '2026-12-27 2027-01-03', 'Haftalık: pazar'),
  ('weekly', 1, '2026-01-01', '2026-12-27', '2026-12-21 2026-12-28', 'Haftalık: pazartesi, pazar günü bakınca'),
  ('weekly', 4, '2026-12-26', '2026-12-26', '- 2026-12-31', 'Haftalık: başlangıçtan önceki gün gecikme sayılmaz'),
  ('monthly', 31, '2026-01-01', '2026-01-31', '2026-01-31 2026-02-28', '31 seçili: ocak'),
  ('monthly', 31, '2026-01-01', '2026-02-27', '2026-01-31 2026-02-28', '31 seçili: şubatın 27''si'),
  ('monthly', 31, '2026-01-01', '2026-02-28', '2026-02-28 2026-03-31', '31 seçili: şubatın son günü'),
  ('monthly', 31, '2028-01-01', '2028-02-28', '2028-01-31 2028-02-29', '31 seçili: artık yılda 28 şubat'),
  ('monthly', 31, '2028-01-01', '2028-02-29', '2028-02-29 2028-03-31', '31 seçili: artık yılda 29 şubat'),
  ('monthly', 31, '2026-01-01', '2026-04-30', '2026-04-30 2026-05-31', '31 seçili: nisan'),
  ('monthly', 15, '2026-01-01', '2027-01-03', '2026-12-15 2027-01-15', 'Aylık: yıl geçişi'),
  ('monthly', 15, '2026-12-16', '2026-12-20', '- 2027-01-15', 'Aylık: başlangıçtan önceki gün gecikme sayılmaz'),
  ('as_needed', null, '2026-01-01', '2026-05-10', '- -', 'Gerektiğinde: günü yok')
) v(tekrar, gun, basla, bugun, beklenen, aciklama)
cross join lateral private.occurrences(tekrar, gun, gun, basla::date, bugun::date) o;

-- Dört yıllık tarama: dönemler boşluksuz, sıralı ve tek
select is_empty($$
  select k.tekrar, k.gun, d::date
  from (select 'weekly' tekrar, generate_series(1, 7) gun union all select 'monthly', generate_series(1, 31)) k
  cross join generate_series('2026-01-01'::timestamp, '2029-12-31', '1 day') d
  cross join lateral private.occurrences(k.tekrar, k.gun, k.gun, '2020-01-01', d::date) o
  cross join lateral private.occurrences(k.tekrar, k.gun, k.gun, '2020-01-01', o.next_on) sonraki
  where not (o.due <= d::date and d::date < o.next_on and sonraki.due = o.next_on
    and o.next_on - o.due between 7 and 31)
$$, 'Dört yılın her gününde dönem bugünü kapsar ve sonrakine bitişiktir');

-- Saat dilimi -------------------------------------------------------------------
select is(private.valid_timezone(z), beklenen, 'Saat dilimi: ' || coalesce(z, 'yok'))
from (values
  ('Europe/Berlin', 'Europe/Berlin'), ('America/New_York', 'America/New_York'), ('Asia/Calcutta', 'Asia/Calcutta'),
  ('UTC', 'UTC'), (null, 'Europe/Istanbul'), ('', 'Europe/Istanbul'), ('Mars/Olympus', 'Europe/Istanbul'),
  ('foo-5', 'Europe/Istanbul'), ('posix/Europe/Berlin', 'Europe/Istanbul'), ('Factory', 'Europe/Istanbul')
) v(z, beklenen);

select pg_temp.an('2026-12-23 09:00+03'); -- çarşamba
select is(pg_temp.hata(5, $$public.create_household('Eski', 'couple', gen_random_uuid())$$), 'ok', 'Eski uygulamanın üç değerli çağrısı çalışır');
select is((select timezone from public.households where name = 'Eski'), 'Europe/Istanbul', 'Eski uygulamadan kurulan ev İstanbul saatini alır');
select is(pg_temp.hata(4, $$public.create_household('Berlin', 'couple', gen_random_uuid(), 'Europe/Berlin')$$), 'ok', 'Saat dilimiyle ev kurulur');
select is(pg_temp.hata(3, $$public.create_household('Bozuk', 'couple', gen_random_uuid(), 'Yok/Boyle')$$), 'ok', 'Tanınmayan saat dilimi ev kurmayı engellemez');
select is((select string_agg(name || ' ' || timezone, ', ' order by name) from public.households),
  'Berlin Europe/Berlin, Bozuk Europe/Istanbul, Eski Europe/Istanbul', 'Saat dilimleri saklandı');

create function pg_temp.berlin(simdi text) returns text language sql as $f$
  select pg_temp.an(simdi);
  select concat_ws(' ', s ->> 'today', to_char((s ->> 'day_ends_at')::timestamptz at time zone 'UTC', 'MM-DD HH24:MI'))
  from pg_temp.cagir(4, 'public.get_tasks()') s
$f$;
select is(pg_temp.berlin(simdi), beklenen, 'Gün sınırı ' || aciklama)
from (values
  ('2026-01-10 22:59:59Z', '2026-01-10 01-10 23:00', 'kış saati, gece yarısından önce'),
  ('2026-01-10 23:00:00Z', '2026-01-11 01-11 23:00', 'kış saati, tam gece yarısı'),
  ('2026-03-28 23:00:00Z', '2026-03-29 03-29 22:00', 'yaz saatine geçilen gün 23 saat'),
  ('2026-03-29 21:59:59Z', '2026-03-29 03-29 22:00', 'yaz saatine geçilen günün sonu'),
  ('2026-03-29 22:00:00Z', '2026-03-30 03-30 22:00', 'yaz saatinin ilk tam günü'),
  ('2026-10-24 22:00:00Z', '2026-10-25 10-25 23:00', 'kış saatine geçilen gün 25 saat'),
  ('2026-10-25 22:30:00Z', '2026-10-25 10-25 23:00', 'kış saatine geçilen günün sonu'),
  ('2026-10-25 23:00:00Z', '2026-10-26 10-26 23:00', 'kış saatinin ilk tam günü')
) v(simdi, beklenen, aciklama);

select is(pg_temp.cagir(4, 'public.get_tasks()') ->> 'timezone', 'Europe/Berlin', 'Evin saat dilimi listeyle döner');
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.cagir(4, 'public.get_my_household()') -> 'household') k),
  array['id', 'invite', 'members', 'name', 'type'], 'Eski uygulamanın okuduğu ev yanıtı değişmedi');

-- Ekleme (H9) -------------------------------------------------------------------
select pg_temp.an('2026-12-23 09:00+03');
select is(pg_temp.hata(1, 'public.get_tasks()'), 'no_household', 'Evi olmayan görev listesi alamaz');
select is(pg_temp.hata(1, $$public.create_household('Ev', 'couple', gen_random_uuid(), 'Europe/Istanbul')$$), 'ok', 'Ev kurulur');
select is(pg_temp.cagir(1, 'public.get_tasks()') -> 'tasks', '[]', 'Yeni evde liste boş');
select is(pg_temp.ekle('Çöp', 'daily') #>> '{task,due_on}', '2026-12-23', 'Günlük görev bugün düşer');
select is(pg_temp.ekle('Çarşamba', 'weekly', 3) #>> '{task,status}', 'due', 'Bugünün gününe eklenen haftalık görev bugün düşer');
select is(pg_temp.ekle('Salı', 'weekly', 2) #>> '{task,next_on}', '2026-12-29', 'Geçmiş güne eklenen görev gecikmiş başlamaz (H9.5)');
select is(pg_temp.durum('Salı'), 'upcoming - 2026-12-29', 'İlk günü bekler');
select is(pg_temp.ekle('Kira günü', 'monthly', 31) #>> '{task,next_on}', '2026-12-31', 'Aylık görevin ilk günü');
select is(pg_temp.ekle('Cam', 'as_needed') #>> '{task,status}', 'as_needed', 'Gerektiğinde görevi eklenir');
select is(pg_temp.gorev('Cam') -> 'weekday', 'null', 'Kurala ait olmayan gün saklanmaz');
select is(pg_temp.ekle(E' \u00a0Boşluklu ', 'daily') #>> '{task,title}', 'Boşluklu', 'Başlığın kenar boşluğu atılır (H9.3)');
select is(pg_temp.cagir(1, format('public.create_task(%L, %L, %L, %L, gen_random_uuid(), %L, %L)', pg_temp.ev(), baslik, zorluk, tekrar, hafta, ay)) ->> 'error',
  'invalid_input', 'Eklenmez: ' || aciklama)
from (values
  (null, 'easy', 'daily', null, null, 'başlık yok'), ('  ', 'easy', 'daily', null, null, 'boşluk başlık'),
  (E'\u200e', 'easy', 'daily', null, null, 'görünmeyen başlık'), (repeat('a', 51), 'easy', 'daily', null, null, '51 karakter'),
  ('X', 'zor', 'daily', null, null, 'bilinmeyen zorluk'), ('X', null, 'daily', null, null, 'zorluk yok'),
  ('X', 'easy', 'yearly', null, null, 'bilinmeyen tekrar'), ('X', 'easy', null, null, null, 'tekrar yok'),
  ('X', 'easy', 'weekly', null, null, 'hafta günü yok'), ('X', 'easy', 'weekly', 8, null, '8. gün'), ('X', 'easy', 'weekly', 0, null, '0. gün'),
  ('X', 'easy', 'monthly', null, null, 'ayın günü yok'), ('X', 'easy', 'monthly', null, 32, 'ayın 32''si')
) v(baslik, zorluk, tekrar, hafta, ay, aciklama);
select is(pg_temp.hata(1, format('public.create_task(%L, %L, %L, %L, null)', pg_temp.ev(), 'X', 'easy', 'daily')), 'invalid_input', 'Eklenmez: istek kimliği yok');
select is(pg_temp.hata(1, format('public.create_task(%L, %L, %L, %L, gen_random_uuid())', pg_temp.ev(), repeat('ş', 50), 'hard', 'daily')), 'ok', '50 karakter eklenir');
create temp table tekrarli as
select format('public.create_task(%L, %L, %L, %L, %L)', pg_temp.ev(), 'Yineleme', 'easy', 'daily', 'dddddddd-0000-0000-0000-000000000001') cagri;
select is(pg_temp.cagir(1, cagri), pg_temp.cagir(1, cagri), 'Yinelenen ekleme aynı görevi döndürür (H9.8)') from tekrarli;
select is((select count(*) from private.tasks where title = 'Yineleme'), 1::bigint, 'İkinci görev oluşmaz');
select is(pg_temp.hata(1, format('public.delete_task(%L)', (select id from private.tasks where title = 'Yineleme'))), 'ok', 'Görev silinir');
select is(pg_temp.hata(1, cagri), 'task_deleted', 'Geç gelen yineleme silinen görevi geri getirmez') from tekrarli;
select is(pg_temp.ekle('Benim', 'daily', null, pg_temp.uye(1)) #> '{task,assignee}',
  jsonb_build_object('member_id', pg_temp.uye(1), 'display_name', 'Kisi1', 'is_me', true), 'Tek üye kendini sorumlu seçebilir (H9.7)');
select is(pg_temp.ekle('Yabancı', 'daily', null, pg_temp.uye(4)) ->> 'error', 'member_left', 'Başka evin üyesi sorumlu olamaz (E14)');

-- Tek üyeyle tamamlama (H11.4)
select is(pg_temp.yap('Çöp', 1, true) ->> 'error', 'member_left', 'Tek üyeli evde "Birlikte yaptık" olmaz (E14)');
select is(pg_temp.durum('Çöp'), 'due 2026-12-23 2026-12-24', 'Reddedilen tamamlama kayıt bırakmaz');

-- İki üye -----------------------------------------------------------------------
select is(pg_temp.hata(2, format('public.join_household(%L)', (select code from private.household_invites where household_id = pg_temp.ev()))), 'ok', 'İkinci üye katılır');
create temp table ilk as select pg_temp.yap('Çöp', 1, true, 'cccccccc-0000-0000-0000-000000000001') s;
select is(s #>> '{task,status}', 'done', 'Tamamlanan görev bugün "done" görünür (H11.2)') from ilk;
select is(s -> 'already_completed', 'false', 'İlk tamamlayan') from ilk;
select is(jsonb_path_query_array(s, '$.task.completed_today[0].people[*].display_name'), '["Kisi1", "Kisi2"]'::jsonb, 'Birlikte yapılanda iki ad var (H11.3)') from ilk;
select is((select array_agg(k order by k) from jsonb_object_keys(s #> '{task,completed_today,0,people,0}') k),
  array['display_name', 'is_me', 'member_id'], 'Kişi yanıtında hesap kimliği yok') from ilk;
select is(pg_temp.yap('Çöp', 1, true, 'cccccccc-0000-0000-0000-000000000001'), s, 'Yinelenen tamamlama aynı yanıtı verir (H11.7)') from ilk;
select is(pg_temp.yap('Çöp', 2, gun => '2026-12-23') -> 'already_completed', 'true', 'İkinci kişi hata değil, yapanı görür (H11.5)');
select is((select count(*) from private.task_completions), 1::bigint, 'Tek kayıt var');
select is(pg_temp.yap('Salı', gun => '2026-12-29') ->> 'error', 'period_changed', 'Günü gelmeyen iş tamamlanamaz');
select is(pg_temp.yap('Cam', 1) #>> '{task,status}', 'as_needed', 'Gerektiğinde görevi bölümünde kalır (H11.6)');
select is(jsonb_array_length(pg_temp.yap('Cam', 2) #> '{task,completed_today}'), 2, 'Günde ikinci kez yapılabilir');
select is(pg_temp.hata(1, format('public.complete_task(%L, null, null, gen_random_uuid())', (select id from g where ad = 'Cam'))), 'invalid_input', 'Kimin yaptığı boş olamaz');
select is(pg_temp.hata(1, format('public.complete_task(%L, null, false, null)', (select id from g where ad = 'Cam'))), 'invalid_input', 'İstek kimliği boş olamaz');

-- Günler geçer: gecikme, yeni dönem, geç tamamlama --------------------------------
select pg_temp.an('2026-12-24 00:00+03');
select is(pg_temp.durum('Çöp'), 'due 2026-12-24 2026-12-25', 'Günlük görev gece yarısı yeniden yapılacak olur');
select is(pg_temp.gorev('Çöp') -> 'completed_today', '[]', 'Dünkü tamamlama bugünün listesinde yok');
select is(pg_temp.yap('Benim', gun => '2026-12-23'), '{"ok": false, "error": "period_changed"}', 'Gece yarısını geçen istek ayırt edilir yanıt alır');
select is(pg_temp.durum('Benim'), 'due 2026-12-24 2026-12-25', 'Yeni günün işi kapanmaz');
select is(pg_temp.yap('Çöp', 2, gun => '2026-12-23') - 'task', '{"ok": true, "already_completed": true}', 'Dünü diğer kişi kapattıysa hata yok');
select is(pg_temp.durum('Çöp'), 'due 2026-12-24 2026-12-25', 'Dünün kaydı bugünü kapatmaz');
select is(pg_temp.yap('Çöp', 1, true, 'cccccccc-0000-0000-0000-000000000001', '2026-12-23') ->> 'ok', 'true', 'Gece yarısından sonra yinelenen, kaydedilmiş istek hata vermez');
select is(pg_temp.hata(1, format('public.complete_task(%L, null, false, gen_random_uuid())', (select id from g where ad = 'Çöp'))), 'period_changed', 'Tekrarlı görevde gün zorunlu');
select is(pg_temp.durum('Benim'), 'due 2026-12-24 2026-12-25', 'Yapılmayan günlük görev birikmez, gecikmez');
select is(pg_temp.durum('Çarşamba'), 'overdue 2026-12-23 2026-12-30', 'Haftalık görev ertesi gün gecikir');
select is(jsonb_path_query_first(pg_temp.cagir(2, 'public.get_tasks()'), '$.tasks[*].status') #>> '{}', 'overdue', 'Gecikenler başta (H11.1)');
select pg_temp.an('2026-12-29 12:00+03');
select is(pg_temp.durum('Çarşamba'), 'overdue 2026-12-23 2026-12-30', 'Dönemin son gününe kadar gecikmiş kalır');
select is(pg_temp.durum('Salı'), 'due 2026-12-29 2027-01-05', 'Salı görevi günü gelince düşer');
select pg_temp.an('2026-12-30 12:00+03');
select is(pg_temp.yap('Çarşamba', gun => '2026-12-23') ->> 'error', 'period_changed', 'Eski haftanın isteği yeni haftayı kapatmaz');
select is(pg_temp.durum('Çarşamba'), 'due 2026-12-30 2027-01-06', 'Yeni dönem eski gecikmenin yerini alır');
select is((select count(*) from jsonb_array_elements(pg_temp.cagir(1, 'public.get_tasks()') -> 'tasks') t where t ->> 'title' = 'Çarşamba'),
  1::bigint, 'Görev listede bir kez var');
select pg_temp.an('2027-01-02 12:00+03'); -- cumartesi
select is(pg_temp.durum('Kira günü'), 'overdue 2026-12-31 2027-01-31', 'Aylık görev yeni yılda gecikmiş kalır');
select is(pg_temp.yap('Çarşamba') #>> '{task,next_on}', '2027-01-06', 'Geç tamamlama sonraki günü kaydırmaz');
select is(pg_temp.durum('Çarşamba'), 'done - 2027-01-06', 'Geç tamamlanan bugün tamamlananlarda');
select pg_temp.an('2027-01-03 11:00+03');
select is(pg_temp.durum('Çarşamba'), 'upcoming - 2027-01-06', 'Ertesi gün sıradaki günü bekler');
select is(pg_temp.yap('Çarşamba', 2, gun => '2026-12-30') -> 'already_completed', 'true', 'Kapalı dönem ikinci kez kapanmaz');
select is(pg_temp.gorev('Çarşamba') #>> '{last_completion,people,0,display_name}', 'Kisi1', 'Kimin yaptığı son tamamlamada');

-- Geri alma (H12)
select is(pg_temp.geri_al('Çarşamba', 2), 'ok', 'Diğer üye ertesi gün, 24 saat dolmadan geri alır (H12.1, H12.2)');
select is(pg_temp.durum('Çarşamba'), 'overdue 2026-12-30 2027-01-06', 'Dönemi süren iş yeniden gecikmiş olur (H12.3)');
select is(pg_temp.yap('Çarşamba') #>> '{task,status}', 'done', 'Geri alınan iş yeniden tamamlanır');
create temp table son as select pg_temp.gorev('Çarşamba') #>> '{last_completion,id}' id;
select pg_temp.an('2027-01-04 10:59:59+03');
select is(pg_temp.gorev('Çarşamba') #> '{last_completion,can_undo}', 'true', '24 saat dolmadan geri alınabilir');
select pg_temp.an('2027-01-04 11:00+03');
select is(pg_temp.gorev('Çarşamba') #> '{last_completion,can_undo}', 'false', 'Tam 24 saatte süre biter');
select is(pg_temp.geri_al('Çarşamba'), 'too_late', 'E13: 24 saat geçti (H12.4)');
select is(pg_temp.durum('Çarşamba'), 'upcoming - 2027-01-06', 'E13 kaydı değiştirmez');
create temp table gunluk as select pg_temp.yap('Çöp', 1, false, 'cccccccc-0000-0000-0000-000000000002') #>> '{task,last_completion,id}' id;
select pg_temp.an('2027-01-05 08:00+03');
select is(pg_temp.hata(2, format('public.undo_completion(%L)', id)), 'ok', 'Dönemi geçen tamamlama geri alınır') from gunluk;
select is(pg_temp.durum('Çöp'), 'due 2027-01-05 2027-01-06', 'Yalnızca kayıt silinir, dün geri gelmez (H12.3)');
select is(pg_temp.yap('Çöp', 1, false, 'cccccccc-0000-0000-0000-000000000002') #>> '{task,status}', 'due', 'Geç gelen yineleme geri alınanı yeniden tamamlamaz');
select pg_temp.an('2027-01-09 08:00+03');
select is(pg_temp.hata(1, format('public.undo_completion(%L)', id)), 'ok', 'Zaten geri alınmış kayıt sonradan da hata vermez (H12.4)') from gunluk;

-- Düzenleme (H10.3)
select is(pg_temp.durum('Çarşamba'), 'overdue 2027-01-06 2027-01-13', 'Düzenlemeden önce gecikmiş');
select is(pg_temp.duzenle('Çarşamba', 'weekly', 3, 'Yeni ad', pg_temp.uye(2)), 'ok', 'Diğer üye başlık ve sorumluyu değiştirir (H10.2)');
select is(pg_temp.durum('Çarşamba'), 'overdue 2027-01-06 2027-01-13', 'Kural değişmeyince gecikme aynı kalır');
select is(pg_temp.duzenle('Çarşamba', 'weekly', 5), 'ok', 'Gün değişir');
select is(pg_temp.durum('Çarşamba'), 'upcoming - 2027-01-15', 'Kural değişince eski gecikme silinir');
select is(pg_temp.duzenle('Çarşamba', 'weekly', 6), 'ok', 'Bugünün günü seçilir');
select is(pg_temp.durum('Çarşamba'), 'due 2027-01-09 2027-01-16', 'Yeni kural bugünden başlar');
select is(pg_temp.yap('Çöp') #>> '{task,status}', 'done', 'Günlük görev yapılır');
select is(pg_temp.duzenle('Çöp', 'weekly', 6), 'ok', 'Bugün yapılan görev haftalığa çevrilir');
select is(pg_temp.durum('Çöp'), 'done - 2027-01-16', 'Bugün yapılmış iş yeniden istenmez');
select is(pg_temp.geri_al('Çöp'), 'ok', 'Düzenlemeden sonra geri alınır');
select is(pg_temp.durum('Çöp'), 'due 2027-01-09 2027-01-16', 'Geri alınca bugün yeniden istenir');
select is(pg_temp.yap('Cam') #>> '{task,status}', 'as_needed', 'Gerektiğinde görevi yapılır');
select is(pg_temp.duzenle('Cam', 'daily'), 'ok', 'Gerektiğinde görevi günlüğe çevrilir');
select is(pg_temp.durum('Cam'), 'done - 2027-01-10', 'Bugün yapıldığı için bugün istenmez');
select is(pg_temp.yap('Cam', 2, gun => '2027-01-09') -> 'already_completed', 'true', 'Kural değişince de bugün yapılmış iş ikinci kez kaydedilmez');
select is(pg_temp.duzenle('Benim', 'as_needed'), 'ok', 'Günlük görev gerektiğindeye çevrilir');
select is(pg_temp.yap('Benim', 2, gun => '2027-01-09') ->> 'error', 'period_changed', 'Eski kurala göre gelen istek kayıt açmaz');
select is(pg_temp.duzenle('Çöp', 'weekly', 9), 'invalid_input', 'Geçersiz gün kaydedilmez');
select is(pg_temp.duzenle('Çöp', 'daily', null, null, pg_temp.uye(4)), 'member_left', 'Başka evin üyesine verilemez (E14)');

-- Silme (H10.4, H10.6)
select is(pg_temp.hata(2, format('public.delete_task(%L)', id)), 'ok', 'Diğer üye siler') from g where ad = 'Çöp';
select is(pg_temp.gorev('Çöp'), null, 'Silinen görev listeden kalkar');
select cmp_ok((select count(*) from private.task_completions c join g on g.id = c.task_id where g.ad = 'Çöp'), '>', 0::bigint, 'Tamamlama kayıtları kalır');
select is(pg_temp.hata(1, format('public.delete_task(%L)', id)), 'ok', 'Zaten silinmiş görevi silmek hata vermez') from g where ad = 'Çöp';
select is(pg_temp.duzenle('Çöp', 'daily'), 'task_deleted', 'E12: silinmiş görev düzenlenemez');
select is(pg_temp.yap('Çöp', gun => '2027-01-09') ->> 'error', 'task_deleted', 'E12: silinmiş görev tamamlanamaz');
select is(pg_temp.hata(1, format('public.undo_completion(%L)', id)), 'task_deleted', 'E12: silinmiş görevin kaydı geri alınamaz') from gunluk;

select * from finish();
rollback;
