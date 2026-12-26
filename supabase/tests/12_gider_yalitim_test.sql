-- Giderlerde yalıtım (G.10), ayrılma, dönüş, hesap ve ev silme (H19), canlı haber.
-- Ev A: 1 ve 2. Ev B: 3. Evi olmayan: 4.
begin;
create extension if not exists pgtap with schema extensions;
select plan(82);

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

select pg_temp.ekle(1, 'bir', 100, nota => 'gizli');
select is(pg_temp.haberler(), 'expenses_changed 1, expenses_changed 2', 'Ekleme yalnızca evin üyelerine duyurulur');
select pg_temp.ekle(2, 'iki', 200, odeyen => '11111111-0000-0000-0000-000000000002');
select ok((select bool_and(payload - 'id' = '{}' and private) from realtime.messages), 'Haber veri taşımaz ve özel kanala gider (H19.1)');
delete from realtime.messages;
select pg_temp.duzenle(2, 'iki', '{"amount": 250}', 'iki-e');
select is(pg_temp.haberler(), 'expenses_changed 1, expenses_changed 2', 'Düzenleme duyurulur');
select pg_temp.ekle(1, 'ortak', 300, odeyen => 'shared');
select pg_temp.butce(1, 1000, 'butce');
delete from realtime.messages;

-- Başka evin üyesi (3) ve evi olmayan (4)
select is(pg_temp.liste(3) - array['timezone', 'today', 'day_ends_at', 'earliest_date', 'first_month', 'current_month', 'month'],
  '{"ok": true, "household_id": "00000000-0000-0000-0000-00000000000b", "has_expenses": false, "total": 0, "budget": null,
    "remaining": null, "expenses": []}'::jsonb, 'B, A''nın gider ve bütçesini görmez');
select is(pg_temp.sonuc(pg_temp.liste(4)), 'no_household', 'Evsiz kişi liste alamaz');
select is(pg_temp.ekle(k, 'yabanci', 5), '{"ok": false, "error": "not_member"}'::jsonb, format('Kişi %s, A''ya gider ekleyemez', k)) from (values (3), (4)) v(k);
select is(pg_temp.ekle(k, 'bir', 100), '{"ok": false, "error": "not_member"}'::jsonb, format('Kişi %s, A''nın isteğini yineleyip gideri okuyamaz', k)) from (values (3), (4)) v(k);
select is(pg_temp.duzenle(k, 'bir', '{"amount": 5}'), '{"ok": false, "error": "not_found"}'::jsonb, format('Kişi %s düzenleyemez', k)) from (values (3), (4)) v(k);
select is(pg_temp.duzenle(k, 'iki', '{"amount": 250}', 'iki-e'), '{"ok": false, "error": "not_found"}'::jsonb, format('Kişi %s düzenleme isteğini yineleyemez', k)) from (values (3), (4)) v(k);
select is(pg_temp.sil(k, 'bir'), '{"ok": false, "error": "not_found"}'::jsonb, format('Kişi %s silemez', k)) from (values (3), (4)) v(k);
select is(pg_temp.butce(k, 5), '{"ok": false, "error": "not_member"}'::jsonb, format('Kişi %s bütçe yazamaz', k)) from (values (3), (4)) v(k);
select is(pg_temp.butce(k, 1000, 'butce'), '{"ok": false, "error": "not_member"}'::jsonb, format('Kişi %s bütçe isteğini yineleyemez', k)) from (values (3), (4)) v(k);
select is(pg_temp.kaldir(k), '{"ok": false, "error": "not_member"}'::jsonb, format('Kişi %s bütçeyi kaldıramaz', k)) from (values (3), (4)) v(k);
select is(pg_temp.sonuc(pg_temp.cagir(k, $$public.create_expense(null, 5, 'other', '2026-12-26', 'shared', gen_random_uuid())$$)), 'not_member', format('Kişi %s evsiz istek atamaz', k)) from (values (1), (4)) v(k);
select is(pg_temp.sonuc(pg_temp.cagir(k, 'public.remove_budget(null, gen_random_uuid())')), 'not_member', format('Kişi %s hedefsiz bütçe kaldıramaz', k)) from (values (1), (4)) v(k);
select is(pg_temp.sonuc(pg_temp.ekle(3, 'bir', 77, odeyen => '11111111-0000-0000-0000-000000000003', ev => 'b')), 'ok', 'Aynı istek kimliği başka evde ayrı bir giderdir');
delete from private.expenses where household_id = '00000000-0000-0000-0000-00000000000b';
select is(pg_temp.hal('bir') || ' / ' || pg_temp.hal('iki'), '100 groceries 2026-12-26 1 gizli / 250 groceries 2026-12-26 2 -', 'A''nın giderleri değişmedi');
select is((select amount from private.budgets), 1000::bigint, 'A''nın bütçesi değişmedi');
select is_empty($$select 1 from realtime.messages where topic ~ '[124]$'$$, 'Reddedilen istek haber üretmez');

-- Tablolar üyeye de kapalı; yetki yanlışlıkla verilse RLS tek başına korur
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select throws_ok('select 1 from private.' || t, '42501', null, t || ' doğrudan okunamaz')
from unnest(array['expenses', 'deleted_expenses', 'expense_edits', 'budgets', 'budget_requests']) t;
select throws_ok($$select private.write_budget('00000000-0000-0000-0000-00000000000a', 5, gen_random_uuid())$$, '42501', null, 'İç fonksiyon çağrılamaz');
set local role anon;
select throws_ok(c, '42501', null, 'anon çağıramaz: ' || c) from unnest(array[
  'select public.get_expenses()',
  $$select public.create_expense(null, 1, 'other', '2026-12-26', 'shared', null)$$,
  $$select public.update_expense(null, '{}', null)$$,
  'select public.delete_expense(null)',
  'select public.set_budget(null, 1, null)',
  'select public.remove_budget(null, null)']) c;
reset role;
grant select, update on private.expenses, private.deleted_expenses, private.expense_edits, private.budgets, private.budget_requests to authenticated;
set local role authenticated;
select is_empty('select 1 from private.' || t, 'RLS: ' || t || ' görünmez')
from unnest(array['expenses', 'deleted_expenses', 'expense_edits', 'budgets', 'budget_requests']) t;
select is_empty('update private.expenses set amount = 1 returning 1', 'RLS: gider değişmez');
reset role;
revoke all on private.expenses, private.deleted_expenses, private.expense_edits, private.budgets, private.budget_requests from authenticated;

-- Ayrılma (H19.4-H19.6)
create temp table once as select pg_temp.liste(1) s;
delete from realtime.messages;
select is(pg_temp.sonuc(pg_temp.cagir(2, $$public.leave_household('11111111-0000-0000-0000-000000000002')$$)), 'ok', 'Kişi 2 ayrılır');
select is(pg_temp.haberler(), 'household_changed 1, household_changed 2', 'Ayrılma household_changed ile duyurulur');
select is(pg_temp.liste(1) - 'expenses', s - 'expenses', 'Toplam ve bütçe değişmez') from once;
create function pg_temp.odeyen(ad text) returns jsonb language sql as $f$
  select e -> 'payer' from jsonb_array_elements(pg_temp.liste(1) -> 'expenses') e where (e ->> 'id')::uuid = pg_temp.kimlik(ad)
$f$;
select is(pg_temp.odeyen('iki'), '{"kind": "left", "member_id": null, "display_name": null, "is_me": false}'::jsonb, 'Ayrılan ödeyen: left, adı ve kimliği dönmez');
select is(pg_temp.odeyen('ortak') ->> 'kind', 'shared', 'Ortak hesap ondan ayırt edilir');
select ok(pg_temp.liste(1)::text !~ '000000000002|Kisi2', 'Yanıtın hiçbir yerinde ayrılanın kimliği yok');
select is(pg_temp.sonuc(pg_temp.liste(2)), 'no_household', 'Ayrılan listeyi okuyamaz (H19.5)');
select is(pg_temp.ekle(2, 'iki', 200), '{"ok": false, "error": "not_member"}'::jsonb, 'Ayrılan, kendi ekleme isteğini yineleyip gideri okuyamaz');
select is(pg_temp.duzenle(2, 'iki', '{"amount": 250}', 'iki-e'), '{"ok": false, "error": "not_found"}'::jsonb, 'Ayrılan, kendi düzenleme isteğini yineleyip gideri okuyamaz');
select is(pg_temp.butce(2, 1000, 'butce'), '{"ok": false, "error": "not_member"}'::jsonb, 'Ayrılan, bütçe isteğini yineleyip bütçeyi okuyamaz');
select is(pg_temp.sil(2, 'iki'), '{"ok": false, "error": "not_found"}'::jsonb, 'Ayrılan kendi ödediğini silemez');
select is(pg_temp.sonuc(pg_temp.ekle(1, 'yeni', 5, odeyen => '11111111-0000-0000-0000-000000000002')), 'member_left', 'Yeni giderde ayrılan seçilirse E14 (H19.6)');
select is(pg_temp.sonuc(pg_temp.duzenle(1, 'bir', '{"amount": 7, "payer": "11111111-0000-0000-0000-000000000002"}')), 'member_left', 'Düzenlemede ayrılan seçilirse E14');
select is(pg_temp.hal('bir'), '100 groceries 2026-12-26 1 gizli', 'E14 alan düzenleme hiçbir alanı yazmaz (H17.3)');
select is(pg_temp.duzenle(1, 'iki', '{"amount": 260}') #>> '{expense,payer,kind}', 'left', 'Ödeyene dokunulmadıysa E14 çıkmaz, ödeyen ayrılan kişi kalır');
select is(pg_temp.ekle(1, 'iki', 200) #>> '{expense,amount}', '260', 'Ödeyeni ayrılan eklemenin yinelemesi hatasız, güncel hâl döner (H15.10)');
select is(pg_temp.hal('iki'), '260 groceries 2026-12-26 2 -', 'Bağ sunucuda durur');
delete from realtime.messages;
select pg_temp.butce(1, 900);
select is(pg_temp.haberler(), 'expenses_changed 1', 'Ayrılana artık haber gitmez');

-- Ayrılanın sonraki evi: geç gelen istek onu etkilemez (H18.7)
insert into public.households (id, name, type, create_request_id) values ('00000000-0000-0000-0000-00000000000c', 'Ev C', 'roommates', gen_random_uuid());
insert into public.household_members (household_id, user_id, slot) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000002', 1);
select is(pg_temp.sonuc(pg_temp.butce(2, 5)), 'not_member', 'Eski eve giden bütçe isteği yeni eve yazmaz');
select is(pg_temp.sonuc(pg_temp.ekle(2, 'gec', 5)), 'not_member', 'Eski eve giden ekleme yeni eve yazmaz');
select is(pg_temp.liste(2) ->> 'has_expenses' || coalesce(pg_temp.liste(2) ->> 'budget', '-'), 'false-', 'Yeni ev boş');
delete from public.households where id = '00000000-0000-0000-0000-00000000000c';

-- Dönüş ve sonradan katılma (H19.8)
insert into public.household_members (id, household_id, user_id, slot) values
  ('11111111-0000-0000-0000-000000000022', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000002', 2);
select is(pg_temp.odeyen('iki') ->> 'display_name', 'Kisi2', 'Dönenin adı yeniden görünür');
select is(pg_temp.liste(2) #>> '{total}', '660', 'Dönen aynı toplamı görür');
select is(pg_temp.liste(2) -> 'budget', '900', 'Dönen güncel bütçeyi görür');
delete from realtime.messages;
delete from auth.users where id = '00000000-0000-0000-0000-000000000002';
select is(pg_temp.odeyen('iki') ->> 'kind', 'left', 'Hesabı silinen ortak hesaba dönüşmez (H19.4)');
select is(pg_temp.hal('iki'), '260 groceries 2026-12-26 bağsız -', 'Kişiyle bağ silinir, gider kalır');
select is_empty($$select 1 from realtime.messages where topic like '%2'$$, 'Silinen hesaba haber gitmez');
select is(pg_temp.duzenle(1, 'iki', '{"note": "x"}') #>> '{expense,payer,kind}', 'left', 'Bağsız gider düzenlenir');
insert into public.household_members (household_id, user_id, slot) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000004', 2);
select is(jsonb_path_query_array(pg_temp.liste(4), '$.expenses[*].note') @> '["gizli"]', true, 'Sonradan katılan önceki gider ve notu görür');
select is(pg_temp.liste(4) - 'expenses', pg_temp.liste(1) - 'expenses', 'İki telefonda toplam ve bütçe aynı');
delete from public.household_members where user_id = '00000000-0000-0000-0000-000000000004';

-- Haber gönderilemezse işlem yine tamamlanır
savepoint bozuk;
create function pg_temp.reddet() returns trigger language plpgsql as 'begin raise exception ''kapalı''; end';
create trigger reddet before insert on realtime.messages for each row execute function pg_temp.reddet();
select is(pg_temp.sonuc(pg_temp.ekle(1, 'habersiz', 5)), 'ok', 'Haber gitmese de gider eklenir');
rollback to bozuk;

-- Ev silme (H19.7): istek kimlikleri dahil hiçbir şey kalmaz
select pg_temp.sil(1, 'ortak');
create function pg_temp.satirlar() returns text language sql as $f$
  select concat_ws(' ', (select count(*) from private.expenses), (select count(*) from private.deleted_expenses),
    (select count(*) from private.expense_edits), (select count(*) from private.budgets), (select count(*) from private.budget_requests))
$f$;
select is(pg_temp.satirlar(), '2 1 3 1 2', 'Silmeden önce beş tabloda da satır var');
select is(pg_temp.sonuc(pg_temp.cagir(1, $$public.delete_household('00000000-0000-0000-0000-00000000000a')$$)), 'ok', 'Ev silinir');
select is(pg_temp.satirlar(), '0 0 0 0 0', 'Giderler, bütçe ve istek kimlikleri de silinir');
select is(pg_temp.ekle(1, 'bir', 100), '{"ok": false, "error": "not_member"}'::jsonb, 'Silinen evin isteği yinelenemez');

select * from finish();
rollback;
