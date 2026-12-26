-- Ev fonksiyonları (#6). Başlıklardaki numaralar docs/specs/hesap-ve-ev.md'dendir.
-- Aynı anda gelen istekler ve API yolu supabase/scripts/api-ve-yaris-testi.sh içinde.
begin;
create extension if not exists pgtap with schema extensions;
select plan(91);

insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       'u' || n || '@example.com', jsonb_build_object('display_name', 'Kisi' || n)
from generate_series(1, 9) n;

-- Çağrıyı gerçek istemci rolüyle ve verilen kişi olarak yapar.
create function pg_temp.cagir(kisi int, cagri text, ip text default null) returns jsonb language plpgsql as $f$
declare sonuc jsonb;
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-' || lpad(kisi::text, 12, '0'), true);
  perform set_config('request.headers', coalesce(jsonb_build_object('cf-connecting-ip', ip)::text, ''), true);
  perform set_config('role', 'authenticated', true);
  execute 'select ' || cagri into sonuc;
  perform set_config('role', 'none', true);
  return sonuc;
end;
$f$;
create function pg_temp.hata(kisi int, cagri text, ip text default null) returns text language sql as $f$
  select coalesce(s ->> 'error', case when (s ->> 'ok')::boolean then 'ok' end)
  from pg_temp.cagir(kisi, cagri, ip) s
$f$;
create function pg_temp.kod(kisi int) returns text language sql as $f$
  select pg_temp.cagir(kisi, 'public.get_my_household()') #>> '{household,invite,code}'
$f$;
create function pg_temp.ev(kisi int) returns text language sql as $f$
  select pg_temp.cagir(kisi, 'public.get_my_household()') #>> '{household,id}'
$f$;
create function pg_temp.katil(kisi int, kod text, ip text default null) returns text language sql as $f$
  select pg_temp.hata(kisi, format('public.join_household(%L)', kod), ip)
$f$;
create function pg_temp.deneme_sayisi() returns bigint language sql as $f$
  select count(*) from private.join_attempts
$f$;

-- Kod üretimi (H5.1)
select ok(bool_and(k ~ '^[A-HJ-NP-Z2-9]{6}$'), 'Üretilen kodlar kurala uyar')
from (select private.generate_invite_code() k from generate_series(1, 2000)) s;
select is(count(distinct substr(k, 1 + i, 1))::int, 32, 'Her hanede 32 karakterin hepsi çıkar: ' || (i + 1))
from (select private.generate_invite_code() k from generate_series(1, 2000)) s, generate_series(0, 5) i
group by i order by i;
select cmp_ok(count(distinct k)::int, '>=', 1990, 'Kodlar tekrarlanmaz')
from (select private.generate_invite_code() k from generate_series(1, 2000)) s;
select is(private.normalize_invite_code(E' \tabciz9\u00a0\n'), 'ABCIZ9', 'Kenar boşluğu atılır, i harfi I olur (H6.2)');
select is(private.normalize_invite_code('ıİşa'), 'ıİşA', 'Yalnızca a-z çevrilir');

-- Ev yokken
select is(pg_temp.cagir(1, 'public.get_my_household()'), '{"ok": true, "household": null}'::jsonb, 'Evi olmayan kişi null alır');
select is(pg_temp.hata(1, $$public.renew_invite_code('ABC234')$$), 'no_household', 'Evi olmayan kod yenileyemez');

-- Geçersiz kurma (H4.1, H4.2)
select is(pg_temp.hata(1, format('public.create_household(%L, %L, gen_random_uuid())', ad, tip)), 'invalid_input', 'Kurulmaz: ' || aciklama)
from (values
  (null, 'couple', 'ad yok'), ('', 'couple', 'boş ad'), (E' \u00a0 ', 'couple', 'boşluk ad'),
  (E'\u200e', 'couple', 'görünmeyen ad'), (repeat('a', 31), 'couple', '31 karakter'),
  ('Ev', null, 'tip yok'), ('Ev', 'villa', 'bilinmeyen tip')
) v(ad, tip, aciklama);
select is(pg_temp.hata(1, $$public.create_household('Ev', 'couple', null)$$), 'invalid_input', 'Kurulmaz: istek kimliği yok');
select is((select count(*) from public.households), 0::bigint, 'Geçersiz isteklerden ev kalmaz');

-- Kurma (H4.3)
create temp table kurma as
select pg_temp.cagir(1, $$public.create_household('  Çınar Evi ', 'couple', 'aaaaaaaa-0000-0000-0000-000000000001')$$) s;
select is(s #>> '{household,name}', 'Çınar Evi', 'Ev adı kenar boşluğu atılarak yazılır') from kurma;
select is(s #>> '{household,type}', 'couple', 'Ev tipi döner') from kurma;
select is(jsonb_path_query_array(s, '$.household.members[*].display_name'), '["Kisi1"]'::jsonb, 'Kuran tek üyedir') from kurma;
select is(s #> '{household,members,0,is_me}', 'true'::jsonb, 'Kuran kendini tanır') from kurma;
select matches(s #>> '{household,invite,code}', '^[A-HJ-NP-Z2-9]{6}$', 'Kod döner') from kurma;
select is(s #>> '{household,invite,status}', 'active', 'Kod geçerli') from kurma;
select is((s #>> '{household,invite,expires_at}')::timestamptz, now() + interval '7 days', 'Kod 7 gün geçerli (H5.1)') from kurma;
select is(pg_temp.cagir(1, 'public.get_my_household()'), s, 'get_my_household aynı evi döndürür') from kurma;
select is((select array_agg(k order by k) from jsonb_object_keys(s -> 'household') k),
  array['id', 'invite', 'members', 'name', 'type'], 'Ev yanıtında fazladan alan yok') from kurma;
select is((select array_agg(k order by k) from jsonb_object_keys(s #> '{household,members,0}') k),
  array['display_name', 'is_me', 'member_id'], 'Üye yanıtında e-posta ya da hesap kimliği yok (H1.5)') from kurma;

-- Yinelenen kurma (H4.4, H4.5, E.4)
select is(pg_temp.cagir(1, $$public.create_household('Çınar Evi', 'couple', 'aaaaaaaa-0000-0000-0000-000000000001')$$), s,
  'Aynı istek aynı evi döndürür') from kurma;
select is(pg_temp.hata(1, $$public.create_household('Başka', 'family', gen_random_uuid())$$), 'already_in_household', 'E6: ikinci ev kurulmaz');
select is((select count(*) from public.households), 1::bigint, 'Tek ev var');

-- Yenileme (H5.4, H5.5)
create temp table yenileme as
select pg_temp.kod(1) eski, pg_temp.cagir(1, format('public.renew_invite_code(%L)', pg_temp.kod(1))) s;
select isnt(s #>> '{invite,code}', eski, 'Yenileme yeni kod verir') from yenileme;
select is(pg_temp.cagir(1, format('public.renew_invite_code(%L)', eski)), s, 'Eski kodla yineleme yeni kod yakmaz') from yenileme;
select is(pg_temp.katil(2, eski), 'invalid_code', 'E3: yenilenen eski kod (E.1)') from yenileme;
update private.household_invites set created_at = now() - interval '8 days', expires_at = now() - interval '1 day';
select is(pg_temp.cagir(1, 'public.get_my_household()') #>> '{household,invite,status}', 'expired', 'Süresi dolan kod "expired" görünür');
select is(pg_temp.katil(2, pg_temp.kod(1)), 'code_expired', 'E4: süresi dolmuş kod');
update private.household_invites set expires_at = now();
select is(pg_temp.katil(2, pg_temp.kod(1)), 'code_expired', 'E4: tam bitiş anında');
select is(pg_temp.cagir(1, format('public.renew_invite_code(%L)', lower(pg_temp.kod(1)))) #>> '{invite,status}', 'active', 'Süresi dolan kod yenilenir');
select is((select expires_at from private.household_invites), now() + interval '7 days', 'Yeni kod yeni 7 gün alır');
select is(pg_temp.deneme_sayisi(), 3::bigint, 'E3 ve E4 deneme sayılır');
truncate private.join_attempts;

-- Kod çakışırsa yenisi denenir (geri alınan sahte üreteçle)
savepoint cakisma;
create temp sequence sira;
create or replace function private.generate_invite_code() returns text language sql volatile as
$f$ select case when nextval('pg_temp.sira') < 3 then (select code from private.household_invites order by created_at limit 1) else 'ZZZZZZ' end $f$;
select is(pg_temp.cagir(9, $$public.create_household('Ev', 'family', gen_random_uuid())$$) #>> '{household,invite,code}', 'ZZZZZZ',
  'Kullanımdaki kod başka eve verilmez');
rollback to cakisma;

-- Katılma (H6.1, H6.2, H6.8)
create temp table katilma as
select pg_temp.kod(1) kod, pg_temp.cagir(2, format('public.join_household(%L)', ' ' || lower(pg_temp.kod(1)) || E'\n')) s;
select is(s #>> '{household,id}', pg_temp.ev(1), 'Küçük harfli ve boşluklu kodla aynı eve katılınır') from katilma;
select is(jsonb_path_query_array(s, '$.household.members[*].display_name'), '["Kisi1", "Kisi2"]'::jsonb, 'İki üye görünür') from katilma;
select is(jsonb_path_query_array(s, '$.household.members[*].is_me'), '[false, true]'::jsonb, 'Katılan kendini tanır') from katilma;
select is(s #> '{household,invite}', 'null'::jsonb, 'Dolu evde kod dönmez (H5.6)') from katilma;
select is(jsonb_array_length(pg_temp.cagir(1, 'public.get_my_household()') #> '{household,members}'), 2, 'Kuran ikinci üyeyi görür (H6.4)');
select is(pg_temp.cagir(2, format('public.join_household(%L)', kod)), s, 'Yinelenen katılma hata vermez (E.4)') from katilma;
select is(pg_temp.katil(2, 'ZZZZZZ'), 'already_in_household', 'E6: evi olan başka kodla katılamaz (H6.6)');
select is(pg_temp.deneme_sayisi(), 0::bigint, 'Başarı, yineleme ve E6 deneme sayılmaz');

-- Dolu ev
select is(pg_temp.katil(3, kod), 'household_full', 'E5: dolu ev') from katilma;
update private.household_invites set expires_at = now() - interval '1 day';
select is(pg_temp.katil(3, kod), 'household_full', 'E5, E4''ten önce gelir (E.5)') from katilma;
select is(pg_temp.hata(1, format('public.renew_invite_code(%L)', kod)), 'household_full', 'E11: dolu evde kod yenilenmez') from katilma;
select is((select code from private.household_invites), kod, 'E11 kodu değiştirmez') from katilma;
select is(pg_temp.hata(1, format('public.delete_household(%L)', pg_temp.ev(1))), 'household_not_empty', 'E10: iki üyeli ev silinmez (H7.6)');
select is(pg_temp.hata(3, format('public.delete_household(%L)', pg_temp.ev(1))), 'not_member', 'Üye olmayan evi silemez (H7.6)');
select is((select count(*) from public.household_members), 2::bigint, 'Retlerden sonra üyelikler aynı');
select is(pg_temp.deneme_sayisi(), 2::bigint, 'E5 deneme sayılır');
truncate private.join_attempts;

-- Evde yer açılırsa eski kod çalışmaz, yenisi çalışır; boş koltuk 1 numara olsa da
update private.household_invites set expires_at = now() + interval '1 day';
create temp table onceki as select code from private.household_invites;
delete from auth.users where id = '00000000-0000-0000-0000-000000000001';
select is(pg_temp.cagir(2, 'public.get_my_household()') #>> '{household,invite,status}', 'used', 'Kalan üye kodu "used" görür');
select is(pg_temp.katil(3, code), 'invalid_code', 'E3: kullanılmış kod') from onceki;
select is(pg_temp.cagir(2, format('public.renew_invite_code(%L)', code)) #>> '{invite,status}', 'active', 'Kalan üye yeni kod alır') from onceki;
select is(pg_temp.katil(3, pg_temp.kod(2)), 'ok', 'Boşalan koltuğa yeni kodla katılınır');

-- Ev silme (H7)
select is(pg_temp.hata(4, $$public.create_household('Dört', 'roommates', 'aaaaaaaa-0000-0000-0000-000000000004')$$), 'ok', 'Dördüncü kişi ev kurar');
create temp table silinen as select pg_temp.ev(4) id, pg_temp.kod(4) kod;
select is(pg_temp.hata(4, 'public.delete_household(null)'), 'not_member', 'Evsiz silme isteği bir şey silmez');
select is(pg_temp.cagir(4, format('public.delete_household(%L)', id)), '{"ok": true}'::jsonb, 'Tek üye evini siler') from silinen;
select is(pg_temp.ev(4), null, 'Silinen ev görünmez (H7.3)');
select is(pg_temp.katil(5, kod), 'invalid_code', 'E3: silinen evin kodu (H7.4)') from silinen;
select is(pg_temp.hata(4, $$public.create_household('Yeni', 'couple', gen_random_uuid())$$), 'ok', 'Silen kişi yeniden kurabilir');
select is(pg_temp.hata(4, format('public.delete_household(%L)', id)), 'ok', 'Yinelenen silme hatasız (H7.7)') from silinen;
select is(pg_temp.cagir(4, 'public.get_my_household()') #>> '{household,name}', 'Yeni', 'Geç gelen silme yeni evi silmez (H7.7)');
truncate private.join_attempts;

-- Deneme sınırı (H6.7)
select is(array_agg(pg_temp.katil(5, k, '192.0.2.1')), array_fill('invalid_code'::text, array[5]), 'İlk beş yanlış deneme E3')
from unnest(array['ZZZZZ2', 'kisa', null, '', 'ABCDEFGH']) k;
select is(pg_temp.katil(5, pg_temp.kod(4), '192.0.2.99'), 'too_many_attempts', 'E7: hesap sınırı başka IP''de ve doğru kodda da geçerli');
select is(pg_temp.katil(6, pg_temp.kod(4), '192.0.2.1'), 'too_many_attempts', 'E7: IP sınırı başka hesapta da geçerli');
select is(pg_temp.katil(2, 'ZZZZZZ', '192.0.2.1'), 'already_in_household', 'E6, E7''den önce gelir');
select is(pg_temp.deneme_sayisi(), 5::bigint, 'E6 ve E7 deneme sayılmaz');
update private.join_attempts set attempted_at = now() - interval '14 minutes 59 seconds';
select is(pg_temp.katil(5, pg_temp.kod(4)), 'too_many_attempts', '15 dakika dolmadan E7 sürer');
update private.join_attempts set attempted_at = now() - interval '15 minutes';
select is(pg_temp.katil(5, pg_temp.kod(4)), 'ok', '15 dakika dolunca doğru kod kabul edilir');
truncate private.join_attempts;

-- IP'nin okunması
select is(host(private.client_ip()), beklenen, 'IP: ' || coalesce(baslik, 'başlık yok'))
from (values
  ('192.0.2.7', '192.0.2.7'), ('2001:db8:1:2:3:4:5:6', '2001:db8:1:2::'),
  ('bozuk', null), ('192.0.2.7, 192.0.2.8', null), (null, null)
) v(baslik, beklenen),
lateral (select set_config('request.headers', jsonb_build_object('cf-connecting-ip', baslik)::text, true) offset 0) s
where s.set_config is not null;
select is(array_agg(pg_temp.katil(6, 'ZZZZZZ', 'bozuk')), array_fill('invalid_code'::text, array[5]), 'Bozuk IP ile de deneme kaydedilir')
from generate_series(1, 5);
select is(pg_temp.katil(6, 'ZZZZZZ', 'bozuk'), 'too_many_attempts', 'IP yokken hesap sınırı işler');
select is(pg_temp.katil(7, 'ZZZZZZ', 'bozuk'), 'invalid_code', 'IP yokken hesaplar birbirini etkilemez');

-- IP kayıtlarının silinmesi
update private.join_attempts set attempted_at = now() - interval '61 minutes';
select is(pg_temp.katil(7, 'ZZZZZZ'), 'invalid_code', 'Eski denemeler sınıra sayılmaz');
select is(pg_temp.deneme_sayisi(), 1::bigint, 'Katılma isteği 1 saatten eski kayıtları siler');

-- Hesabı silinmiş ama oturumu süren kişi
select throws_ok(format('select pg_temp.cagir(99, %L)', c), '42501', null, 'Hesapsız çağrı reddedilir: ' || c)
from unnest(array['public.get_my_household()', $$public.create_household('Ev', 'couple', gen_random_uuid())$$]) c;

select * from finish();
rollback;
