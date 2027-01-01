-- Evden ayrılma (#30). Numaralar docs/specs/evden-ayrilma.md'dendir.
-- Aynı anda gelen istekler supabase/scripts/api-ve-yaris-testi.sh,
-- canlı haberler supabase/scripts/canli-baglanti-testi.mjs içinde.
begin;
create extension if not exists pgtap with schema extensions;
select plan(49);

insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       'u' || n || '@example.com', jsonb_build_object('display_name', 'Kisi' || n)
from generate_series(1, 3) n;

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
create function pg_temp.ev(kisi int) returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, 'public.get_my_household()') -> 'household'
$f$;
create function pg_temp.uyelik(kisi int) returns text language sql as $f$
  select jsonb_path_query_first(pg_temp.ev(kisi), '$.members[*] ? (@.is_me == true).member_id') #>> '{}'
$f$;
create function pg_temp.ayril(kisi int, uyelik text) returns text language sql as $f$
  select pg_temp.hata(kisi, format('public.leave_household(%L)', uyelik))
$f$;
create function pg_temp.katil(kisi int, kod text) returns text language sql as $f$
  select pg_temp.hata(kisi, format('public.join_household(%L)', kod))
$f$;
create function pg_temp.gorev(baslik text) returns jsonb language sql as $f$
  select t from jsonb_array_elements(pg_temp.cagir(1, 'public.get_tasks()') -> 'tasks') t where t ->> 'title' = baslik
$f$;

-- Son üye (H14.6)
select is(pg_temp.hata(1, $$public.create_household('Ev', 'couple', gen_random_uuid())$$), 'ok', 'Ev kurulur');
select is(pg_temp.ayril(1, pg_temp.uyelik(1)), 'last_member', 'E15: tek üye ayrılamaz');
select is(jsonb_array_length(pg_temp.ev(1) -> 'members'), 1, 'Reddedilen istek üyeliği değiştirmez');
select is(pg_temp.ayril(3, gen_random_uuid()::text), 'ok', 'Evi olmayanın yinelenen isteği hata vermez');

-- İki üyeli ev, görevler ve kayıtlar
create temp table kod as select pg_temp.ev(1) #>> '{invite,code}' eski;
grant select on kod to authenticated;
select is(pg_temp.katil(2, eski), 'ok', 'İkinci kişi katılır') from kod;
create temp table uye as select pg_temp.uyelik(1) bir, pg_temp.uyelik(2) iki, pg_temp.ev(1) ->> 'id' ev;
select is(pg_temp.hata(1, format('public.create_task(%L, %L, %L, %L, gen_random_uuid(), %s, null, %L)',
  ev, baslik, 'easy', tekrar, gun, iki)), 'ok', 'Görev eklenir: ' || baslik)
from uye, (values ('Geciken', 'weekly', extract(isodow from now())::text), ('Yapılan', 'daily', 'null'), ('Ortak', 'as_needed', 'null')) v(baslik, tekrar, gun);
-- Haftalık görev üç gün önce eklenmiş ve o gün düşmüş gibi.
update private.tasks set start_date = private.household_today(household_id) - 3,
  weekday = extract(isodow from private.household_today(household_id) - 3) where title = 'Geciken';
select is(pg_temp.hata(2, format('public.complete_task(%L, %L, %L, gen_random_uuid())',
  pg_temp.gorev(baslik) ->> 'id', pg_temp.gorev(baslik) ->> 'due_on', birlikte)), 'ok', 'Tamamlanır: ' || baslik)
from (values ('Yapılan', false), ('Ortak', true)) v(baslik, birlikte);
create temp table once as select pg_temp.gorev('Geciken') geciken, pg_temp.gorev('Yapılan') #>> '{last_completion,id}' kayit;
select is(geciken ->> 'status', 'overdue', 'Haftalık görev gecikmiş') from once;

-- Yetkisiz ve hatalı istek
select is(pg_temp.ayril(1, iki), 'not_member', 'Kişi diğerini evden çıkaramaz') from uye;
select is(pg_temp.ayril(3, iki), 'ok', 'Yabancı, üyeliğin sürdüğünü öğrenemez') from uye;
select is(pg_temp.hata(3, format('public.delete_household(%L)', ev)), 'ok', 'Yabancı, evin durduğunu öğrenemez') from uye;
select is(pg_temp.ayril(1, null), 'not_member', 'Üyelik kimliği boş olamaz');
select is(pg_temp.hata(1, format('public.delete_household(%L)', ev)), 'household_not_empty', 'E10: iki üyeli ev silinmez (H13.3)') from uye;
select is(jsonb_array_length(pg_temp.ev(1) -> 'members'), 2, 'Retlerden sonra ev aynı');

-- Kuran ayrılabilir; burada katılan ayrılır (H14.2, H14.3)
select is(pg_temp.cagir(2, format('public.leave_household(%L)', iki)), '{"ok": true}', 'İkinci kişi ayrılır') from uye;
select is(pg_temp.ev(2), 'null', 'Ayrılanın evi yok');
select is(pg_temp.hata(2, 'public.get_tasks()'), 'no_household', 'Ayrılan görevleri okuyamaz');
select is(pg_temp.hata(2, format('public.undo_completion(%L)', kayit)), 'not_found', 'Ayrılan kendi kaydını değiştiremez') from once;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
select results_eq('select (select count(*) from public.households), (select count(*) from public.household_members), (select count(*) from public.profiles)',
  $$values (0::bigint, 0::bigint, 1::bigint)$$, 'Ayrılan tablolardan da yalnızca kendi profilini okur');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select results_eq('select (select count(*) from public.households), (select count(*) from public.household_members), (select count(*) from public.profiles)',
  $$values (1::bigint, 1::bigint, 1::bigint)$$, 'Kalan, ayrılanın profilini ve üyeliğini okuyamaz');
reset role;
select is(jsonb_array_length(pg_temp.ev(1) -> 'members'), 1, 'Kalan tek üyeli evi görür');
select is(pg_temp.gorev('Geciken') - 'assignee' #- '{turn,assignee}' #- '{turn,swap_obstacle}',
  geciken - 'assignee' #- '{turn,assignee}' #- '{turn,swap_obstacle}', 'Gün, dönem ve gecikme değişmez (H14.4)') from once;
select is(pg_temp.gorev('Geciken') -> 'assignee', 'null', 'Sorumlu "Birlikte" olur (H14.4)');
select is(pg_temp.gorev('Yapılan') ->> 'status', 'done', 'Tamamlanmış görev yeniden açılmaz (H14.5)');
select ok((pg_temp.cagir(1, 'public.get_tasks()')::text || pg_temp.ev(1)::text) !~ 'Kisi2|000000000002',
  'Kalan kişiye dönen hiçbir yanıtta ayrılanın adı ya da kimliği yok');

-- Yineleme (H14.8)
select is(pg_temp.ayril(2, iki), 'ok', 'Yinelenen ayrılma hata vermez') from uye;
select is(pg_temp.hata(2, $$public.create_household('Yeni ev', 'family', gen_random_uuid())$$), 'ok', 'Ayrılan yeni ev kurabilir');
select is(pg_temp.ayril(2, iki), 'ok', 'Geç gelen yineleme') from uye;
select is(pg_temp.ev(2) ->> 'name', 'Yeni ev', 'Yeni evi etkilemez');
select is(pg_temp.hata(2, format('public.delete_household(%L)', pg_temp.ev(2) ->> 'id')), 'ok', 'Yeni ev silinir');

-- Ayrılan, eski evini yoklayamaz: ev dururken ve silindikten sonra aynı yanıt
create function pg_temp.yokla() returns jsonb language sql as $f$
  select jsonb_build_array(pg_temp.cagir(2, format('public.leave_household(%L)', bir)),
    pg_temp.cagir(2, format('public.leave_household(%L)', iki)),
    pg_temp.cagir(2, format('public.delete_household(%L)', ev))) from uye
$f$;
create temp table yoklama as select pg_temp.yokla() s;
select is(jsonb_array_length(pg_temp.ev(1) -> 'members'), 1, 'Yoklama kalan kişinin evini değiştirmez');
savepoint silinmis;
select is(pg_temp.hata(1, format('public.delete_household(%L)', ev)), 'ok', 'Kalan evi siler') from uye;
select is(pg_temp.yokla(), s, 'Ayrılan, evin silinip silinmediğini ayırt edemez') from yoklama;
rollback to silinmis;
select is(pg_temp.hata(2, $$public.create_household('Ara ev', 'family', gen_random_uuid())$$), 'ok', 'Ayrılan başka ev kurar');
select is(pg_temp.yokla(), s, 'Başka evi varken de yanıt aynı') from yoklama;
select is(pg_temp.hata(2, format('public.delete_household(%L)', pg_temp.ev(2) ->> 'id')), 'ok', 'Kendi evi yerinde, silinebilir');

-- Eski kod ve dönüş (H14.3, H14.5)
select is(pg_temp.katil(2, eski), 'invalid_code', 'Ayrılanın bildiği eski kod çalışmaz') from kod;
select is(pg_temp.hata(1, format('public.renew_invite_code(%L)', eski)), 'ok', 'Kalan yeni kod alır') from kod;
select is(pg_temp.katil(2, pg_temp.ev(1) #>> '{invite,code}'), 'ok', 'Yeni kodla dönülür');
select is(pg_temp.gorev('Yapılan') #>> '{last_completion,people,0,display_name}', 'Kisi2', 'Dönenin adı kayıtlarında yeniden görünür');
select is(pg_temp.gorev('Geciken') -> 'assignee', 'null', 'Eski görevleri kendiliğinden geri verilmez');
select is(pg_temp.ayril(2, iki), 'ok', 'Dönüşten sonra geç gelen eski istek') from uye;
select is(jsonb_array_length(pg_temp.ev(1) -> 'members'), 2, 'Aynı eve dönen kişiyi yeniden çıkarmaz');

-- Kuran ayrılınca ev katılanla sürer
select is(pg_temp.ayril(1, bir), 'ok', 'Evi kuran da ayrılabilir') from uye;
select is(pg_temp.ayril(2, pg_temp.uyelik(2)), 'last_member', 'Kalan artık son üyedir');
select is(pg_temp.hata(2, format('public.delete_household(%L)', ev)), 'ok', 'Kalan evi silebilir') from uye;

select * from finish();
rollback;
