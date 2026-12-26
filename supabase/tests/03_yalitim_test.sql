-- Yalıtım (G.3): kişi yalnızca kendi evini görür, hiçbir şeyi doğrudan yazamaz.
-- Ev A: 1 ve 2. Ev B: 3. Evi olmayan: 4.
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'u1@example.com', '{"display_name": "Bir"}'),
  ('00000000-0000-0000-0000-000000000002', 'u2@example.com', '{"display_name": "Iki"}'),
  ('00000000-0000-0000-0000-000000000003', 'u3@example.com', '{"display_name": "Uc"}'),
  ('00000000-0000-0000-0000-000000000004', 'u4@example.com', '{"display_name": "Dort"}');
insert into public.households (id, name, type, create_request_id) values
  ('00000000-0000-0000-0000-00000000000a', 'Ev A', 'couple', gen_random_uuid()),
  ('00000000-0000-0000-0000-00000000000b', 'Ev B', 'family', gen_random_uuid());
insert into public.household_members (household_id, user_id, slot) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 1),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000002', 2),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000003', 1);
insert into private.household_invites (household_id, code) values
  ('00000000-0000-0000-0000-00000000000b', 'ABC234');
insert into private.join_attempts (user_id, ip) values
  ('00000000-0000-0000-0000-000000000001', '192.0.2.1');

-- Okuma: Ev A üyesi
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select results_eq('select name from public.households order by 1',
  array['Ev A'], 'A üyesi yalnızca Ev A''yı görür');
select results_eq('select user_id::text from public.household_members order by 1',
  array['00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'],
  'A üyesi yalnızca Ev A''nın üyelerini görür');
select results_eq('select display_name from public.profiles order by 1',
  array['Bir', 'Iki'], 'A üyesi yalnızca kendini ve ev arkadaşını görür');
select throws_ok('select create_request_id from public.households',
  '42501', null, 'create_request_id okunamaz');

-- Okuma: Ev B üyesi
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
select results_eq('select name from public.households order by 1',
  array['Ev B'], 'B üyesi yalnızca Ev B''yi görür');
select results_eq('select display_name from public.profiles order by 1',
  array['Uc'], 'B üyesi A üyelerinin adını görmez');

-- Okuma: evi olmayan kişi
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
select is_empty('select id from public.households', 'Evsiz kişi ev görmez');
select is_empty('select id from public.household_members', 'Evsiz kişi üye görmez');
select results_eq('select display_name from public.profiles order by 1',
  array['Dort'], 'Evsiz kişi yalnızca kendini görür');

-- Kimliği olmayan authenticated isteği
set local request.jwt.claim.sub = '';
select is_empty('select id from public.households', 'Kimliksiz istek ev görmez');
select is_empty('select id from public.profiles', 'Kimliksiz istek profil görmez');

-- Kapalı tablolar: evin üyesi de doğrudan ulaşamaz
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
select throws_ok('select code from private.household_invites', '42501', null, 'Kod doğrudan okunamaz');
select throws_ok($$update private.household_invites set code = 'XYZ789'$$, '42501', null, 'Kod değiştirilemez');
select throws_ok('delete from private.household_invites', '42501', null, 'Kod silinemez');
select throws_ok(
  $$insert into private.household_invites (household_id, code)
    values ('00000000-0000-0000-0000-00000000000a', 'XYZ789')$$, '42501', null, 'Kod eklenemez');
select throws_ok('select id from private.join_attempts', '42501', null, 'Denemeler okunamaz');
select throws_ok('delete from private.join_attempts', '42501', null, 'Denemeler silinemez');
select throws_ok('insert into private.join_attempts (ip) values (null)', '42501', null, 'Deneme eklenemez');

-- Yazma: kendi evine bile yok
select throws_ok(
  $$insert into public.households (name, type, create_request_id)
    values ('Yeni', 'couple', gen_random_uuid())$$, '42501', null, 'Ev doğrudan kurulamaz');
select throws_ok($$update public.households set name = 'Yeni'$$, '42501', null, 'Ev değiştirilemez');
select throws_ok('delete from public.households', '42501', null, 'Ev doğrudan silinemez');
select throws_ok(
  $$insert into public.household_members (household_id, user_id, slot)
    values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000004', 2)$$,
  '42501', null, 'Üye doğrudan eklenemez');
select throws_ok(
  $$update public.household_members set household_id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'Üyelik başka eve taşınamaz');
select throws_ok('delete from public.household_members', '42501', null, 'Üyelik silinemez');
select throws_ok($$update public.profiles set display_name = 'Yeni'$$, '42501', null, 'Profil değiştirilemez');

-- anon hiçbir şeye ulaşamaz
set local role anon;
set local request.jwt.claim.sub = '';
select throws_ok('select id from public.profiles', '42501', null, 'anon profil okuyamaz');
select throws_ok('select id from public.households', '42501', null, 'anon ev okuyamaz');
select throws_ok('select id from public.household_members', '42501', null, 'anon üye okuyamaz');
select throws_ok('select code from private.household_invites', '42501', null, 'anon kod okuyamaz');
select throws_ok($$update public.households set name = 'Yeni'$$, '42501', null, 'anon ev değiştiremez');

-- İkinci katman: yetki yanlışlıkla verilse bile RLS tek başına korur.
-- (Yetkiler bu işlemle birlikte geri alınır.)
reset role;
grant select, insert, update, delete on public.households, public.household_members to authenticated;
grant select on private.household_invites to authenticated;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select is_empty(
  $$update public.households set name = 'Ele geçti' returning 1$$, 'RLS: ev güncellenemez');
select is_empty('delete from public.household_members returning 1', 'RLS: üyelik silinemez');
select throws_ok(
  $$insert into public.household_members (household_id, user_id, slot)
    values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000004', 2)$$,
  '42501', null, 'RLS: başka eve üye eklenemez');
select is_empty('select code from private.household_invites', 'RLS: kod görünmez');

reset role;
select results_eq('select name from public.households order by 1',
  array['Ev A', 'Ev B'], 'Denemelerden sonra evler değişmedi');

select * from finish();
rollback;
