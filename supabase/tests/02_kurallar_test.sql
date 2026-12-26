-- Tablo kısıtları: tek ev, iki koltuk, ad ve kod kuralları.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'u1@example.com', '{"display_name": "Bir"}'),
  ('00000000-0000-0000-0000-000000000002', 'u2@example.com', '{"display_name": "İki"}'),
  ('00000000-0000-0000-0000-000000000003', 'u3@example.com', '{"display_name": "Üç"}');

insert into public.households (id, name, type, create_request_id) values
  ('00000000-0000-0000-0000-00000000000a', 'Ev A', 'couple', gen_random_uuid()),
  ('00000000-0000-0000-0000-00000000000b', 'Ev B', 'family', gen_random_uuid());

insert into public.household_members (household_id, user_id, slot) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 1);

-- Bir kişi tek evde
select throws_ok(
  $$insert into public.household_members (household_id, user_id, slot)
    values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000001', 1)$$,
  '23505', null, 'Kişi ikinci bir eve eklenemez');
select throws_ok(
  $$insert into public.household_members (household_id, user_id, slot)
    values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 2)$$,
  '23505', null, 'Kişi aynı evde iki koltuğa oturamaz');

-- Evde en çok iki koltuk
select lives_ok(
  $$insert into public.household_members (household_id, user_id, slot)
    values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000002', 2)$$,
  'İkinci kişi eklenir');
select throws_ok(
  $$insert into public.household_members (household_id, user_id, slot)
    values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000003', 1)$$,
  '23505', null, 'Üçüncü kişi dolu 1. koltuğa eklenemez');
select throws_ok(
  $$insert into public.household_members (household_id, user_id, slot)
    values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000003', 2)$$,
  '23505', null, 'Üçüncü kişi dolu 2. koltuğa eklenemez');
select throws_ok(
  $$insert into public.household_members (household_id, user_id, slot)
    values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000003', 3)$$,
  '23514', null, '3. koltuk yok');
select throws_ok(
  $$insert into public.household_members (household_id, user_id, slot)
    values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000003', 0)$$,
  '23514', null, '0. koltuk yok');

-- Ev adı ve tipi
select lives_ok(
  $$insert into public.households (name, type, create_request_id)
    values (repeat('ğ', 30), 'roommates', gen_random_uuid())$$, '30 karakterlik ev adı kabul');
select throws_ok(
  $$insert into public.households (name, type, create_request_id)
    values (repeat('a', 31), 'couple', gen_random_uuid())$$, '23514', null, '31 karakterlik ev adı ret');
select throws_ok(
  $$insert into public.households (name, type, create_request_id)
    values ('', 'couple', gen_random_uuid())$$, '23514', null, 'Boş ev adı ret');
select throws_ok(
  $$insert into public.households (name, type, create_request_id)
    values ('   ', 'couple', gen_random_uuid())$$, '23514', null, 'Yalnızca boşluk ev adı ret');
select throws_ok(
  $$insert into public.households (name, type, create_request_id)
    values (U&'\00A0\200B', 'couple', gen_random_uuid())$$, '23514', null, 'Görünmeyen boşluktan ev adı ret');
select throws_ok(
  $$insert into public.households (name, type, create_request_id)
    values ('Ev ', 'couple', gen_random_uuid())$$, '23514', null, 'Sonunda boşluk olan ev adı ret');
select throws_ok(
  $$insert into public.households (name, type, create_request_id)
    values ('Ev', 'villa', gen_random_uuid())$$, '23514', null, 'Bilinmeyen ev tipi ret');
select throws_ok(
  $$insert into public.households (name, type, create_request_id)
    values (null, 'couple', gen_random_uuid())$$, '23502', null, 'Ev adı zorunlu');
select throws_ok(
  $$insert into public.households (name, type, create_request_id)
    values ('Ev', null, gen_random_uuid())$$, '23502', null, 'Ev tipi zorunlu');

-- Görünmeyen karakterler. Yalnızca kısıt reddini yakalar, başka hata testi kırar.
create function pg_temp.ev_adi_kabul(ad text) returns boolean language plpgsql as $f$
begin
  insert into public.households (name, type, create_request_id)
  values (ad, 'couple', gen_random_uuid());
  return true;
exception when check_violation then
  return false;
end;
$f$;
select is_empty(
  $$select to_json(ad) from (values
      (E'\u200c'), (E'\u200d'), (E'\u200e'), (E'\u200f'), (E'\u00ad'), (E'\u202f'),
      (E'\u2800'), (E'\u3164'), (E'\u115f'), (E'\uffa0'), (E'\ufe0f'), (E'\u2066'),
      (E'\u0001'), (E'\U000e0020'), (E'\u200e \u3164\u00ad')
    ) v(ad) where pg_temp.ev_adi_kabul(ad)$$,
  'Yalnızca görünmeyen karakterden ev adı ret');
select is_empty(
  $$select ad from (values
      ('Ayşe Işık'), ('Çağrı Öğüt'), ('Дмитрий'), ('محمد'), ('明美'), ('지민'), ('สมชาย'),
      (E'\u0645\u06cc\u200c\u0646\u0627'),
      (E'\U0001F468\u200D\U0001F469\u200D\U0001F467'),
      (E'\u2764\uFE0F'), (E'\U0001F1F9\U0001F1F7'), ('7')
    ) v(ad) where not pg_temp.ev_adi_kabul(ad)$$,
  'Emoji, Türkçe ve Latin dışı harfli ev adı kabul');

-- Üye adı
select lives_ok(
  $$update public.profiles set display_name = repeat('ş', 20)
    where id = '00000000-0000-0000-0000-000000000001'$$, '20 karakterlik ad kabul');
select throws_ok(
  $$update public.profiles set display_name = repeat('a', 21)
    where id = '00000000-0000-0000-0000-000000000001'$$, '23514', null, '21 karakterlik ad ret');
select throws_ok(
  $$update public.profiles set display_name = ' Ad'
    where id = '00000000-0000-0000-0000-000000000001'$$, '23514', null, 'Başında boşluk olan ad ret');

-- Davet kodu
select lives_ok(
  $$insert into private.household_invites (household_id, code)
    values ('00000000-0000-0000-0000-00000000000a', 'ABC234')$$, 'Geçerli kod kabul');
select results_eq(
  $$select expires_at - created_at from private.household_invites where code = 'ABC234'$$,
  $$values (interval '7 days')$$, 'Kod 7 gün geçerli');
select throws_ok(
  $$insert into private.household_invites (household_id, code)
    values ('00000000-0000-0000-0000-00000000000b', 'ABC234')$$, '23505', null, 'Aynı kod iki eve verilmez');
select throws_ok(
  $$insert into private.household_invites (household_id, code)
    values ('00000000-0000-0000-0000-00000000000a', 'XYZ789')$$, '23505', null, 'Evin tek kodu olur');
select throws_ok(
  $$insert into private.household_invites (household_id, code)
    values ('00000000-0000-0000-0000-00000000000b', 'ABC23')$$, '23514', null, '5 karakterlik kod ret');
select throws_ok(
  $$insert into private.household_invites (household_id, code)
    values ('00000000-0000-0000-0000-00000000000b', 'abc234')$$, '23514', null, 'Küçük harfli kod ret');
select is_empty(
  $$select k from unnest(array['I', 'O', '0', '1']) k
    where ('ABC23' || k) ~ '^[A-HJ-NP-Z2-9]{6}$'$$, 'Desen I, O, 0 ve 1 içermiyor');
select throws_ok(
  $$insert into private.household_invites (household_id, code)
    values ('00000000-0000-0000-0000-00000000000b', 'ABC23O')$$, '23514', null, 'O harfli kod ret');
select throws_ok(
  $$insert into private.household_invites (household_id, code)
    values ('00000000-0000-0000-0000-00000000000b', 'ABC231')$$, '23514', null, '1 rakamlı kod ret');
select throws_ok(
  $$insert into private.household_invites (household_id, code)
    values ('00000000-0000-0000-0000-00000000000b', 'ABC2340')$$, '23514', null, '7 karakterlik kod ret');

select * from finish();
rollback;
