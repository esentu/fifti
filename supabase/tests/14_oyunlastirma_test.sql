-- Oyunlaştırma ayarı (docs/specs/katki-ve-butce.md, H25) ve yalıtım (G.7, H24.6).
-- Ev A: 1 ve 2. Ev B: 3. Evi olmayan: 4.
begin;
create extension if not exists pgtap with schema extensions;
select plan(67);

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
create function pg_temp.ayarla(kisi int, acik boolean, istek text default gen_random_uuid()::text, ev text default 'a') returns jsonb language sql as $f$
  select pg_temp.cagir(kisi, format('public.set_game_enabled(%L, %L, %L)',
    '00000000-0000-0000-0000-00000000000' || ev, acik, md5(istek)::uuid))
$f$;
create function pg_temp.ayar(kisi int) returns text language sql as $f$
  select pg_temp.cagir(kisi, 'public.get_game_setting()') ->> 'game_enabled'
$f$;
create function pg_temp.sakli(ev text default 'a') returns boolean language sql as $f$
  select game_enabled from public.households where id = ('00000000-0000-0000-0000-00000000000' || ev)::uuid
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

-- Başlangıç (H25.10)
select col_default_is('public', 'households', 'game_enabled', 'false', 'Yeni evde kapalı');
select col_not_null('public', 'households', 'game_enabled', 'Ayar boş olamaz');
select is(pg_temp.ayar(k), 'false', format('Kişi %s kapalı görür', k)) from (values (1), (2), (3)) v(k);
select is(pg_temp.cagir(1, 'public.get_game_setting()'), '{"ok": true, "household_id": "00000000-0000-0000-0000-00000000000a", "game_enabled": false}'::jsonb, 'Ayar yanıtının tamamı');
select is(pg_temp.cagir(4, 'public.get_game_setting()'), '{"ok": false, "error": "no_household"}'::jsonb, 'Evi olmayan ayar okuyamaz');
select pg_temp.cagir(4, $$public.create_household('Yeni', 'couple', gen_random_uuid())$$);
select is(pg_temp.ayar(4), 'false', 'API ile kurulan ev kapalı başlar');
delete from public.households where name = 'Yeni';
delete from realtime.messages;

-- İki üye de değiştirir (H25.2, H25.3), haber gider (H25.5)
select is(pg_temp.ayarla(1, true, 'a1'), '{"ok": true, "game_enabled": true}'::jsonb, 'Üye açar');
select ok((select bool_and(payload - 'id' = '{}' and private) from realtime.messages), 'Haber veri taşımaz ve özel kanala gider');
select is(pg_temp.haberler(), 'household_changed 1, household_changed 2', 'Değişiklik yalnızca iki üyeye duyurulur');
select is(pg_temp.ayar(k), beklenen, format('Kişi %s: %s', k, beklenen)) from (values (1, 'true'), (2, 'true'), (3, 'false')) v(k, beklenen);
select is(pg_temp.ayarla(2, true), '{"ok": true, "game_enabled": true}'::jsonb, 'Aynı değeri kaydetmek hata vermez');
select is(pg_temp.haberler(), 'yok', 'Değer değişmediyse haber gitmez');
select is(pg_temp.ayarla(2, false, 'a2') ->> 'game_enabled', 'false', 'Diğer üye kapatır');
select is(pg_temp.haberler(), 'household_changed 1, household_changed 2', 'Kapatma da duyurulur');

-- Yineleme (H25.7)
select is(pg_temp.ayarla(1, true, 'a1'), '{"ok": true, "game_enabled": false}'::jsonb, 'Yinelenen istek eşin sonraki seçimini ezmez, güncel değeri döner');
select is(pg_temp.sakli(), false, 'Ayar eşin seçtiği gibi kalır');
select is(pg_temp.haberler(), 'yok', 'Yineleme haber üretmez');
select is(pg_temp.ayarla(1, true, 'a3') ->> 'game_enabled', 'true', 'Yeni istek geçerlidir');
select pg_temp.haberler();

-- Geçersiz istek; kimliği kullanılmış sayılmaz
select is(pg_temp.ayarla(1, null, 'a4'), '{"ok": false, "error": "invalid_input"}'::jsonb, 'Değersiz istek reddedilir');
select is(pg_temp.cagir(1, $$public.set_game_enabled('00000000-0000-0000-0000-00000000000a', false, null)$$), '{"ok": false, "error": "invalid_input"}'::jsonb, 'Kimliksiz istek reddedilir');
select is(pg_temp.sakli(), true, 'Reddedilen istek ayarı değiştirmez');
select is(pg_temp.ayarla(1, false, 'a4') ->> 'game_enabled', 'false', 'Reddedilen kimlik yeniden kullanılabilir');
select pg_temp.ayarla(1, true, 'a5');
select pg_temp.haberler();

-- Ayar hiçbir kaydı değiştirmez (H25.4); öbür ev sütunlarının değişmesi haber üretmez
update public.households set name = 'Ev A2' where id = '00000000-0000-0000-0000-00000000000a';
select is(pg_temp.haberler(), 'yok', 'Yalnızca ayar değişince haber gider');

-- Başka evin üyesi (3) ve evi olmayan (4)
select is(pg_temp.ayarla(k, false), '{"ok": false, "error": "not_member"}'::jsonb, format('Kişi %s, A''nın ayarını değiştiremez', k)) from (values (3), (4)) v(k);
select is(pg_temp.ayarla(k, true, 'a5'), '{"ok": false, "error": "not_member"}'::jsonb, format('Kişi %s, A''nın isteğini yineleyip ayarı okuyamaz', k)) from (values (3), (4)) v(k);
select is(pg_temp.cagir(k, 'public.set_game_enabled(null, true, gen_random_uuid())'), '{"ok": false, "error": "not_member"}'::jsonb, format('Kişi %s hedefsiz istek atamaz', k)) from (values (1), (4)) v(k);
select is(pg_temp.sakli() || ' ' || pg_temp.sakli('b'), 'true false', 'İki evin ayarı da değişmedi');
select is(pg_temp.haberler(), 'yok', 'Reddedilen istek haber üretmez');
insert into private.tasks (id, household_id, title, difficulty, repeat, start_date, create_request_id)
values ('22222222-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'İş', 'easy', 'as_needed', current_date, gen_random_uuid());
insert into private.task_completions (task_id, request_id, completed_at, completed_on, difficulty, together, done_by)
select '22222222-0000-0000-0000-000000000001', gen_random_uuid(), now(), private.household_today('00000000-0000-0000-0000-00000000000a'), 'easy', false, '00000000-0000-0000-0000-000000000001'
from generate_series(1, 3);
select is(pg_temp.cagir(3, 'public.get_month_chores()') - array['today', 'day_ends_at', 'current_month', 'month'],
  '{"ok": true, "household_id": "00000000-0000-0000-0000-00000000000b", "view": "shared", "total": 0}'::jsonb, 'B, A''nın sayısını görmez (G.7)');
select is(pg_temp.cagir(4, 'public.get_month_chores()'), '{"ok": false, "error": "no_household"}'::jsonb, 'Evsiz kişi sayı okuyamaz');
select is(pg_temp.cagir(1, 'public.get_month_chores()') ->> 'total', '3', 'Üye evin toplamını görür');

-- Tablo ve sütun üyeye de kapalı
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select throws_ok('select 1 from private.game_setting_requests', '42501', null, 'İstek tablosu okunamaz');
select throws_ok('select game_enabled from public.households', '42501', null, 'Ayar tablodan doğrudan okunamaz');
select throws_ok('update public.households set game_enabled = false', '42501', null, 'Ayar tablodan doğrudan değiştirilemez');
select throws_ok('select private.notify_game_changed()', '42501', null, 'İç fonksiyon çağrılamaz');
set local role anon;
select throws_ok(c, '42501', null, 'anon çağıramaz: ' || c) from unnest(array[
  'select public.get_game_setting()', 'select public.get_month_chores()', 'select public.set_game_enabled(null, true, null)']) c;
reset role;
grant select, insert on private.game_setting_requests to authenticated;
set local role authenticated;
select is_empty('select 1 from private.game_setting_requests', 'RLS: istekler görünmez');
select throws_ok($$insert into private.game_setting_requests values ('00000000-0000-0000-0000-00000000000a', gen_random_uuid())$$, '42501', null, 'RLS: istek yazılamaz');
reset role;
revoke all on private.game_setting_requests from authenticated;

-- Hesabı silinmiş kişinin oturumu
select throws_ok(format('select pg_temp.cagir(99, %L)', c), '42501', 'Hesap bulunamadı', 'Hesapsız: ' || c)
from unnest(array['public.get_game_setting()', 'public.get_month_chores()', $$public.set_game_enabled('00000000-0000-0000-0000-00000000000a', true, gen_random_uuid())$$]) c;
reset role;

-- Ayrılma (H25.9): ayar evde kalır, ayrılan okuyamaz ve değiştiremez
delete from realtime.messages;
select is(pg_temp.cagir(2, $$public.leave_household('11111111-0000-0000-0000-000000000002')$$) ->> 'ok', 'true', 'Kişi 2 ayrılır');
select pg_temp.haberler();
select is(pg_temp.ayar(1), 'true', 'Ayar evde kalır');
select is(pg_temp.ayar(2), null, 'Ayrılan ayarı okuyamaz');
select is(pg_temp.ayarla(2, false, 'a2'), '{"ok": false, "error": "not_member"}'::jsonb, 'Ayrılan, kendi isteğini yineleyemez');
select is(pg_temp.ayarla(1, false) ->> 'game_enabled' || (pg_temp.ayarla(1, true) ->> 'game_enabled'), 'falsetrue', 'Tek üyeli evde de değişir (H25.8)');
select is(pg_temp.haberler(), 'household_changed 1, household_changed 1', 'Ayrılana haber gitmez');
-- Ayrılanın sonraki evi
select pg_temp.cagir(2, $$public.create_household('Ev C', 'roommates', gen_random_uuid())$$);
select is(pg_temp.ayar(2), 'false', 'Yeni evi kendi ayarıyla, kapalı başlar');
select is(pg_temp.ayarla(2, true, 'gec') ->> 'error', 'not_member', 'Eski eve giden geç istek yeni evi etkilemez (H25.7)');
select is(pg_temp.ayar(2), 'false', 'Yeni evin ayarı değişmedi');
select is(pg_temp.cagir(2, 'public.get_month_chores()') ->> 'total', '0', 'Yalnızca yeni evinin sayısını görür (H24.6)');
-- Sonradan katılan aynı ayarı görür
insert into public.household_members (household_id, user_id, slot) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000004', 2);
select is(pg_temp.ayar(4), 'true', 'Sonradan katılan aynı ayarı görür');
select is(pg_temp.ayarla(4, false) ->> 'game_enabled', 'false', 'Sonradan katılan değiştirebilir');
delete from public.household_members where user_id = '00000000-0000-0000-0000-000000000004';

-- Haber gönderilemezse ayar yine kaydedilir
savepoint bozuk;
create function pg_temp.reddet() returns trigger language plpgsql as 'begin raise exception ''kapalı''; end';
create trigger reddet before insert on realtime.messages for each row execute function pg_temp.reddet();
select is(pg_temp.ayarla(1, true) ->> 'game_enabled', 'true', 'Haber gitmese de ayar değişir');
rollback to bozuk;

-- Ev silme (H24.8, H25.9)
select isnt((select count(*) from private.game_setting_requests), 0::bigint, 'Silmeden önce istek kimlikleri var');
select is(pg_temp.cagir(1, $$public.delete_household('00000000-0000-0000-0000-00000000000a')$$) ->> 'ok', 'true', 'Ev silinir');
select is((select count(*) from private.game_setting_requests) + (select count(*) from private.task_completions), 0::bigint, 'İstek kimlikleri ve kayıtlar da silinir');
select is(pg_temp.ayarla(1, true, 'a1'), '{"ok": false, "error": "not_member"}'::jsonb, 'Silinen evin isteği yinelenemez');

select * from finish();
rollback;
