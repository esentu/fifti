-- Ayın biten iş sayısı (docs/specs/katki-ve-butce.md, H21.4, H23, H24.6, H24.7).
-- Ev A: 1 ve 2, oyunlaştırma açık. Ev B: 3 ve 5, Los Angeles saatiyle.
begin;
create extension if not exists pgtap with schema extensions;
select plan(67);

insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       'u' || n || '@example.com', jsonb_build_object('display_name', 'Kisi' || n)
from generate_series(1, 6) n;
insert into public.households (id, name, type, create_request_id, timezone, game_enabled) values
  ('00000000-0000-0000-0000-00000000000a', 'Ev A', 'couple', gen_random_uuid(), 'Europe/Istanbul', true),
  ('00000000-0000-0000-0000-00000000000b', 'Ev B', 'family', gen_random_uuid(), 'America/Los_Angeles', true);
insert into public.household_members (id, household_id, user_id, slot, joined_at) values
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 1, '2026-10-05 12:00+03'),
  ('11111111-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000002', 2, '2026-10-20 12:00+03'),
  ('11111111-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000003', 1, '2026-10-01 12:00+03'),
  ('11111111-0000-0000-0000-000000000005', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000005', 2, '2026-10-01 12:00+03');

-- Testin saati; pg_temp.an() ile değişir.
create or replace function private.clock() returns timestamptz language sql stable set search_path = ''
as $$ select current_setting('test.simdi')::timestamptz $$;
create function pg_temp.an(simdi text) returns void language sql as $f$
  select set_config('test.simdi', simdi, true)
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
create function pg_temp.ekle(kisi int, ad text, tekrar text default 'as_needed', ev text default 'a') returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format('public.create_task(%L, %L, %L, %L, %L)',
    '00000000-0000-0000-0000-00000000000' || ev, ad, 'easy', tekrar, pg_temp.istek(ad)))
$f$;
create function pg_temp.gorev(ad text) returns uuid language sql as $f$
  select id from private.tasks where create_request_id = pg_temp.istek(ad)
$f$;
-- Başarı 'tamam' yazar; 'ok' satırını pg_prove test sonucu sanardı.
-- İşi API ile yapar; "kayit" sonradan geri almak için verilen addır.
create function pg_temp.yap(kisi int, ad text, birlikte boolean default false, kayit text default gen_random_uuid()::text) returns text language sql as $f$
  select coalesce(s ->> 'error', 'tamam') from pg_temp.cagir(kisi, format('public.complete_task(%L, %L, %L, %L)', pg_temp.gorev(ad),
    (select private.pending_due(t, private.household_today(t.household_id)) from private.tasks t where t.id = pg_temp.gorev(ad)),
    birlikte, pg_temp.istek(kayit))) s
$f$;
create function pg_temp.gerial(kisi int, kayit text) returns text language sql as $f$
  select coalesce(s ->> 'error', 'tamam') from pg_temp.cagir(kisi, format('public.undo_completion(%L)',
    (select id from private.task_completions where request_id = pg_temp.istek(kayit)))) s
$f$;
create function pg_temp.ozet(kisi int, ay text default null) returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format('public.get_month_chores(%L)', ay))
$f$;
-- Kısa hâl: "ortak 3" ya da "yarış 3: Kisi1 2, Kisi2 1 [+birlikte] [+ayrılan]"
create function pg_temp.hal(kisi int, ay text default null) returns text language sql as $f$
  select case s ->> 'view'
    when 'shared' then 'ortak ' || (s ->> 'total')
    when 'race' then 'yarış ' || (s ->> 'total') || ': '
      || (select string_agg(concat_ws(' ', u ->> 'display_name', u ->> 'count'), ', ' order by n)
          from jsonb_array_elements(s -> 'members') with ordinality x(u, n))
      || case when (s ->> 'done_together')::boolean then ' +birlikte' else '' end
      || case when (s ->> 'includes_former')::boolean then ' +ayrılan' else '' end
    else s ->> 'error' end
  from pg_temp.ozet(kisi, ay) s
$f$;
create function pg_temp.ayar(acik boolean) returns void language sql as $f$
  update public.households set game_enabled = acik where id = '00000000-0000-0000-0000-00000000000a'
$f$;
-- İki sütun birden: yarış ve aynı ayın ortak görünümü
create function pg_temp.ikisi(ay text default null) returns text language plpgsql as $f$
declare s text := pg_temp.hal(1, ay);
begin
  perform pg_temp.ayar(false);
  s := s || ' | ' || pg_temp.hal(1, ay);
  perform pg_temp.ayar(true);
  return s;
end;
$f$;

-- Hiç görev yokken
select is(pg_temp.ikisi(), 'yarış 0: Kisi1 0, Kisi2 0 | ortak 0', 'Hiç görev yokken özet açılır (H21.3)');
select pg_temp.ekle(1, 'Çöp'), pg_temp.ekle(1, 'Cam'), pg_temp.ekle(1, 'Gizli görev'), pg_temp.ekle(1, 'Süpürge', 'daily');

-- H23.4 tablosu, satır satır; her biri kendi ayında
-- Bir kişinin yaptığı iş
select is(pg_temp.yap(1, 'Çöp'), 'tamam', 'Kişi 1 bir iş yapar');
select is(pg_temp.ikisi(), 'yarış 1: Kisi1 1, Kisi2 0 | ortak 1', 'Tek başına yapılan: toplam 1, yapana 1');
-- Birlikte
select is(pg_temp.yap(2, 'Cam', true), 'tamam', 'Birlikte yapılır');
select is(pg_temp.ikisi(), 'yarış 2: Kisi1 2, Kisi2 1 +birlikte | ortak 2', 'Birlikte: toplamda 1, ikisine de 1 (H23.4, H23.5)');
-- "Gerektiğinde", aynı gün üç kez
select is(string_agg(pg_temp.yap(2, 'Çöp'), ' '), 'tamam tamam tamam', 'Aynı gün üç kez yapılır') from generate_series(1, 3);
select is(pg_temp.ikisi(), 'yarış 5: Kisi2 4, Kisi1 2 +birlikte | ortak 5', 'Gerektiğinde: üçü de sayılır; büyük sayı üstte (H23.7)');
-- Yineleme ikinci kez saymaz
select is(pg_temp.yap(1, 'Çöp', false, 'tek') || pg_temp.yap(1, 'Çöp', false, 'tek'), 'tamamtamam', 'Aynı istek iki kez');
select is(pg_temp.hal(1), 'yarış 6: Kisi2 4, Kisi1 3 +birlikte', 'Yinelenen istek bir kez sayılır');
-- Geri alma
select is(pg_temp.gerial(2, 'tek'), 'tamam', 'Eş geri alır');
select is(pg_temp.ikisi(), 'yarış 5: Kisi2 4, Kisi1 2 +birlikte | ortak 5', 'Geri alınan sayılmaz');
-- Silinen görev
select is(pg_temp.yap(1, 'Gizli görev'), 'tamam', 'Silinecek görev yapılır');
select is(pg_temp.cagir(2, format('public.delete_task(%L)', pg_temp.gorev('Gizli görev'))) ->> 'ok', 'true', 'Görev silinir');
select is(pg_temp.ikisi(), 'yarış 6: Kisi2 4, Kisi1 3 +birlikte | ortak 6', 'Silinen görevin kaydı sayılmayı sürdürür');
select ok(pg_temp.ozet(1)::text !~ 'Gizli|Çöp|Cam|Süpürge', 'Yanıtta görev adı yok');

-- Yanıtın alanları
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.ozet(1)) k),
  array['current_month', 'day_ends_at', 'done_together', 'household_id', 'includes_former', 'includes_thanks', 'members', 'month', 'ok', 'today', 'total', 'view'],
  'Yarış yanıtında fazladan alan yok');
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.ozet(1) #> '{members,0}') k),
  array['count', 'display_name', 'is_me', 'member_id', 'place', 'points'], 'Üyede fazladan alan yok');
select is(jsonb_path_query_array(pg_temp.ozet(k), '$.members[*].is_me'), ben::jsonb, format('Kişi %s kendini tanır, sıra aynı', k))
from (values (1, '[false, true]'), (2, '[true, false]')) v(k, ben);
select pg_temp.ayar(false);
select is(pg_temp.ozet(k), '{"ok": true, "household_id": "00000000-0000-0000-0000-00000000000a", "today": "2026-11-10",
  "day_ends_at": "2026-11-10T21:00:00+00:00", "current_month": "2026-11-01", "month": "2026-11-01", "view": "shared", "total": 6}'::jsonb,
  format('Kapalıyken kişi %s yalnızca toplamı alır (H23.2)', k)) from (values (1), (2)) v(k);
select pg_temp.ayar(true);
select is(pg_temp.hal(1), 'yarış 6: Kisi2 4, Kisi1 3 +birlikte', 'Yeniden açılınca sayılar eksiksiz (H25.4)');

-- Spec örneği ve eşitlik (H23.4, H23.7): aralık
select pg_temp.an('2026-12-05 12:00+03');
select pg_temp.yap(1, 'Çöp') from generate_series(1, 10);
select pg_temp.yap(2, 'Çöp') from generate_series(1, 7);
select pg_temp.yap(1 + n % 2, 'Cam', true) from generate_series(1, 5) n;
select is(pg_temp.ikisi(), 'yarış 22: Kisi1 15, Kisi2 12 +birlikte | ortak 22', 'Spec örneği: toplam 22, 15 ve 12');
select pg_temp.yap(2, 'Çöp') from generate_series(1, 3);
select is(pg_temp.hal(k), 'yarış 25: Kisi1 15, Kisi2 15 +birlikte', format('Eşitlikte önce katılan üstte, kişi %s de aynı sırayı görür', k)) from (values (1), (2)) v(k);

-- Ay sınırları: ayın son ve ilk günü, yıl değişimi, UTC'de başka aya düşen an
select is(pg_temp.hal(1, '2026-11-30'), 'yarış 6: Kisi2 4, Kisi1 3 +birlikte', 'Ayın herhangi bir günü o ayı verir');
select is(pg_temp.ozet(1, '2026-11-30') ->> 'month', '2026-11-01', 'Yanıttaki ay ilk gündür');
select pg_temp.an('2026-12-31 23:59:59+03');
select pg_temp.yap(1, 'Çöp');
select is(pg_temp.hal(1), 'yarış 26: Kisi1 16, Kisi2 15 +birlikte', 'Ayın son anı o aydadır');
select is(pg_temp.ozet(1) ->> 'day_ends_at', '2026-12-31T21:00:00+00:00', 'Gün, evin gece yarısında biter');
select pg_temp.an('2027-01-01 00:00+03');
select is(pg_temp.ozet(1) ->> 'current_month' || pg_temp.hal(1), '2027-01-01yarış 0: Kisi1 0, Kisi2 0', 'Gece yarısı yeni yılın ayı başlar; UTC''de hâlâ aralık (H21.4)');
select is(pg_temp.yap(2, 'Çöp', false, 'yilbasi'), 'tamam', 'Yılın ilk anında iş yapılır');
select is(pg_temp.hal(1) || ' / ' || pg_temp.hal(1, '2026-12-01'), 'yarış 1: Kisi2 1, Kisi1 0 / yarış 26: Kisi1 16, Kisi2 15 +birlikte', 'UTC''ye göre aralık olan an ocakta sayılır');

-- Batıdaki ev: UTC'de yeni ay başlamışken evde hâlâ eski ay
select pg_temp.ekle(3, 'B işi', 'as_needed', 'b');
select pg_temp.an('2027-02-01 05:00+00');
select pg_temp.yap(3, 'B işi');
select is(pg_temp.ozet(3) ->> 'current_month' || pg_temp.hal(3), '2027-01-01yarış 1: Kisi3 1, Kisi5 0', 'Los Angeles''ta 31 ocak: iş ocakta');
select pg_temp.an('2027-02-01 08:00+00');
select pg_temp.yap(5, 'B işi');
select is(pg_temp.ozet(3) ->> 'current_month' || pg_temp.hal(3), '2027-02-01yarış 1: Kisi5 1, Kisi3 0', 'Gece yarısından sonra şubatta');
select is(pg_temp.hal(3, '2027-01-15'), 'yarış 1: Kisi3 1, Kisi5 0', 'Ocağın sayısı değişmez');

-- Geç yapılan iş yapıldığı ayda sayılır
select pg_temp.an('2027-02-28 12:00+03');
select is(pg_temp.cagir(1, format('public.create_task(%L, %L, %L, %L, %L, p_month_day => 28)',
  '00000000-0000-0000-0000-00000000000a', 'Fatura', 'easy', 'monthly', pg_temp.istek('Fatura'))) #>> '{task,due_on}', '2027-02-28', 'Günü şubatın son günü');
select pg_temp.an('2027-03-01 00:10+03');
select is(pg_temp.cagir(1, 'public.get_tasks()') #>> '{tasks,0,status}', 'overdue', 'Martta gecikmiştir');
select is(pg_temp.yap(2, 'Fatura', false, 'gec'), 'tamam', 'Geç yapılır');
select is(pg_temp.ikisi() || ' / ' || pg_temp.ikisi('2027-02-01'), 'yarış 1: Kisi2 1, Kisi1 0 | ortak 1 / yarış 0: Kisi1 0, Kisi2 0 | ortak 0', 'Geç iş yapıldığı ayda sayılır');
-- Ay değiştikten sonra geri alma eski ayı azaltır
select pg_temp.an('2027-03-31 20:00+03');
select pg_temp.yap(1, 'Cam', true, 'ay sonu');
select is(pg_temp.ikisi(), 'yarış 2: Kisi2 2, Kisi1 1 +birlikte | ortak 2', 'Ayın son günü birlikte iş');
select pg_temp.an('2027-04-01 09:00+03');
select is(pg_temp.gerial(1, 'ay sonu'), 'tamam', 'Ertesi ay geri alınır');
select is(pg_temp.ikisi('2027-03-01'), 'yarış 1: Kisi2 1, Kisi1 0 | ortak 1', 'Eski ayın sayısı azalır, birlikte cümlesi de kalkar');

-- Katılma ayı (H23.1): 2 ekim 20'de katıldı
select is(pg_temp.hal(1, '2026-10-01') || ' / ' || pg_temp.hal(1, '2026-09-30'), 'yarış 0: Kisi1 0, Kisi2 0 / ortak 0', 'Son katılanın ayında yarış, önceki ayda ortak');
select ok(not pg_temp.ozet(k, '2026-09-01') ?| array['members', 'done_together', 'includes_former', 'includes_thanks'], format('Katılma öncesi ayda kişi %s kişi sayısı almaz', k)) from (values (1), (2)) v(k);
-- Katılma ayı da evin saat dilimiyledir
update public.household_members set joined_at = '2026-10-31 21:30+00' where user_id = '00000000-0000-0000-0000-000000000002';
select is(pg_temp.hal(1, '2026-10-01') || ' / ' || pg_temp.hal(1, '2026-11-01'), 'ortak 0 / yarış 6: Kisi2 4, Kisi1 3 +birlikte', 'UTC''de ekim, evde kasım olan katılma kasımdır');
update public.household_members set joined_at = '2026-10-20 12:00+03' where user_id = '00000000-0000-0000-0000-000000000002';

-- Ayrılma, aynı ay içinde yeni üye (H23.5, H23.6, H24.6)
select pg_temp.an('2027-05-10 12:00+03');
select pg_temp.yap(1, 'Cam', true);
select pg_temp.yap(1, 'Çöp');
select is(pg_temp.hal(1), 'yarış 2: Kisi1 2, Kisi2 1 +birlikte', 'Ayrılmadan önce');
select is(pg_temp.cagir(2, $$public.leave_household('11111111-0000-0000-0000-000000000002')$$) ->> 'ok', 'true', 'Kişi 2 ayrılır');
select is(pg_temp.ikisi(), 'ortak 2 | ortak 2', 'Tek üyeli evde ayar açıkken de ortak, toplam aynı (H24.6)');
select is(pg_temp.hal(1, '2026-12-01'), 'ortak 26', 'Geçmiş ay da ortak ve aynı toplam');
select ok(not pg_temp.ozet(1) ?| array['members', 'done_together', 'includes_former', 'includes_thanks'], 'Tek üyeli evde kişi sayısı yanıtta yok');
select is(pg_temp.hal(2), 'no_household', 'Ayrılan, eski evin sayısını okuyamaz');
insert into public.household_members (id, household_id, user_id, slot, joined_at) values
  ('11111111-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000004', 2, '2027-05-15 12:00+03');
select is(pg_temp.ikisi(), 'yarış 2: Kisi1 2, Kisi4 0 | ortak 2', 'Ayrılanla birlikte yapılan: toplamda 1, yalnızca şu anki üyeye 1, iki cümle de çıkmaz');
-- Ayrılanın tek başına yaptığı iş
insert into private.task_completions (task_id, request_id, completed_at, completed_on, difficulty, together, done_by)
values (pg_temp.gorev('Çöp'), pg_temp.istek('ayrilanin'), '2027-05-09 12:00+03', '2027-05-09', 'easy', false, '00000000-0000-0000-0000-000000000002');
select is(pg_temp.ikisi(), 'yarış 3: Kisi1 2, Kisi4 0 +ayrılan | ortak 3', 'Ayrılanın tek başına yaptığı toplamda sayılır, kimseye yazılmaz');
select ok(pg_temp.ozet(1)::text !~ 'Kisi2|000000000002', 'Yanıtın hiçbir yerinde ayrılan yok');
select is(pg_temp.ozet(4) -> 'total', pg_temp.ozet(1) -> 'total', 'Sonradan katılan aynı toplamı görür (H24.7)');
select is(pg_temp.hal(4, '2026-12-01'), 'ortak 26', 'Sonradan katılan, evde olmadığı ayın toplamını da görür, kişi sayısını görmez');
select pg_temp.yap(4, 'Cam', true);
select is(pg_temp.hal(1), 'yarış 4: Kisi1 3, Kisi4 1 +birlikte +ayrılan', 'Şu anki ikisinin ortak işi cümleyi çıkarır');
-- Hesap silme: 2'nin bağı kalkar, sayılar aynı
delete from auth.users where id = '00000000-0000-0000-0000-000000000002';
select is(pg_temp.ikisi(), 'yarış 4: Kisi1 3, Kisi4 1 +birlikte +ayrılan | ortak 4', 'Hesabı silinen kişide de aynı');
select is(pg_temp.hal(1, '2026-12-01'), 'ortak 26', 'Geçmiş ayın toplamı hesap silinince değişmez');
-- Üye hesabını siler: birlikte yaptıkları kalanın olur
delete from auth.users where id = '00000000-0000-0000-0000-000000000004';
insert into public.household_members (household_id, user_id, slot, joined_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000006', 2, '2027-05-20 12:00+03');
select is(pg_temp.hal(1), 'yarış 4: Kisi1 3, Kisi6 0 +ayrılan', 'Silinen hesapla birlikte yapılan, yalnızca şu anki üyeye sayılır');

-- Dönüş: kayıtlar yeniden kişinin olur, yarış son katılma ayından başlar (H23.6)
select pg_temp.yap(6, 'Çöp');
delete from public.household_members where user_id = '00000000-0000-0000-0000-000000000006';
select pg_temp.an('2027-06-10 12:00+03');
insert into public.household_members (household_id, user_id, slot, joined_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000006', 2, '2027-05-31 12:00+03');
select is(pg_temp.hal(1, '2027-05-01'), 'yarış 5: Kisi1 3, Kisi6 1 +ayrılan', 'Aynı ay dönenin önceki kaydı yeniden onun');
update public.household_members set joined_at = '2027-06-01 00:00+03' where user_id = '00000000-0000-0000-0000-000000000006';
select is(pg_temp.hal(6, '2027-05-01') || ' / ' || pg_temp.hal(6), 'ortak 5 / yarış 0: Kisi1 0, Kisi6 0', 'Son katılma geçerlidir: önceki ayda yalnızca toplam');

-- İkisi de 0, toplam değil (H23.7). Kuran ayrılınca 2. koltuktaki önce katılandır.
insert into private.task_completions (task_id, request_id, completed_at, completed_on, difficulty, together)
values (pg_temp.gorev('Çöp'), pg_temp.istek('bagsiz'), '2027-06-05 12:00+03', '2027-06-05', 'easy', true);
select is(pg_temp.hal(1), 'yarış 1: Kisi1 0, Kisi6 0 +ayrılan', 'Hiçbir şu anki üyenin yapmadığı iş, birlikte olsa da ayrılanındır');
delete from public.household_members where user_id = '00000000-0000-0000-0000-000000000001';
insert into public.household_members (household_id, user_id, slot, joined_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 1, '2027-06-08 12:00+03');
select is(pg_temp.hal(1), 'yarış 1: Kisi6 0, Kisi1 0 +ayrılan', 'Eşitlikte koltuk değil katılma sırası geçerli');

-- Uç aylar hata vermez
select is(pg_temp.hal(1, ay), beklenen, 'Ay: ' || ay) from (values ('1900-01-01', 'ortak 0'), ('2100-01-01', 'yarış 0: Kisi6 0, Kisi1 0')) v(ay, beklenen);

select * from finish();
rollback;
