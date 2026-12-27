-- Gider ve bütçe kuralları (docs/specs/giderler.md, H15-H18).
-- Ev A: 1 ve 2. Ev B: 3.
begin;
create extension if not exists pgtap with schema extensions;
select plan(153);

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

-- Testin saati; pg_temp.an() ile değişir.
create or replace function private.clock() returns timestamptz language sql stable set search_path = ''
as $$ select current_setting('test.simdi')::timestamptz $$;
create function pg_temp.an(simdi text) returns void language sql as $f$
  select set_config('test.simdi', simdi, true)
$f$;
select pg_temp.an('2026-12-26 12:00+03');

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
create function pg_temp.sonuc(s jsonb) returns text language sql as $f$
  select coalesce(s ->> 'error', case when (s ->> 'ok')::boolean then 'ok' end)
$f$;
-- Kısa ad 'g1' gibi bir metindir; istek kimliği ondan üretilir.
create function pg_temp.istek(ad text) returns uuid language sql as $f$ select md5(ad)::uuid $f$;
create function pg_temp.ekle(kisi int, ad text, tutar bigint, gun text default '2026-12-26',
  odeyen text default '11111111-0000-0000-0000-000000000001', nota text default null,
  kategori text default 'groceries', ev text default 'a') returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format(
    'public.create_expense(%L, %L, %L, %L, %L, %L, %L)',
    '00000000-0000-0000-0000-00000000000' || ev, tutar, kategori, gun, odeyen, pg_temp.istek(ad), nota))
$f$;
create function pg_temp.kimlik(ad text) returns uuid language sql as $f$
  select id from private.expenses where create_request_id = pg_temp.istek(ad)
  union all
  select id from private.deleted_expenses where create_request_id = pg_temp.istek(ad)
$f$;
create function pg_temp.duzenle(kisi int, ad text, alanlar text, istek text default null) returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format('public.update_expense(%L, %L, %L)', pg_temp.kimlik(ad), alanlar,
    coalesce(pg_temp.istek(istek), gen_random_uuid())))
$f$;
create function pg_temp.sil(kisi int, ad text) returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format('public.delete_expense(%L)', pg_temp.kimlik(ad)))
$f$;
create function pg_temp.butce(kisi int, tutar bigint, istek text default null, ev text default 'a') returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format('public.set_budget(%L, %L, %L)', '00000000-0000-0000-0000-00000000000' || ev,
    tutar, coalesce(pg_temp.istek(istek), gen_random_uuid())))
$f$;
create function pg_temp.kaldir(kisi int, istek text default null, ev text default 'a') returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format('public.remove_budget(%L, %L)', '00000000-0000-0000-0000-00000000000' || ev,
    coalesce(pg_temp.istek(istek), gen_random_uuid())))
$f$;
create function pg_temp.liste(kisi int, ay text default null) returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format('public.get_expenses(%L)', ay))
$f$;
-- Kaydın hâli: "tutar kategori gün ödeyen not"
create function pg_temp.hal(ad text) returns text language sql as $f$
  select concat_ws(' ', amount, category, spent_on,
    case when paid_from_shared then 'ortak' else coalesce(right(payer_user_id::text, 1), 'bağsız') end, coalesce(note, '-'))
  from private.expenses where create_request_id = pg_temp.istek(ad)
$f$;
-- Son bakıştan beri giden haberler; sonra defteri siler.
create function pg_temp.haberler() returns text language plpgsql as $f$
declare s text;
begin
  select string_agg(event || ' ' || right(topic, 1), ', ' order by event, topic) into s from realtime.messages;
  delete from realtime.messages;
  return coalesce(s, 'yok');
end;
$f$;
delete from realtime.messages;

-- Ekleme (H15)
create temp table ilk as select pg_temp.ekle(1, 'g1', 12550, nota => E'  Pazar\u00a0', odeyen => '11111111-0000-0000-0000-000000000002') s;
select is(s #- '{expense,id}', '{"ok": true, "repeated": false, "expense": {"amount": 12550, "category": "groceries",
  "spent_on": "2026-12-26", "note": "Pazar", "payer": {"kind": "member",
  "member_id": "11111111-0000-0000-0000-000000000002", "display_name": "Kisi2", "is_me": false}}}'::jsonb,
  'Ekleme gideri döndürür; notun kenar boşluğu atılır') from ilk;
select is(pg_temp.sonuc(pg_temp.ekle(1, 'sinir' || tutar, tutar)), beklenen, 'Tutar ' || coalesce(tutar::text, 'boş') || ' (H15.3)')
from (values (1::bigint, 'ok'), (100000000, 'ok'), (0, 'invalid_input'), (-5, 'invalid_input'),
  (100000001, 'invalid_input'), (9223372036854775807, 'invalid_input'), (null, 'invalid_input')) v(tutar, beklenen);
select is(pg_temp.sonuc(pg_temp.ekle(1, 'k' || k, 100, kategori => k)), 'ok', 'Kategori: ' || k) from unnest(array[
  'groceries', 'housing', 'bills', 'dining', 'home_supplies', 'transport', 'children', 'entertainment', 'other']) k;
select is(pg_temp.sonuc(pg_temp.ekle(1, 'k?', 100, kategori => 'health')), 'invalid_input', 'Listede olmayan kategori reddedilir');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'k0', 100, kategori => null)), 'invalid_input', 'Kategori zorunludur');
select is(pg_temp.ekle(1, 'n1', 100, nota => repeat('ğ', 50)) #>> '{expense,note}', repeat('ğ', 50), '50 karakterlik not (H15.6)');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'n2', 100, nota => repeat('a', 51))), 'invalid_input', '51 karakterlik not reddedilir');
select is(pg_temp.ekle(1, 'n3', 100, nota => E' \u200e\u3000 ') #> '{expense,note}', 'null', 'Görünmeyen karakterlerden oluşan not boştur');
select is(pg_temp.ekle(1, 'o1', 100, odeyen => 'shared') #> '{expense,payer}',
  '{"kind": "shared", "member_id": null, "display_name": null, "is_me": false}'::jsonb, 'Ortak hesap (H15.8)');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'o2', 100, odeyen => o)), beklenen, 'Ödeyen: ' || coalesce(o, 'boş'))
from (values (null, 'invalid_input'), ('', 'invalid_input'), ('SHARED', 'invalid_input'),
  ('11111111-0000-0000-0000-000000000003', 'member_left'), ('11111111-0000-0000-0000-00000000ffff', 'member_left')) v(o, beklenen);
select is(pg_temp.sonuc(pg_temp.cagir(1, $$public.create_expense('00000000-0000-0000-0000-00000000000a', 1, 'other', '2026-12-26', 'shared', null)$$)),
  'invalid_input', 'İstek kimliği zorunludur');

-- Tarih sınırları ve ay (H15.7)
select is(pg_temp.sonuc(pg_temp.ekle(1, 't' || gun, 100, gun)), beklenen, 'Tarih ' || coalesce(gun, 'boş'))
from (values ('2026-12-27', 'date_out_of_range'), ('2025-12-01', 'ok'), ('2025-11-30', 'date_out_of_range'), (null, 'invalid_input')) v(gun, beklenen);
select is(private.earliest_expense_date(b::date), e::date, 'En eski tarih: ' || b) from (values
  ('2028-02-29', '2027-02-01'), ('2029-02-28', '2028-02-01'), ('2027-01-01', '2026-01-01'), ('2026-12-31', '2025-12-01')) v(b, e);

-- Yineleme (H15.10)
select is(pg_temp.ekle(2, 'g1', 999, nota => 'başka'), jsonb_set(s, '{repeated}', 'true')
  || jsonb_build_object('expense', jsonb_set(s -> 'expense', '{payer,is_me}', 'true')),
  'Yineleme yazmaz, kayıtlı gideri döndürür') from ilk;
select is(pg_temp.hal('g1'), '12550 groceries 2026-12-26 2 Pazar', 'Kayıt ilk hâlinde');
select is((select count(*) from private.expenses where amount = 12550), 1::bigint, 'Tek gider var');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'g1b', 12550, nota => 'Pazar')), 'ok', 'Aynı bilgilerle yeni istek ikinci giderdir');
select is((select count(*) from private.expenses where amount = 12550), 2::bigint, 'İki gider var');
select pg_temp.an('2028-03-01 12:00+03');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'g1', 12550)), 'ok', 'Tarihi artık sınır dışı olan isteğin yinelemesi hatasız');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'g1', 0, 'infinity', null)), 'ok', 'Yinelemede alanlar denetlenmez');
select pg_temp.an('2026-12-26 12:00+03');

-- Liste ve toplam (H16)
delete from private.expenses;
select is(pg_temp.liste(1), '{"ok": true, "household_id": "00000000-0000-0000-0000-00000000000a", "timezone": "Europe/Istanbul",
  "today": "2026-12-26", "day_ends_at": "2026-12-26T21:00:00+00:00", "earliest_date": "2025-12-01", "first_month": "2025-12-01",
  "current_month": "2026-12-01", "month": "2026-12-01", "has_expenses": false, "total": 0, "budget": null, "remaining": null,
  "expenses": []}'::jsonb, 'Hiç gider yokken yanıt');
create function pg_temp.sira(s jsonb) returns text language sql as $f$
  select (s ->> 'total') || ': ' || coalesce((select string_agg(e ->> 'amount', ',' order by n) from jsonb_array_elements(s -> 'expenses') with ordinality x(e, n)), '')
$f$;
select pg_temp.ekle(1, 'a1', 10, '2026-12-05');
select pg_temp.an('2026-12-26 12:01+03');
select pg_temp.ekle(2, 'a2', 20, '2026-12-20');
select pg_temp.an('2026-12-26 12:02+03');
select pg_temp.ekle(1, 'a3', 30, '2026-12-05');
select pg_temp.ekle(1, 'a4', 40, '2026-12-01');
select pg_temp.ekle(1, 'a5', 50, '2026-11-30');
select is(pg_temp.sira(pg_temp.liste(1)), '100: 20,30,10,40', 'Yeniden eskiye, aynı günde son eklenen üstte (H16.2)');
select is(pg_temp.sira(pg_temp.liste(2)), pg_temp.sira(pg_temp.liste(1)), 'İki üye aynı listeyi görür (H16.5)');
select is(pg_temp.sira(pg_temp.liste(1, '2026-11-17')), '50: 50', 'Önceki ay, aydaki herhangi bir günle istenir');
select is(pg_temp.liste(1, '2026-10-01') - array['ok', 'household_id', 'timezone', 'today', 'day_ends_at', 'earliest_date', 'first_month', 'current_month'],
  '{"month": "2026-10-01", "has_expenses": true, "total": 0, "budget": null, "remaining": null, "expenses": []}'::jsonb,
  'Boş ay, hiç gider olmamasından ayırt edilir (H16.7)');
select ok(pg_temp.liste(1)::text !~ '00000000-0000-0000-0000-00000000000[12]', 'Yanıtta hesap kimliği yok');

-- Ay değişimi evin saat dilimiyle (H16.8)
select pg_temp.an('2026-12-31 20:59:59+00');
select is(pg_temp.liste(1) ->> 'month', '2026-12-01', 'İstanbul gece yarısından bir saniye önce hâlâ aralık');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'y0', 5, '2027-01-01')), 'date_out_of_range', 'Yarına gider yazılamaz');
select pg_temp.an('2026-12-31 21:00:00+00');
select is(pg_temp.liste(1) - 'expenses', '{"ok": true, "household_id": "00000000-0000-0000-0000-00000000000a", "timezone": "Europe/Istanbul",
  "today": "2027-01-01", "day_ends_at": "2027-01-01T21:00:00+00:00", "earliest_date": "2026-01-01", "first_month": "2026-01-01",
  "current_month": "2027-01-01", "month": "2027-01-01", "has_expenses": true, "total": 0, "budget": null, "remaining": null}'::jsonb,
  'Gece yarısı yeni ay başlar');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'y1', 5, '2027-01-01')), 'ok', 'Yeni günün gideri yazılır');
update public.households set timezone = 'America/New_York' where id = '00000000-0000-0000-0000-00000000000b';
select is(pg_temp.liste(3) ->> 'month', '2026-12-01', 'Aynı anda başka saat dilimindeki ev aralıkta');
select is(pg_temp.sonuc(pg_temp.ekle(3, 'y2', 5, '2027-01-01', '11111111-0000-0000-0000-000000000003', ev => 'b')), 'date_out_of_range', 'Orada 1 Ocak ileri tarihtir');

-- 12 aydan eski gider ve artık yıl (H16.4)
select pg_temp.an('2028-02-29 12:00+03');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'ar1', 7, '2028-02-29')), 'ok', '29 Şubat''a gider yazılır');
select is(pg_temp.sira(pg_temp.liste(1, '2028-02-01')), '7: 7', '29 Şubat şubat ayındadır');
select pg_temp.an('2028-03-01 12:00+03');
select is(pg_temp.liste(1) ->> 'total', '0', '1 Mart''ta mart boş');
select is(pg_temp.liste(1) ->> 'first_month', '2026-11-01', 'En eski gider sınırdan eskiyse o aya kadar gidilir');
select is(pg_temp.liste(1) ->> 'earliest_date', '2027-03-01', 'Seçilebilen en eski tarih değişmez');
select is(pg_temp.sira(pg_temp.liste(2, '2026-11-01')), '50: 50', 'En eski ay okunur');

-- Düzenleme (H17): eski gider, sınır dışında
select is(pg_temp.sonuc(pg_temp.duzenle(1, 'a5', '{"category": "bills"}')), 'ok', 'Tarihe dokunulmadıysa sınır denetlenmez (H17.3)');
select is(pg_temp.hal('a5'), '50 bills 2026-11-30 1 -', 'Yalnızca kategori değişti');
select is(pg_temp.sonuc(pg_temp.duzenle(1, 'a5', '{"spent_on": "2026-11-29"}')), 'date_out_of_range', 'Dokunulan tarih denetlenir');
select is(pg_temp.sonuc(pg_temp.duzenle(1, 'a5', '{"amount": 9, "spent_on": "2028-03-02"}')), 'date_out_of_range', 'İleri tarih reddedilir');
select is(pg_temp.hal('a5'), '50 bills 2026-11-30 1 -', 'Reddedilen istek hiçbir alanı yazmaz');
select pg_temp.an('2026-12-26 12:00+03');

select pg_temp.ekle(1, 'd1', 10000, '2026-12-10', nota => 'eski');
select is(pg_temp.sonuc(pg_temp.duzenle(2, 'd1', '{"amount": 15000}')), 'ok', 'Eş tutarı değiştirir');
select is(pg_temp.sonuc(pg_temp.duzenle(1, 'd1', '{"note": "yeni"}')), 'ok', 'Kişi yalnızca nota dokunur');
select is(pg_temp.hal('d1'), '15000 groceries 2026-12-10 1 yeni', 'Eşin tutarı kalır (H17.3)');
select pg_temp.duzenle(2, 'd1', '{"spent_on": "2026-12-03"}');
select is(pg_temp.duzenle(1, 'd1', '{"amount": 20000}') #>> '{expense,spent_on}', '2026-12-03', 'Eşin tarihi kalır, yanıtta da görünür');
select is(pg_temp.hal('d1'), '20000 groceries 2026-12-03 1 yeni', 'Yeni tutar ve eşin tarihi');
select is(pg_temp.duzenle(1, 'd1', '{"note": null}') #> '{expense,note}', 'null', 'note null: not silinir');
select pg_temp.duzenle(1, 'd1', '{"note": "yine"}');
select is(pg_temp.duzenle(1, 'd1', '{"note": "  "}') #> '{expense,note}', 'null', 'Yalnızca boşluk da notu siler');
select is(pg_temp.duzenle(1, 'd1', '{"payer": "shared"}') #>> '{expense,payer,kind}', 'shared', 'Ödeyen ortak hesap olur');
select is(pg_temp.duzenle(1, 'd1', '{"payer": "11111111-0000-0000-0000-000000000002"}') #>> '{expense,payer,display_name}', 'Kisi2', 'Ortak hesaptan üyeye döner');
select is(pg_temp.hal('d1'), '20000 groceries 2026-12-03 2 -', 'Öbür alanlar aynı');
select is(pg_temp.sonuc(pg_temp.duzenle(1, 'd1', alanlar)), beklenen, 'Düzenleme: ' || alanlar) from (values
  ('{"amount": 0}', 'invalid_input'), ('{"amount": 100000001}', 'invalid_input'), ('{"amount": 12.5}', 'invalid_input'),
  ('{"amount": 1e30}', 'invalid_input'), ('{"amount": "abc"}', 'invalid_input'), ('{"amount": null}', 'invalid_input'),
  ('{"category": "x"}', 'invalid_input'), ('{"category": null}', 'invalid_input'),
  ('{"spent_on": "2026-02-30"}', 'invalid_input'), ('{"spent_on": null}', 'invalid_input'),
  ('{"payer": null}', 'invalid_input'), ('{"payer": "x"}', 'invalid_input'),
  ('{"payer": "11111111-0000-0000-0000-000000000003"}', 'member_left'),
  ('{"payer_user_id": "00000000-0000-0000-0000-000000000003"}', 'invalid_input'), ('{"household_id": "x"}', 'invalid_input'),
  ('[]', 'invalid_input'), ('[{"amount": 5}]', 'invalid_input'), ('5', 'invalid_input'), ('null', 'invalid_input')) v(alanlar, beklenen);
select is(pg_temp.sonuc(pg_temp.duzenle(1, 'd1', repeat(' ', 1) || jsonb_build_object('note', repeat('a', 51)))), 'invalid_input', '51 karakterlik not reddedilir');
select is(pg_temp.hal('d1'), '20000 groceries 2026-12-03 2 -', 'Reddedilen isteklerin hiçbiri yazmadı');
select is(pg_temp.sonuc(pg_temp.cagir(1, format('public.update_expense(%L, ''{"amount": 5}'', null)', pg_temp.kimlik('d1')))), 'invalid_input', 'Düzenlemede istek kimliği zorunlu');
select is(pg_temp.sonuc(pg_temp.cagir(1, format('public.update_expense(%L, null, gen_random_uuid())', pg_temp.kimlik('d1')))), 'invalid_input', 'Değişiklik nesnesi zorunlu');
delete from realtime.messages;
select is(pg_temp.duzenle(1, 'd1', '{}') #>> '{expense,amount}', '20000', 'Hiçbir alana dokunulmadıysa güncel hâl döner');
select is(pg_temp.sonuc(pg_temp.duzenle(1, 'd1', '{"amount": 20000}')), 'ok', 'Aynı değer hata vermez');
select is(pg_temp.haberler(), 'yok', 'Değişmeyen kayıt haber üretmez');

-- Tarihi başka aya alma (H17.2)
create temp table once as select (pg_temp.liste(1) ->> 'total')::bigint aralik, (pg_temp.liste(1, '2026-11-01') ->> 'total')::bigint kasim;
select pg_temp.duzenle(1, 'd1', '{"spent_on": "2026-11-15"}');
select is((pg_temp.liste(1) ->> 'total')::bigint, aralik - 20000, 'Eski ayın toplamı azalır') from once;
select is((pg_temp.liste(1, '2026-11-01') ->> 'total')::bigint, kasim + 20000, 'Yeni ayın toplamı artar') from once;

-- Düzenlemenin yinelenmesi (H17.4)
select pg_temp.duzenle(1, 'd1', '{"amount": 111}', 'e1');
select pg_temp.duzenle(2, 'd1', '{"amount": 222}', 'e2');
select is(pg_temp.duzenle(1, 'd1', '{"amount": 111}', 'e1') #>> '{expense,amount}', '222', 'Yinelenen düzenleme eşin değerini ezmez, güncel hâli döner');
select is(pg_temp.duzenle(1, 'd1', '{"amount": 333}', 'e1') #>> '{expense,amount}', '222', 'Aynı kimlikle değişen içerik yazılmaz');
select is(pg_temp.duzenle(1, 'd1', '{"amount": 333}', 'e3') #>> '{expense,amount}', '333', 'Yeni kimlikle yazılır; son yazan geçerli');
select is(pg_temp.sonuc(pg_temp.duzenle(1, 'd1', '{"amount": 0}', 'e4')), 'invalid_input', 'Reddedilen istek');
select is(pg_temp.duzenle(1, 'd1', '{"amount": 444}', 'e4') #>> '{expense,amount}', '444', 'Reddedilen kimlik kaydedilmiş sayılmaz');

-- Silme (H17.5, H17.6)
delete from realtime.messages;
select is(pg_temp.sonuc(pg_temp.sil(2, 'd1')), 'ok', 'Eş gideri siler');
select is(pg_temp.haberler(), 'expenses_changed 1, expenses_changed 2', 'Silme duyurulur');
select is((select to_jsonb(d) - 'id' from private.deleted_expenses d),
  jsonb_build_object('household_id', '00000000-0000-0000-0000-00000000000a', 'create_request_id', pg_temp.istek('d1')), 'Yalnızca kimlikler kalır');
select is((select count(*) from private.expenses where create_request_id = pg_temp.istek('d1')), 0::bigint, 'Bilgileri silinir');
select is((select count(*) from private.expense_edits where request_id = pg_temp.istek('e3')), 0::bigint, 'Düzenleme kimlikleri de silinir');
select is((pg_temp.liste(1, '2026-11-01') ->> 'total')::bigint, kasim, 'Toplamdan çıkar') from once;
select is(pg_temp.sonuc(pg_temp.sil(1, 'd1')), 'ok', 'Silinmişi silmek hata vermez');
select is(pg_temp.sonuc(pg_temp.duzenle(1, 'd1', '{"amount": 5}')), 'expense_deleted', 'Silinmişi kaydetmek E16');
select is(pg_temp.sonuc(pg_temp.duzenle(1, 'd1', '{"amount": 333}', 'e3')), 'expense_deleted', 'Yazılmış düzenlemenin yinelemesi de E16');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'd1', 10000)), 'expense_deleted', 'Eklemenin yinelemesi E16; gider yeniden oluşmaz (H15.10)');
select is((select count(*) from private.expenses where create_request_id = pg_temp.istek('d1')), 0::bigint, 'Gider geri gelmedi');
select is(pg_temp.haberler(), 'yok', 'Yinelemeler haber üretmez');
select is(pg_temp.sonuc(pg_temp.cagir(1, 'public.delete_expense(null)')), 'not_found', 'Kimliksiz silme');

-- Bütçe (H18)
delete from private.expenses;
select pg_temp.ekle(1, 'b1', 30000);
select pg_temp.ekle(1, 'b2', 700, '2026-11-01');
select is(pg_temp.sonuc(pg_temp.butce(1, t)), beklenen, 'Bütçe ' || coalesce(t::text, 'boş')) from (values
  (0::bigint, 'invalid_input'), (-1, 'invalid_input'), (1000000001, 'invalid_input'), (null, 'invalid_input'), (1, 'ok'), (1000000000, 'ok')) v(t, beklenen);
select is(pg_temp.butce(2, 50000, 'p1'), '{"ok": true, "budget": 50000}'::jsonb, 'Eş bütçeyi değiştirir');
select is(pg_temp.liste(1) -> 'budget', '50000', 'Bütçe görünür');
select is(pg_temp.liste(1) -> 'remaining', '20000', 'Kalan = bütçe - toplam (H18.3)');
select is(pg_temp.liste(1, '2026-11-01') #>> '{budget}', null, 'Geçmiş ayda bütçe yok (H18.5)');
select is(pg_temp.liste(1, '2026-11-01') #>> '{remaining}', null, 'Geçmiş ayda kalan yok');
select pg_temp.ekle(1, 'b3', 20000);
select is(pg_temp.liste(1) -> 'remaining', '0', 'Bütçe tam biter');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'b4', 100)), 'ok', 'Bütçe aşılınca gider engellenmez (H18.6)');
select is(pg_temp.liste(1) -> 'remaining', '-100', 'Aşım eksi kalandır');
select pg_temp.an('2027-01-01 12:00+03');
select is(pg_temp.liste(1) -> 'remaining', '50000', 'Yeni ayda bütçe aynı, aşım devretmez (H18.4)');
select pg_temp.an('2026-12-26 12:00+03');
select pg_temp.butce(1, 60000, 'p2');
delete from realtime.messages;
select is(pg_temp.butce(2, 50000, 'p1') -> 'budget', '60000', 'Yinelenen istek eşin bütçesini ezmez, güncel bütçe döner (H18.7)');
select is(pg_temp.haberler(), 'yok', 'Yineleme haber üretmez');
select is(pg_temp.butce(2, 60000) -> 'budget', '60000', 'Aynı bütçe');
select is(pg_temp.haberler(), 'yok', 'Değişmeyen bütçe haber üretmez');
select is(pg_temp.kaldir(1, 'p3'), '{"ok": true, "budget": null}'::jsonb, 'Bütçe kaldırılır');
select is(pg_temp.haberler(), 'expenses_changed 1, expenses_changed 2', 'Kaldırma duyurulur');
select is(pg_temp.liste(1) #>> '{remaining}', null, 'Bütçe yokken kalan yok');
select is(pg_temp.butce(1, 60000, 'p2') #>> '{budget}', null, 'Kaldırmadan önceki isteğin yinelemesi bütçeyi geri getirmez');
select pg_temp.butce(2, 70000);
select is(pg_temp.haberler(), 'expenses_changed 1, expenses_changed 2', 'Belirleme duyurulur');
select is(pg_temp.kaldir(1, 'p3') -> 'budget', '70000', 'Yinelenen kaldırma yeni bütçeyi silmez');
select is(pg_temp.sonuc(pg_temp.cagir(1, $$public.set_budget('00000000-0000-0000-0000-00000000000a', 5, null)$$)), 'invalid_input', 'Bütçede istek kimliği zorunlu');
select is(pg_temp.sonuc(pg_temp.cagir(1, $$public.remove_budget('00000000-0000-0000-0000-00000000000a', null)$$)), 'invalid_input', 'Kaldırmada istek kimliği zorunlu');
select is(pg_temp.liste(1) -> 'budget', '70000', 'Bütçe değişmedi');

-- Üst sınırda çok sayıda gider: toplam 32 bite sığmaz
insert into private.expenses (household_id, create_request_id, amount, category, spent_on, paid_from_shared, created_at)
select '00000000-0000-0000-0000-00000000000b', gen_random_uuid(), 100000000, 'other', '2026-12-01', true, now() from generate_series(1, 1000);
select is(pg_temp.liste(3) -> 'total', '100000000000', 'Üst sınırda 1000 giderin toplamı kuruşu kuruşuna');
select is(jsonb_array_length(pg_temp.liste(3) -> 'expenses'), 1000, 'Liste eksiksiz');

select * from finish();
rollback;
