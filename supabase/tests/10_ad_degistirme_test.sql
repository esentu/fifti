-- Görünen adı değiştirme (#50). Aynı anda gelen istekler api-ve-yaris-testi.sh,
-- canlı haberler canli-baglanti-testi.mjs içinde.
-- Ev A: 1 ve 2. Ev B: 3. Evi olmayan: 4.
begin;
create extension if not exists pgtap with schema extensions;
select plan(40);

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
create function pg_temp.adlandir(kisi int, ad text) returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format('public.update_display_name(%L)', ad))
$f$;
create function pg_temp.ad(kisi int) returns text language sql as $f$
  select display_name from public.profiles where id = ('00000000-0000-0000-0000-' || lpad(kisi::text, 12, '0'))::uuid
$f$;
create function pg_temp.haberler() returns text language plpgsql as $f$
declare s text;
begin
  select string_agg(event || ' ' || right(topic, 1), ', ' order by event, topic) into s from realtime.messages;
  delete from realtime.messages;
  return coalesce(s, 'yok');
end;
$f$;

-- Ev arkadaşının tamamladığı ve sorumlu olduğu görev
create temp table gorev as select pg_temp.cagir(2, $$public.create_task('00000000-0000-0000-0000-00000000000a',
  'Çöp', 'easy', 'as_needed', gen_random_uuid(), null, null, '11111111-0000-0000-0000-000000000002')$$) #>> '{task,id}' id;
select is(pg_temp.cagir(2, format('public.complete_task(%L, null, true, gen_random_uuid())', id)) ->> 'ok', 'true', 'Hazırlık: görev tamamlanır') from gorev;
delete from realtime.messages;

-- Değiştirme ve göründüğü yerler
select is(pg_temp.adlandir(2, E' \u00a0Çınar Işık \n'), '{"ok": true, "display_name": "Çınar Işık"}'::jsonb, 'Ad kenar boşluğu atılarak değişir');
select is(pg_temp.ad(2), 'Çınar Işık', 'Yeni ad saklandı');
select is(pg_temp.haberler(), 'household_changed 1, household_changed 2', 'Haber kişiye ve ev arkadaşına gider');
select is(jsonb_path_query_array(pg_temp.cagir(1, 'public.get_my_household()'), '$.household.members[*].display_name'),
  '["Kisi1", "Çınar Işık"]'::jsonb, 'Eş yeni adı üyelerde görür');
select is(jsonb_path_query_first(pg_temp.cagir(1, 'public.get_tasks()'), '$.tasks[0].assignee.display_name') #>> '{}', 'Çınar Işık', 'Görev sorumlusunda görür');
select is(jsonb_path_query_array(pg_temp.cagir(1, 'public.get_tasks()'), '$.tasks[0].last_completion.people[*].display_name'),
  '["Çınar Işık", "Kisi1"]'::jsonb, 'Eski tamamlamada da yeni adı görür');
select is(pg_temp.ad(1) || pg_temp.ad(3) || pg_temp.ad(4), 'Kisi1Kisi3Kisi4', 'Başkasının adı değişmez');

-- Aynı ad
delete from realtime.messages;
select is(pg_temp.adlandir(2, ' Çınar Işık'), '{"ok": true, "display_name": "Çınar Işık"}'::jsonb, 'Yineleme aynı yanıtı verir');
select is(pg_temp.haberler(), 'yok', 'Ad aynıysa haber gitmez');
select is(pg_temp.adlandir(2, 'çınar ışık') ->> 'display_name', 'çınar ışık', 'Yalnızca harf büyüklüğü de değişebilir');
delete from realtime.messages;

-- Geçersiz ad: kayıttaki kural, eski ad kalır
select is(pg_temp.adlandir(2, ad), '{"ok": false, "error": "invalid_input"}'::jsonb, 'Reddedilir: ' || aciklama)
from (values (null, 'ad yok'), ('', 'boş'), (E' \u00a0\u200b', 'yalnızca boşluk'), (E'\u200e', 'görünmeyen karakter'),
  (repeat('a', 21), '21 karakter')) v(ad, aciklama);
select is(pg_temp.ad(2), 'çınar ışık', 'Reddedilen istek eski adı bırakır');
select is(pg_temp.haberler(), 'yok', 'Reddedilen istek haber üretmez');
select is(pg_temp.adlandir(4, ad), jsonb_build_object('ok', true, 'display_name', ad), 'Kabul edilir: ' || ad)
from (values (repeat('ş', 20)), ('7'), ('Дмитрий'), (E'\U0001F468\u200D\U0001F469\u200D\U0001F467')) v(ad);
-- Kayıt ile değiştirme her adda aynı sonucu verir.
create function pg_temp.kayit(ad text) returns text language plpgsql as $f$
declare s text;
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values ('00000000-0000-0000-0000-000000000009', 'x9@example.com', jsonb_build_object('display_name', ad));
  s := pg_temp.ad(9);
  delete from auth.users where email = 'x9@example.com';
  return s;
exception when check_violation or not_null_violation then
  return 'red';
end;
$f$;
select is(coalesce(pg_temp.adlandir(4, ad) ->> 'display_name', 'red'), pg_temp.kayit(ad), 'Kayıtla aynı sonuç: ' || to_json(ad))
from (values (E'\t Ayşe\u3000'), (E'\ufeffAda\u2060'), (E'\u200bBir  İki\u200b'), (E'\u3164'), (E'a\u200c'), (repeat('b', 21) || ' '), (' ' || repeat('c', 20) || ' ')) v(ad);
delete from realtime.messages;

-- Evi olmayan ve başka evdeki kişi
select is(pg_temp.adlandir(4, 'Evsiz') ->> 'ok', 'true', 'Evi olmayan da adını değiştirir');
select is(pg_temp.haberler(), 'household_changed 4', 'Haber yalnızca kendisine gider');
select is(pg_temp.adlandir(3, 'Komsu') ->> 'ok', 'true', 'Tek üyeli evdeki kişi değiştirir');
select is(pg_temp.haberler(), 'household_changed 3', 'Başka eve haber gitmez');

-- Ayrılan kişinin yeni adı kalana görünmez
select is(pg_temp.cagir(2, $$public.leave_household('11111111-0000-0000-0000-000000000002')$$) ->> 'ok', 'true', 'İkinci kişi ayrılır');
delete from realtime.messages;
select is(pg_temp.adlandir(2, 'Yepyeni') ->> 'ok', 'true', 'Ayrılan adını değiştirir');
select is(pg_temp.haberler(), 'household_changed 2', 'Kalan kişiye haber gitmez');
select ok((pg_temp.cagir(1, 'public.get_tasks()')::text || pg_temp.cagir(1, 'public.get_my_household()')::text) !~* 'yepyeni|çınar|kisi2',
  'Kalan, ayrılanın eski ya da yeni adını görmez');

-- Yetki: tabloya doğrudan yazma ve oturumsuz çağrı kapalı
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select throws_ok($$update public.profiles set display_name = 'X' where id = '00000000-0000-0000-0000-000000000001'$$, '42501', null, 'Tablo doğrudan değiştirilemez');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000099';
select throws_ok($$select public.update_display_name('X')$$, '42501', null, 'Hesabı olmayan çağıramaz');
set local role anon;
select throws_ok($$select public.update_display_name('X')$$, '42501', null, 'Oturumsuz çağrı reddedilir');
reset role;

select * from finish();
rollback;
