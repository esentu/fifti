-- Görev takası (docs/specs/gorev-takasi.md, H33-H35).
-- Ev A: 1 ve 2, İstanbul. Ev B: 3, Los Angeles. Evi olmayan: 4. Oyun kapalı başlar.
-- Her bölüm "temel" noktasına döner: 4 Ocak 2027 pazartesi, A'nın görevleri yeni eklenmiş.
-- Aynı anda gelen istekler supabase/scripts/api-ve-yaris-testi.sh içinde.
begin;
create extension if not exists pgtap with schema extensions;
select plan(153);

insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       'u' || n || '@example.com', jsonb_build_object('display_name', 'Kisi' || n)
from generate_series(1, 4) n;
insert into public.households (id, name, type, create_request_id, timezone) values
  ('00000000-0000-0000-0000-00000000000a', 'Ev A', 'couple', gen_random_uuid(), 'Europe/Istanbul'),
  ('00000000-0000-0000-0000-00000000000b', 'Ev B', 'family', gen_random_uuid(), 'America/Los_Angeles');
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
create function pg_temp.sonuc(s jsonb) returns text language sql as $f$ select coalesce(s ->> 'error', 'tamam') $f$;
create function pg_temp.istek(ad text) returns uuid language sql as $f$ select md5(ad)::uuid $f$;
create function pg_temp.ev(harf text default 'a') returns uuid language sql as $f$
  select ('00000000-0000-0000-0000-00000000000' || harf)::uuid
$f$;
create function pg_temp.uye(kisi int) returns uuid language sql as $f$
  select id from public.household_members where user_id = ('00000000-0000-0000-0000-' || lpad(kisi::text, 12, '0'))::uuid
$f$;
-- sorumlu: kişi numarası, null ise "Birlikte"
create function pg_temp.ekle(ad text, zorluk text, tekrar text, gun int, sorumlu int, kisi int default 1, harf text default 'a') returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.create_task(%L, %L, %L, %L, %L, %L, %L, %L)',
    pg_temp.ev(harf), ad, zorluk, tekrar, pg_temp.istek(ad), gun, gun, pg_temp.uye(sorumlu))))
$f$;
create function pg_temp.gorev(ad text) returns uuid language sql as $f$
  select id from private.tasks where create_request_id = pg_temp.istek(ad)
$f$;
-- Verilmeyen alan aynı kalır; uygulamadaki form gibi hep kalıcı sorumluyu gönderir.
create function pg_temp.degistir(ad text, alanlar jsonb, kisi int default 1) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.update_task(%L, %L, %L, %L, %L, %L, %L)', t.id,
    coalesce(alanlar ->> 'title', t.title), coalesce(alanlar ->> 'difficulty', t.difficulty), coalesce(alanlar ->> 'repeat', t.repeat),
    coalesce((alanlar ->> 'gun')::int, t.weekday), coalesce((alanlar ->> 'gun')::int, t.month_day),
    case when alanlar ? 'sorumlu' then pg_temp.uye((alanlar ->> 'sorumlu')::int) else t.assignee_member_id end)))
  from private.tasks t where t.id = pg_temp.gorev(ad)
$f$;
create function pg_temp.sil(ad text) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(1, format('public.delete_task(%L)', pg_temp.gorev(ad))))
$f$;
create function pg_temp.yap(kisi int, ad text, kayit text, birlikte boolean default false) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.complete_task(%L, %L, %L, %L)', t.id,
    private.pending_due(t, private.household_today(t.household_id)), birlikte, pg_temp.istek(kayit))))
  from private.tasks t where t.id = pg_temp.gorev(ad)
$f$;
create function pg_temp.gerial(kisi int, kayit text) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.undo_completion(%L)',
    (select id from private.task_completions where request_id = pg_temp.istek(kayit)))))
$f$;
create function pg_temp.satir(ad text, kisi int default 1) returns jsonb language sql as $f$
  select t from jsonb_array_elements(pg_temp.cagir(kisi, 'public.get_tasks()') -> 'tasks') t where t ->> 'id' = pg_temp.gorev(ad)::text
$f$;
-- "01-07 Kisi2 takas (Kisi1) swapped": seferin günü ve sorumlusu, kalıcı sorumlu, engel.
create function pg_temp.sefer(ad text, kisi int default 1) returns text language sql as $f$
  select concat_ws(' ', substr(s #>> '{turn,day}', 6), coalesce(s #>> '{turn,assignee,display_name}', 'Birlikte'),
    case when (s #>> '{turn,swapped}')::boolean then 'takas' end,
    '(' || coalesce(s #>> '{assignee,display_name}', 'Birlikte') || ')', s #>> '{turn,swap_obstacle}')
  from pg_temp.satir(ad, kisi) s
$f$;
-- Ekranda görünen günlerle istek açar. Görev görünmüyorsa (silinmiş, başka evin) bugünü gönderir.
create function pg_temp.ac(kisi int, benim text, onun text, kayit text) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.open_swap(%L, %L, %L, %L, %L, %L, %L, %L)', pg_temp.ev(),
    pg_temp.gorev(benim), coalesce(pg_temp.satir(benim) #>> '{turn,day}', private.household_today(pg_temp.ev())::text),
    (select difficulty from private.tasks where id = pg_temp.gorev(benim)),
    pg_temp.gorev(onun), coalesce(pg_temp.satir(onun) #>> '{turn,day}', private.household_today(pg_temp.ev())::text),
    (select difficulty from private.tasks where id = pg_temp.gorev(onun)),
    pg_temp.istek(kayit))))
$f$;
create function pg_temp.takas(kayit text) returns uuid language sql as $f$
  select id from private.swap_requests where request_id = pg_temp.istek(kayit)
$f$;
-- is: accept, reject, withdraw
create function pg_temp.yanitla(kisi int, yanit text, kayit text) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.%s_swap(%L)', yanit, pg_temp.takas(kayit))))
$f$;
create function pg_temp.gordum(kisi int, kayit text) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(kisi, format('public.dismiss_swap_result(%L)', pg_temp.takas(kayit))))
$f$;
-- "1 | gelen - | giden Süpürme>Banyo 01-07 | olmayan 0"; ok: verdiği iş > alacağı iş.
-- Sonda görülmemiş sonuçlar: olmayanların sayısı, kabul edilen varsa "kabul".
create function pg_temp.takaslar(kisi int) returns text language sql as $f$
  select (s ->> 'remaining') || ' | gelen ' || l.incoming || ' | giden ' || l.outgoing || ' | olmayan '
    || jsonb_array_length(jsonb_path_query_array(s, '$.closed[*] ? (@.unseen == true && @.outcome == "failed")'))
    || case when jsonb_path_exists(s, '$.closed[*] ? (@.unseen == true && @.outcome == "accepted")') then ' kabul' else '' end
  from (select pg_temp.cagir(kisi, 'public.get_tasks()') -> 'swaps' as s) x
  cross join lateral (
    select coalesce(string_agg(w, ', ') filter (where yon = 'incoming'), '-') as incoming,
      coalesce(string_agg(w, ', ') filter (where yon = 'outgoing'), '-') as outgoing
    from (
      select yon, (e #>> '{give,title}') || '>' || (e #>> '{take,title}') || ' ' || substr(e ->> 'expires_on', 6) as w
      from (values ('incoming'), ('outgoing')) y(yon), jsonb_array_elements(s -> yon) e
    ) z
  ) l
$f$;
-- Kapanan isteğin, kişinin açısından sonucu; dönmüyorsa "yok".
create function pg_temp.kapanan(kisi int, kayit text) returns text language sql as $f$
  select coalesce((select (e ->> 'outcome') || case when (e ->> 'unseen')::boolean then ' yeni' else '' end
    from jsonb_array_elements(pg_temp.cagir(kisi, 'public.get_tasks()') #> '{swaps,closed}') e
    where e ->> 'id' = pg_temp.takas(kayit)::text), 'yok')
$f$;
create function pg_temp.haberler() returns text language plpgsql as $f$
declare s text;
begin
  select string_agg(distinct event || ' ' || right(topic, 1), ', ') into s from realtime.messages;
  delete from realtime.messages;
  return coalesce(s, 'yok');
end;
$f$;
create function pg_temp.satirlar() returns text language sql as $f$
  select (select count(*) from private.swap_requests) || ' istek ' || (select count(*) from private.swap_turns) || ' sefer'
$f$;

select pg_temp.an('2027-01-04 10:00+03');
select pg_temp.ekle('Süpürme', 'medium', 'weekly', 4, 1), pg_temp.ekle('Banyo', 'hard', 'weekly', 5, 2),
  pg_temp.ekle('Bulaşık', 'easy', 'daily', null, 1), pg_temp.ekle('Çöp', 'easy', 'daily', null, 2),
  pg_temp.ekle('Fatura', 'easy', 'monthly', 20, 1), pg_temp.ekle('Cam', 'hard', 'weekly', 1, 2),
  pg_temp.ekle('Ortak', 'easy', 'weekly', 3, null), pg_temp.ekle('Filtre', 'easy', 'as_needed', null, 1),
  pg_temp.ekle('Çiçek', 'easy', 'daily', null, 3, 3, 'b');
savepoint temel;

-- Spec örneği (H35.1) ------------------------------------------------------------------
select is(pg_temp.takaslar(1) || ' ; ' || pg_temp.sefer('Süpürme'), '2 | gelen - | giden - | olmayan 0 ; 01-07 Kisi1 (Kisi1)', 'Başlangıç: iki hak, takas yok');
delete from realtime.messages;
select is(pg_temp.ac(1, 'Süpürme', 'Banyo', 't1') || ' ' || pg_temp.haberler(), 'tamam tasks_changed 1, tasks_changed 2', 'İstek açılır, iki telefona haber gider (H34.8)');
select is(pg_temp.takaslar(1), '1 | gelen - | giden Süpürme>Banyo 01-07 | olmayan 0', 'Açan: verdiği ve alacağı iş, önce gelen gün');
select is(pg_temp.takaslar(2), '2 | gelen Banyo>Süpürme 01-07 | giden - | olmayan 0', 'Alan kendi yönünden görür; hakkı azalmaz (H33.4)');
select is(pg_temp.cagir(2, 'public.get_tasks()') #> '{swaps,incoming,0}', jsonb_build_object('id', pg_temp.takas('t1'), 'expires_on', '2027-01-07', 'expires_at', '2027-01-07T21:00:00+00:00',
  'give', jsonb_build_object('task_id', pg_temp.gorev('Banyo'), 'title', 'Banyo', 'difficulty', 'hard', 'day', '2027-01-08'),
  'take', jsonb_build_object('task_id', pg_temp.gorev('Süpürme'), 'title', 'Süpürme', 'difficulty', 'medium', 'day', '2027-01-07')), 'Kartın bilgisi');
select is(pg_temp.sefer('Süpürme') || ' ; ' || pg_temp.sefer('Banyo'), '01-07 Kisi1 (Kisi1) pending ; 01-08 Kisi2 (Kisi2) pending', 'Bekleyen istek sorumluyu değiştirmez');
savepoint acik;
select is(pg_temp.yanitla(2, 'accept', 't1') || ' ' || pg_temp.haberler(), 'tamam tasks_changed 1, tasks_changed 2', 'Kabul');
select is(pg_temp.sefer('Süpürme') || ' ; ' || pg_temp.sefer('Banyo', 2), '01-07 Kisi2 takas (Kisi1) swapped ; 01-08 Kisi1 takas (Kisi2) swapped', 'İki sefer birlikte değişir, kalıcı sorumlular aynı (H34.3)');
select is(pg_temp.takaslar(1) || ' ; ' || pg_temp.takaslar(2), '1 | gelen - | giden - | olmayan 0 kabul ; 2 | gelen - | giden - | olmayan 0', 'İstek kalkar; kabulü yalnızca gönderen görür');
savepoint sonuc;
select is(pg_temp.kapanan(1, 't1') || ' ; ' || pg_temp.kapanan(2, 't1'), 'accepted yeni ; accepted', 'Alan, isteğin kendi kabulüyle kapandığını öbür telefonundan da bilir');
delete from realtime.messages;
select is(pg_temp.gordum(2, 't1') || ' ' || pg_temp.takaslar(1), 'tamam 1 | gelen - | giden - | olmayan 0 kabul', 'Alan, kabul sonucunu kaldıramaz');
select is(pg_temp.gordum(1, 't1') || pg_temp.gordum(1, 't1') || pg_temp.yanitla(2, 'accept', 't1') || ' ' || pg_temp.kapanan(1, 't1') || ' ' || pg_temp.haberler(), 'tamamtamamtamam accepted tasks_changed 1', 'Görülen kabul hiçbir telefonda yeni sayılmaz; haber yalnızca gönderene');
rollback to sonuc;
select is(pg_temp.yanitla(2, 'accept', 't1') || ' ' || pg_temp.haberler() || ' ' || pg_temp.satirlar(), 'tamam yok 1 istek 2 sefer', 'Yinelenen kabul ikinci işlem olmaz (H34.6)');
select is(pg_temp.yanitla(2, 'reject', 't1') || ' ' || pg_temp.yanitla(1, 'withdraw', 't1'), 'swap_unavailable swap_unavailable', 'Kabul edilen takas geri alınmaz (H35.6)');
select is(pg_temp.ac(2, 'Çöp', 'Süpürme', 'x') || ' ' || pg_temp.ac(1, 'Süpürme', 'Çöp', 'x'), 'swap_unavailable swap_unavailable', 'Takaslı sefer yeniden takas edilmez');
savepoint kabul;
select pg_temp.an('2027-01-07 10:00+03');
select is(pg_temp.satir('Süpürme') ->> 'status' || ' ' || pg_temp.sefer('Süpürme'), 'due 01-07 Kisi2 takas (Kisi1) swapped', 'Günü gelince yeni sorumluda');
select pg_temp.an('2027-01-09 10:00+03');
select is(pg_temp.satir('Süpürme') ->> 'status' || ' ' || pg_temp.sefer('Süpürme'), 'overdue 01-07 Kisi2 takas (Kisi1) overdue', 'Gecikirse de onda kalır');
select is(pg_temp.yap(2, 'Süpürme', 's1') || ' ' || pg_temp.sefer('Süpürme'), 'tamam 01-14 Kisi1 (Kisi1)', 'Yapılınca sıradaki sefer eski sorumluda');
select is(pg_temp.gerial(1, 's1') || ' ' || pg_temp.sefer('Süpürme'), 'tamam 01-07 Kisi2 takas (Kisi1) overdue', 'Geri alınınca takas sürer (H35.3)');
select pg_temp.an('2027-01-13 23:59:59+03');
select is(pg_temp.sefer('Süpürme'), '01-07 Kisi2 takas (Kisi1) overdue', 'Dönemin son anı');
select pg_temp.an('2027-01-14 00:00+03');
select is(pg_temp.sefer('Süpürme') || ' ; ' || pg_temp.sefer('Banyo'), '01-14 Kisi1 (Kisi1) ; 01-08 Kisi1 takas (Kisi2) overdue', 'Yeni dönemde eski sorumlu; öbürü kendi döneminde');
select pg_temp.yap(1, 'Çöp', 'c1');
select is((select string_agg(t.title, ',') from private.swap_turns s join private.tasks t on t.id = s.task_id), 'Banyo', 'Geçmiş sefer ilk işlemde silinir');
rollback to kabul;

-- Günlük: bugünkü sefer
rollback to temel;
select is(pg_temp.ac(1, 'Bulaşık', 'Çöp', 't1') || pg_temp.yanitla(2, 'accept', 't1') || ' ' || pg_temp.sefer('Bulaşık') || ' ; ' || pg_temp.sefer('Çöp'), 'tamamtamam 01-04 Kisi2 takas (Kisi1) swapped ; 01-04 Kisi1 takas (Kisi2) swapped', 'Günlük görevde bugünkü sefer');
select is(pg_temp.yap(2, 'Bulaşık', 'b1') || ' ' || pg_temp.sefer('Bulaşık'), 'tamam 01-05 Kisi1 (Kisi1)', 'Yapılınca yarınki sefer eski sorumluda ve takas edilebilir');
select is(pg_temp.ac(1, 'Bulaşık', 'Banyo', 't2') || ' ' || pg_temp.takaslar(1), 'tamam 0 | gelen - | giden Bulaşık>Banyo 01-05 | olmayan 0 kabul', 'Yarınki sefer için istek');
select is(pg_temp.gerial(2, 'b1') || ' ' || pg_temp.sefer('Bulaşık') || ' ' || pg_temp.takaslar(2), 'tamam 01-04 Kisi2 takas (Kisi1) pending 2 | gelen Banyo>Bulaşık 01-05 | giden - | olmayan 0', 'Bugünkünü geri almak yarının isteğini etkilemez');
select is(pg_temp.yap(1, 'Bulaşık', 'b2') || pg_temp.yanitla(2, 'accept', 't2') || ' ' || pg_temp.sefer('Bulaşık'), 'tamamtamam 01-05 Kisi2 takas (Kisi1) swapped', 'Bugünkünü yapmak da etkilemez, kabul edilir');
select pg_temp.an('2027-01-05 10:00+03');
select is(pg_temp.sefer('Bulaşık') || ' ; ' || pg_temp.sefer('Çöp'), '01-05 Kisi2 takas (Kisi1) swapped ; 01-05 Kisi2 (Kisi2)', 'Ertesi gün: Çöp kalıcı sorumlusunda');
select pg_temp.an('2027-01-06 00:00+03');
select is(pg_temp.sefer('Bulaşık'), '01-06 Kisi1 (Kisi1)', 'Günlük sefer gün bitince biter');
rollback to temel;
-- Aylık ve kısa ay
select pg_temp.ekle('Ay sonu', 'easy', 'monthly', 31, 2);
select is(pg_temp.ac(1, 'Fatura', 'Ay sonu', 't1') || pg_temp.yanitla(2, 'accept', 't1') || ' ' || pg_temp.sefer('Fatura') || ' ; ' || pg_temp.sefer('Ay sonu'), 'tamamtamam 01-20 Kisi2 takas (Kisi1) swapped ; 01-31 Kisi1 takas (Kisi2) swapped', 'Aylık görevler');
select pg_temp.an('2027-02-27 10:00+03');
select is(pg_temp.sefer('Ay sonu'), '01-31 Kisi1 takas (Kisi2) overdue', 'Aylık gecikme de onda kalır');
select is(pg_temp.gordum(1, 't1') || pg_temp.yap(2, 'Çöp', 'c1') || ' ' || pg_temp.satirlar(), 'tamamtamam 0 istek 1 sefer', 'Eski istek silinse de süren sefer kalır');
select pg_temp.an('2027-02-28 10:00+03');
select is(pg_temp.sefer('Ay sonu') || ' ; ' || pg_temp.sefer('Fatura'), '02-28 Kisi2 (Kisi2) ; 02-20 Kisi1 (Kisi1) overdue', 'Kısa ayın son gününde eski sorumlu');
rollback to temel;

-- H33.1, H33.2: takasa girmeyenler --------------------------------------------------------
select is(pg_temp.sefer(ad), beklenen, 'Engel: ' || ad) from (values
  ('Ortak', '01-06 Birlikte (Birlikte) together'), ('Filtre', 'Kisi1 (Kisi1) as_needed'), ('Fatura', '01-20 Kisi1 (Kisi1)')) v(ad, beklenen);
select is(pg_temp.ac(1, b, o, 'x'), 'swap_unavailable', 'Açılmaz: ' || b || ' > ' || o) from (values
  ('Ortak', 'Banyo'), ('Filtre', 'Banyo'), ('Banyo', 'Süpürme'), ('Süpürme', 'Bulaşık'), ('Süpürme', 'Süpürme'), ('Süpürme', 'Ortak'), ('Süpürme', 'Çiçek'), ('Çiçek', 'Banyo')) v(b, o);
select is(pg_temp.sonuc(pg_temp.cagir(1, format('public.open_swap(%L, %L, %L, %L, %L, %L, %L, gen_random_uuid())', pg_temp.ev(), pg_temp.gorev('Süpürme'), g1, z1, pg_temp.gorev('Banyo'), g2, z2))),
  'swap_unavailable', concat_ws(' ', 'Ekrandaki eskimiş:', g1, z1, g2, z2)) from (values
  ('2027-01-06', 'medium', '2027-01-08', 'hard'), ('2027-01-14', 'medium', '2027-01-08', 'hard'), ('2027-01-07', 'medium', '2027-01-15', 'hard'),
  ('2027-01-07', 'easy', '2027-01-08', 'hard'), ('2027-01-07', 'medium', '2027-01-08', 'easy')) v(g1, z1, g2, z2);
select is(pg_temp.sil('Banyo') || ' ' || pg_temp.ac(1, 'Süpürme', 'Banyo', 'x'), 'tamam swap_unavailable', 'Silinmiş görev');
select is(pg_temp.sonuc(pg_temp.cagir(1, c)), 'invalid_input', 'Eksik girdi') from unnest(array[
  format('public.open_swap(%L, null, null, null, null, null, null, gen_random_uuid())', pg_temp.ev()),
  format('public.open_swap(%L, gen_random_uuid(), current_date, null, gen_random_uuid(), current_date, null, gen_random_uuid())', pg_temp.ev()),
  format('public.open_swap(%L, gen_random_uuid(), current_date, $$easy$$, gen_random_uuid(), current_date, $$easy$$, null)', pg_temp.ev())]) c;
select is(pg_temp.takaslar(1) || ' ' || pg_temp.satirlar(), '2 | gelen - | giden - | olmayan 0 0 istek 0 sefer', 'Oluşmayan istek sayılmaz (H33.4)');
select pg_temp.an('2027-01-05 10:00+03');
select is(pg_temp.sefer('Cam') || ' ' || pg_temp.ac(1, 'Süpürme', 'Cam', 'x'), '01-04 Kisi2 (Kisi2) overdue swap_unavailable', 'Gecikmiş iş takas edilmez');
rollback to temel;

-- H33.4, H33.5: haftada iki istek --------------------------------------------------------------
select is(pg_temp.ac(1, 'Süpürme', 'Banyo', 't1') || pg_temp.ac(1, 'Süpürme', 'Banyo', 't1') || ' ' || pg_temp.takaslar(1), 'tamamtamam 1 | gelen - | giden Süpürme>Banyo 01-07 | olmayan 0', 'Yinelenen açma tek istek');
select is(pg_temp.yanitla(1, 'withdraw', 't1') || ' ' || pg_temp.takaslar(1) || ' ' || pg_temp.takaslar(2), 'tamam 1 | gelen - | giden - | olmayan 0 2 | gelen - | giden - | olmayan 0', 'Geri çekme: hak dönmez, sonuç yazmaz');
select is(pg_temp.kapanan(1, 't1') || ' ; ' || pg_temp.kapanan(2, 't1'), 'withdrawn ; yok', 'Açan geri çektiğini, alan kendi yanıtı olmadığını bilir');
select is(pg_temp.yanitla(1, 'withdraw', 't1') || ' ' || pg_temp.yanitla(2, 'accept', 't1') || ' ' || pg_temp.yanitla(2, 'reject', 't1'), 'tamam swap_unavailable swap_unavailable', 'Yinelenen geri çekme; geç yanıt E18');
select is(pg_temp.ac(1, 'Süpürme', 'Banyo', 't1') || ' ' || pg_temp.takaslar(1), 'tamam 1 | gelen - | giden - | olmayan 0', 'Kapanmış isteğin yinelenmesi yenisini açmaz');
select is(pg_temp.ac(1, 'Süpürme', 'Banyo', 't2') || pg_temp.yanitla(2, 'reject', 't2') || ' ' || pg_temp.ac(1, 'Süpürme', 'Banyo', 't3') || ' ' || pg_temp.takaslar(1), 'tamamtamam swap_limit 0 | gelen - | giden - | olmayan 1', 'Üçüncü istek E17');
select is(pg_temp.ac(1, 'Süpürme', 'Banyo', 't2') || ' ' || pg_temp.ac(2, 'Çöp', 'Bulaşık', 'e1') || ' ' || pg_temp.takaslar(2), 'tamam tamam 1 | gelen - | giden Çöp>Bulaşık 01-04 | olmayan 0', 'Hak dolunca yineleme çalışır; eşin hakkı ayrıdır');
savepoint dolu;
-- Ayrılıp dönme: kişi 1
select is(pg_temp.sonuc(pg_temp.cagir(1, format('public.leave_household(%L)', pg_temp.uye(1)))), 'tamam', 'Açan ayrılır');
select is(pg_temp.takaslar(2), '1 | gelen - | giden - | olmayan 0', 'Kalanın isteği düşer, yeni sonuç sayılmaz');
insert into public.household_members (household_id, user_id, slot) values (pg_temp.ev(), '00000000-0000-0000-0000-000000000001', 1);
select pg_temp.degistir('Süpürme', '{"sorumlu": 1}');
select is(pg_temp.takaslar(1) || ' ' || pg_temp.ac(1, 'Süpürme', 'Banyo', 't4'), '0 | gelen - | giden - | olmayan 0 swap_limit', 'Dönünce sayı sıfırlanmaz, eski sonuç gösterilmez (H33.5)');
rollback to dolu;
-- Hafta sınırı, evin saat dilimiyle
select pg_temp.an('2027-01-10 23:59:59+03');
select is(pg_temp.ac(1, 'Bulaşık', 'Çöp', 't3'), 'swap_limit', 'Pazar son an');
select pg_temp.an('2027-01-11 00:00+03');
select is(pg_temp.ac(1, 'Bulaşık', 'Çöp', 't3') || ' ' || pg_temp.takaslar(1), 'tamam 1 | gelen - | giden Bulaşık>Çöp 01-11 | olmayan 1', 'Pazartesi yenilenir');
rollback to temel;
select pg_temp.an('2027-01-10 23:59:59+03');
select pg_temp.ac(1, 'Süpürme', 'Banyo', 'x'), pg_temp.ac(1, 'Bulaşık', 'Çöp', 't1');
select pg_temp.an('2027-01-11 00:00:01+03');
select is(pg_temp.ac(1, 'Bulaşık', 'Çöp', 't1') || ' ' || pg_temp.takaslar(1), 'tamam 2 | gelen - | giden - | olmayan 1', 'Pazar açılanın pazartesi yinelenmesi yeni istek açmaz');
rollback to temel;

-- H34.4, H34.5: ret, düşme ve sonuç ---------------------------------------------------------------
select pg_temp.ac(1, 'Süpürme', 'Banyo', 't1');
delete from realtime.messages;
select is(pg_temp.yanitla(2, 'reject', 't1') || ' ' || pg_temp.haberler() || ' ' || pg_temp.sefer('Süpürme'), 'tamam tasks_changed 1, tasks_changed 2 01-07 Kisi1 (Kisi1)', 'Ret görevleri değiştirmez');
select is(pg_temp.takaslar(1) || ' ; ' || pg_temp.takaslar(2), '1 | gelen - | giden - | olmayan 1 ; 2 | gelen - | giden - | olmayan 0', 'Sonuç yalnızca gönderene');
select is(pg_temp.kapanan(1, 't1') || ' ; ' || pg_temp.kapanan(2, 't1') || ' ; ' || pg_temp.kapanan(3, 't1'), 'failed yeni ; declined ; yok', 'Gönderen reddi bilmez, alan kendi reddini bilir');
select is(pg_temp.cagir(1, 'public.get_tasks()') #> '{swaps,closed}', jsonb_build_array(jsonb_build_object('id', pg_temp.takas('t1'), 'outcome', 'failed', 'unseen', true)), 'Sonuçta yalnızca isteğin kimliği var: neden ve kişi yok');
select is(pg_temp.yanitla(2, 'reject', 't1') || pg_temp.gordum(2, 't1') || pg_temp.gordum(3, 't1') || ' ' || pg_temp.takaslar(1), 'tamamtamamtamam 1 | gelen - | giden - | olmayan 1', 'Başkası sonucu kaldıramaz');
select is(pg_temp.gordum(1, 't1') || pg_temp.gordum(1, 't1') || ' ' || pg_temp.yanitla(2, 'reject', 't1') || ' ' || pg_temp.takaslar(1) || ' ' || pg_temp.haberler(), 'tamamtamam tamam 1 | gelen - | giden - | olmayan 0 tasks_changed 1', 'Görülünce bir daha gelmez, yinelenen ret geri getirmez');
rollback to temel;
select pg_temp.ac(1, 'Bulaşık', 'Banyo', 't1');
select pg_temp.an('2027-01-04 23:59:59+03');
select is(pg_temp.takaslar(2), '2 | gelen Banyo>Bulaşık 01-04 | giden - | olmayan 0', 'Gece yarısından önce yanıtlanabilir');
savepoint gece;
select is(pg_temp.yanitla(2, 'accept', 't1'), 'tamam', 'Son anda kabul');
rollback to gece;
select pg_temp.an('2027-01-05 00:00+03');
select is(pg_temp.takaslar(1) || ' ; ' || pg_temp.takaslar(2), '1 | gelen - | giden - | olmayan 1 ; 2 | gelen - | giden - | olmayan 0', 'Önce gelen gün bitince düşer (H34.5)');
select is(pg_temp.kapanan(1, 't1') || ' ; ' || pg_temp.kapanan(2, 't1'), 'failed yeni ; yok', 'Düşme gönderene ret gibi döner');
select is(pg_temp.sefer('Banyo') || ' ; ' || pg_temp.sefer('Bulaşık') || ' ' || (select status from private.swap_requests), '01-08 Kisi2 (Kisi2) ; 01-05 Kisi1 (Kisi1) open', 'Görevler serbest; okuma yazmaz');
select is(pg_temp.yanitla(2, y, 't1'), 'swap_unavailable', 'Düşene ' || y) from unnest(array['accept', 'reject']) y;
select is(pg_temp.yanitla(1, 'withdraw', 't1') || ' ' || pg_temp.takaslar(1) || ' ' || pg_temp.satirlar(), 'swap_unavailable 1 | gelen - | giden - | olmayan 1 1 istek 0 sefer', 'Geri çekme de; içerik silinir, sonuç kalır');
rollback to gece;
select pg_temp.an('2027-01-05 00:00+03');
select is(pg_temp.ac(1, 'Bulaşık', 'Banyo', 't2') || pg_temp.yanitla(2, 'accept', 't2') || ' ' || pg_temp.sefer('Banyo'), 'tamamtamam 01-08 Kisi1 takas (Kisi2) swapped', 'Düşen istekteki sefer yeniden takas edilir');
rollback to gece;
select pg_temp.an('2027-01-05 00:00+03');
select is(pg_temp.gordum(1, 't1') || ' ' || pg_temp.takaslar(1), 'tamam 1 | gelen - | giden - | olmayan 0', 'Satırı daha kapanmamış sonuç da kaldırılır');
rollback to temel;
-- Saat dilimi: gün ve hafta İstanbul'a değil evin kendisine göre
insert into public.household_members (household_id, user_id, slot) values (pg_temp.ev('b'), '00000000-0000-0000-0000-000000000004', 2);
select pg_temp.an('2027-01-10 12:00-08');
select pg_temp.ekle('Kedi', 'easy', 'daily', null, 4, 3, 'b');
create function pg_temp.bde(kayit text, gun text) returns text language sql as $f$
  select pg_temp.sonuc(pg_temp.cagir(3, format('public.open_swap(%L, %L, %L, %L, %L, %L, %L, %L)', pg_temp.ev('b'), pg_temp.gorev('Çiçek'), gun, 'easy', pg_temp.gorev('Kedi'), gun, 'easy', pg_temp.istek(kayit))))
$f$;
select is(pg_temp.bde('b1', '2027-01-10'), 'tamam', 'B''de pazar');
select pg_temp.an('2027-01-10 23:59:59-08');
select is(pg_temp.takaslar(4) || ' ' || (pg_temp.cagir(4, 'public.get_tasks()') #>> '{swaps,incoming,0,expires_at}'), '2 | gelen Kedi>Çiçek 01-10 | giden - | olmayan 0 2027-01-11T08:00:00+00:00', 'B''nin gece yarısına kadar durur');
select pg_temp.an('2027-01-11 00:00-08');
select is(pg_temp.takaslar(3) || ' ' || pg_temp.bde('b2', '2027-01-11'), '2 | gelen - | giden - | olmayan 1 tamam', 'B''nin pazartesisinde düşer ve hak yenilenir');
rollback to temel;

-- H35.4: görev değişirse -----------------------------------------------------------------------------
create function pg_temp.olay(ad text) returns text language sql as $f$
  select case ad
    when 'kendi silinir' then pg_temp.sil('Süpürme') when 'karşıdaki silinir' then pg_temp.sil('Banyo')
    when 'sorumlu' then pg_temp.degistir('Süpürme', '{"sorumlu": 2}', 2) when 'birlikte' then pg_temp.degistir('Banyo', '{"sorumlu": null}')
    when 'tekrar' then pg_temp.degistir('Süpürme', '{"repeat": "daily"}') when 'gün' then pg_temp.degistir('Banyo', '{"gun": 6}')
    when 'zorluk' then pg_temp.degistir('Banyo', '{"difficulty": "easy"}') when 'başlık' then pg_temp.degistir('Banyo', '{"title": "Lavabo"}')
    when 'başka görev' then pg_temp.degistir('Çöp', '{"difficulty": "hard"}') end
$f$;
select pg_temp.ac(1, 'Süpürme', 'Banyo', 't1');
savepoint bekleyen;
select is(pg_temp.olay('kendi silinir') || ' ' || pg_temp.takaslar(1) || ' ' || pg_temp.sefer('Banyo') || ' ' || pg_temp.yanitla(2, 'accept', 't1'), 'tamam 1 | gelen - | giden - | olmayan 1 01-08 Kisi2 (Kisi2) swap_unavailable', 'Bekleyen düşer: kendi silinir');
rollback to bekleyen;
select is(pg_temp.olay('karşıdaki silinir') || ' ' || pg_temp.takaslar(1) || ' ' || pg_temp.sefer('Süpürme'), 'tamam 1 | gelen - | giden - | olmayan 1 01-07 Kisi1 (Kisi1)', 'Bekleyen düşer: karşıdaki silinir');
rollback to bekleyen;
select is(pg_temp.olay('sorumlu') || ' ' || pg_temp.takaslar(1), 'tamam 1 | gelen - | giden - | olmayan 1', 'Bekleyen düşer: sorumlu');
rollback to bekleyen;
select is(pg_temp.olay('birlikte') || ' ' || pg_temp.takaslar(1), 'tamam 1 | gelen - | giden - | olmayan 1', 'Bekleyen düşer: birlikte');
rollback to bekleyen;
select is(pg_temp.olay('tekrar') || ' ' || pg_temp.takaslar(1), 'tamam 1 | gelen - | giden - | olmayan 1', 'Bekleyen düşer: tekrar');
rollback to bekleyen;
select is(pg_temp.olay('gün') || ' ' || pg_temp.takaslar(1), 'tamam 1 | gelen - | giden - | olmayan 1', 'Bekleyen düşer: gün');
rollback to bekleyen;
select is(pg_temp.olay('zorluk') || ' ' || pg_temp.takaslar(1) || ' ' || pg_temp.yanitla(2, 'accept', 't1'), 'tamam 1 | gelen - | giden - | olmayan 1 swap_unavailable', 'Bekleyen düşer: zorluk');
rollback to bekleyen;
select is(pg_temp.olay('başlık') || pg_temp.olay('başka görev') || ' ' || pg_temp.takaslar(1), 'tamamtamam 1 | gelen - | giden Süpürme>Lavabo 01-07 | olmayan 0', 'Başlık değişince sürer, yeni başlık görünür');
rollback to bekleyen;
select is(pg_temp.degistir('Banyo', '{"difficulty": "yok"}') || ' ' || pg_temp.takaslar(1), 'invalid_input 1 | gelen - | giden Süpürme>Banyo 01-07 | olmayan 0', 'Reddedilen düzenleme isteği düşürmez');
-- Tamamlama: önerilen sefer, kim yaparsa yapsın
select pg_temp.an('2027-01-07 10:00+03');
savepoint persembe;
select is(pg_temp.yap(k, 'Süpürme', 's1') || ' ' || pg_temp.takaslar(1) || ' ' || pg_temp.gerial(1, 's1') || ' ' || pg_temp.takaslar(1), 'tamam 1 | gelen - | giden - | olmayan 1 tamam 1 | gelen - | giden - | olmayan 1', 'Tamamlama düşürür, geri alma diriltmez') from (values (1)) v(k);
rollback to persembe;
select is(pg_temp.yap(2, 'Süpürme', 's1', true) || ' ' || pg_temp.takaslar(2), 'tamam 2 | gelen - | giden - | olmayan 0', 'Birlikte tamamlama da');
rollback to bekleyen;
-- Kabul edilmiş takas
select pg_temp.yanitla(2, 'accept', 't1');
savepoint kabul;
select is(pg_temp.olay('kendi silinir') || ' ' || pg_temp.sefer('Banyo') || ' ' || pg_temp.takaslar(1), 'tamam 01-08 Kisi1 takas (Kisi2) swapped 1 | gelen - | giden - | olmayan 0 kabul', 'Silinen görevinki biter, öbürü sürer');
rollback to kabul;
select is(pg_temp.olay('sorumlu') || ' ' || pg_temp.sefer('Süpürme') || ' ; ' || pg_temp.sefer('Banyo'), 'tamam 01-07 Kisi2 (Kisi2) ; 01-08 Kisi1 takas (Kisi2) swapped', 'Sorumlusu değişen: son düzenleme geçerli');
rollback to kabul;
select is(pg_temp.olay('tekrar') || ' ' || pg_temp.sefer('Süpürme') || ' ; ' || pg_temp.sefer('Banyo'), 'tamam 01-04 Kisi1 (Kisi1) ; 01-08 Kisi1 takas (Kisi2) swapped', 'Tekrarı değişen');
rollback to kabul;
select is(pg_temp.olay('gün') || ' ' || pg_temp.sefer('Süpürme') || ' ; ' || pg_temp.sefer('Banyo'), 'tamam 01-07 Kisi2 takas (Kisi1) swapped ; 01-09 Kisi2 (Kisi2)', 'Günü değişen');
select is(pg_temp.degistir('Banyo', '{"gun": 5}') || ' ' || pg_temp.sefer('Banyo'), 'tamam 01-08 Kisi2 (Kisi2)', 'Eski güne dönmek takası geri getirmez');
rollback to kabul;
select is(pg_temp.olay('zorluk') || pg_temp.olay('başlık') || ' ' || pg_temp.sefer('Banyo') || ' ' || (pg_temp.satir('Banyo') ->> 'difficulty'), 'tamamtamam 01-08 Kisi1 takas (Kisi2) swapped easy', 'Zorluk ve başlıkta takas sürer');
select pg_temp.an('2027-01-15 10:00+03');
select is(pg_temp.sefer('Banyo'), '01-15 Kisi2 (Kisi2)', 'Başlığı düzenlemek takası kalıcı yapmaz');
rollback to temel;

-- H35.2, H33.8: puan, hedef, sağlık ve oyun ayarı -------------------------------------------------------
select pg_temp.cagir(1, format('public.set_game_enabled(%L, true, gen_random_uuid())', pg_temp.ev()));
select pg_temp.an('2027-01-11 10:00+03');
create temp table hafta as select pg_temp.cagir(1, 'public.get_home_week()') h;
select is(pg_temp.ac(1, 'Bulaşık', 'Cam', 't1') || pg_temp.yanitla(2, 'accept', 't1'), 'tamamtamam', 'Kolay iş zor işle değişir (H33.1)');
select is(pg_temp.cagir(1, 'public.get_home_week()'), h, 'Takas puanı, hedefi ve sağlığı değiştirmez') from hafta;
select is((select week_start::text from private.weeks where household_id = pg_temp.ev()), '2027-01-04', 'Takas haftanın planını yazmaz');
select pg_temp.yap(1, 'Cam', 'c1');
select is((select string_agg(right(user_id::text, 1) || '=' || points, ',') from private.point_events where household_id = pg_temp.ev()), '1=20', 'Puan işi yapana, işin zorluğuyla');
select pg_temp.cagir(1, format('public.set_game_enabled(%L, false, gen_random_uuid())', pg_temp.ev()));
select is(pg_temp.sefer('Bulaşık') || ' ' || pg_temp.ac(2, 'Çöp', 'Fatura', 't2'), '01-11 Kisi2 takas (Kisi1) swapped tamam', 'Ayar değişince takas sürer; kapalıyken de açılır');
select is(pg_temp.cagir(1, format('public.set_game_enabled(%L, true, gen_random_uuid())', pg_temp.ev())) ->> 'ok' || ' ' || pg_temp.takaslar(1), 'true 1 | gelen Fatura>Çöp 01-11 | giden - | olmayan 0 kabul', 'Bekleyen istek de sürer');
rollback to temel;

-- H34.7: aynı görevler için karşılıklı istek ----------------------------------------------------------------
select is(pg_temp.ac(1, 'Süpürme', 'Banyo', 't1') || ' ' || pg_temp.ac(2, 'Banyo', 'Süpürme', 'e1') || ' ' || pg_temp.takaslar(2), 'tamam swap_unavailable 2 | gelen Banyo>Süpürme 01-07 | giden - | olmayan 0', 'İkincisi E18 alır, hakkı azalmaz, geleni görür');
select is(pg_temp.ac(2, 'Çöp', 'Bulaşık', 'e2') || ' ' || pg_temp.takaslar(1), 'tamam 1 | gelen Bulaşık>Çöp 01-04 | giden Süpürme>Banyo 01-07 | olmayan 0', 'Başka görevler için karşılıklı iki istek birlikte durur');
-- H35.8: kim yanıtlayabilir
select is(pg_temp.yanitla(1, 'accept', 't1') || ' ' || pg_temp.yanitla(1, 'reject', 't1') || ' ' || pg_temp.yanitla(2, 'withdraw', 't1'), 'not_allowed not_allowed not_allowed', 'Açan yanıtlayamaz, alan geri çekemez');
select is(pg_temp.yanitla(3, y, 't1') || ' ' || pg_temp.yanitla(4, y, 't1') || ' ' || pg_temp.sonuc(pg_temp.cagir(3, format('public.%s_swap(gen_random_uuid())', y))), 'swap_unavailable no_household swap_unavailable', 'Başka evin isteği, olmayan istekle aynı: ' || y) from unnest(array['accept', 'reject', 'withdraw']) y;
select is(pg_temp.ac(3, 'Süpürme', 'Banyo', 'x') || ' ' || pg_temp.ac(4, 'Süpürme', 'Banyo', 'x') || ' ' || pg_temp.gordum(4, 't1'), 'not_member not_member tamam', 'Başka evde açılmaz');
select is(pg_temp.takaslar(3), '2 | gelen - | giden - | olmayan 0', 'B hiçbir takas görmez');
select is(pg_temp.takaslar(2), '1 | gelen Banyo>Süpürme 01-07 | giden Çöp>Bulaşık 01-04 | olmayan 0', 'İstekler yerinde');
-- H33.7: tek üye
select is(pg_temp.sonuc(pg_temp.cagir(3, format('public.open_swap(%L, %L, %L, %L, %L, %L, %L, gen_random_uuid())', pg_temp.ev('b'), pg_temp.gorev('Çiçek'), '2027-01-03', 'easy', pg_temp.gorev('Çiçek'), '2027-01-03', 'easy'))), 'member_left', 'Tek üyeli evde takas yok');
rollback to temel;

-- H35.7: ayrılma, hesap ve ev silme ------------------------------------------------------------------------------
select pg_temp.ac(1, 'Süpürme', 'Banyo', 't1'), pg_temp.yanitla(2, 'accept', 't1'), pg_temp.ac(1, 'Bulaşık', 'Çöp', 't2');
savepoint iki;
delete from realtime.messages;
select is(pg_temp.sonuc(pg_temp.cagir(2, format('public.leave_household(%L)', pg_temp.uye(2)))) || ' ' || pg_temp.haberler(), 'tamam household_changed 1, household_changed 2, tasks_changed 1', 'Ayrılma');
select is(pg_temp.sefer('Süpürme') || ' ; ' || pg_temp.sefer('Banyo') || ' ; ' || pg_temp.takaslar(1) || ' ' || pg_temp.kapanan(1, 't2'), '01-07 Kisi1 (Kisi1) ; 01-08 Birlikte (Birlikte) together ; 0 | gelen - | giden - | olmayan 0 failed', 'Kalanınkiler kendisinde, ayrılanınkiler Birlikte; düşen istek yeni sonuç sayılmaz');
insert into public.household_members (household_id, user_id, slot) values (pg_temp.ev(), '00000000-0000-0000-0000-000000000002', 2);
select is(pg_temp.takaslar(2) || ' ' || pg_temp.yanitla(2, 'accept', 't2') || ' ' || pg_temp.sefer('Süpürme'), '2 | gelen - | giden - | olmayan 0 swap_unavailable 01-07 Kisi1 (Kisi1)', 'Dönünce istek ve takas dirilmez');
rollback to iki;
select pg_temp.cagir(1, format('public.leave_household(%L)', pg_temp.uye(1)));
select is(pg_temp.sefer('Banyo', 2) || ' ; ' || pg_temp.takaslar(2) || ' ' || pg_temp.satirlar(), '01-08 Kisi2 (Kisi2) ; 2 | gelen - | giden - | olmayan 0 2 istek 0 sefer', 'Açan ayrılınca da; yalnızca sayısı kalır');
insert into public.household_members (household_id, user_id, slot) values (pg_temp.ev(), '00000000-0000-0000-0000-000000000004', 1);
select is(pg_temp.takaslar(4), '2 | gelen - | giden - | olmayan 0', 'Yeni gelen iki hakla başlar, eskiyi görmez');
select is(pg_temp.kapanan(4, 't1') || ' ' || pg_temp.kapanan(2, 't1'), 'yok yok', 'Kalkan takas kabul edilmiş diye dönmez');
rollback to iki;
delete from auth.users where id = '00000000-0000-0000-0000-000000000001';
select is(pg_temp.sefer('Banyo', 2) || ' ' || pg_temp.satirlar(), '01-08 Kisi2 (Kisi2) 0 istek 0 sefer', 'Açanın hesabı silinince istekleri de silinir');
select is(pg_temp.sonuc(pg_temp.cagir(2, format('public.delete_household(%L)', pg_temp.ev()))), 'tamam', 'Ev silinir');
rollback to iki;
delete from auth.users where id = '00000000-0000-0000-0000-000000000002';
select is(pg_temp.sefer('Süpürme') || ' ; ' || pg_temp.takaslar(1), '01-07 Kisi1 (Kisi1) ; 0 | gelen - | giden - | olmayan 0', 'Alanın hesabı silinir');
select is(pg_temp.sonuc(pg_temp.cagir(1, format('public.delete_household(%L)', pg_temp.ev()))) || ' ' || pg_temp.satirlar(), 'tamam 0 istek 0 sefer', 'Ev silinince takas kaydı kalmaz');
rollback to iki;
-- Gerektiği kadar tutma: bu ve geçen haftanın istekleri, görülmemiş sonuç
select pg_temp.yanitla(2, 'reject', 't2'), pg_temp.gordum(1, 't1');
select pg_temp.an('2027-01-17 10:00+03');
select is(pg_temp.yap(2, 'Çöp', 'c1') || ' ' || pg_temp.satirlar(), 'tamam 2 istek 0 sefer', 'Geçen haftanın istekleri yineleme için durur');
select pg_temp.an('2027-01-18 10:00+03');
select is(pg_temp.yap(2, 'Çöp', 'c2') || ' ' || pg_temp.satirlar() || ' ' || pg_temp.takaslar(1), 'tamam 1 istek 0 sefer 2 | gelen - | giden - | olmayan 1', 'Sonraki hafta silinir, görülmemiş sonuç kalır');
select is(pg_temp.gordum(1, 't2') || pg_temp.yap(1, 'Bulaşık', 'b1') || ' ' || pg_temp.satirlar(), 'tamamtamam 0 istek 0 sefer', 'Görülünce o da silinir');
rollback to temel;

-- Haber veri taşımaz, gitmese de işlem tamamlanır ------------------------------------------------------------------
delete from realtime.messages;
select pg_temp.ac(1, 'Süpürme', 'Banyo', 't1');
select ok((select bool_and(payload - 'id' = '{}' and private) from realtime.messages), 'Haber görev adı taşımaz');
create function pg_temp.reddet() returns trigger language plpgsql as 'begin raise exception ''kapalı''; end';
create trigger reddet before insert on realtime.messages for each row execute function pg_temp.reddet();
select is(pg_temp.yanitla(2, 'accept', 't1') || ' ' || pg_temp.sefer('Süpürme'), 'tamam 01-07 Kisi2 takas (Kisi1) swapped', 'Haber gitmese de kabul');
rollback to temel;

-- Yetkiler ve kısıtlar ------------------------------------------------------------------------------------------------
select pg_temp.ac(1, 'Süpürme', 'Banyo', 't1');
select throws_ok(format('insert into private.swap_turns (household_id, task_id, day, assignee_member_id) values (%L, %L, %L, %L)',
  pg_temp.ev(), pg_temp.gorev('Süpürme'), '2027-01-07', pg_temp.uye(1)), '23505', null, 'Aynı sefer iki takasta olamaz');
select throws_ok(format('insert into private.swap_turns (household_id, task_id, day, assignee_member_id) values (%L, %L, %L, %L)',
  pg_temp.ev(), pg_temp.gorev('Çöp'), '2027-01-07', pg_temp.uye(3)), '23503', null, 'Sefer yalnızca evin üyesine verilir');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select throws_ok(c, '42501', null, 'Üyeye kapalı: ' || c) from unnest(array[
  'select 1 from private.swap_requests', 'select 1 from private.swap_turns', 'select private.answer_swap(null, null)',
  'select private.close_swap(null, null)', 'select private.settle_swaps(null)', 'select private.swaps_json(null, null)',
  'select private.task_list_json(null, null)']) c;
set local role anon;
select throws_ok('select public.' || c, '42501', null, 'anon: ' || c) from unnest(array[
  'open_swap(null, null, null, null, null, null, null, null)', 'accept_swap(null)', 'reject_swap(null)', 'withdraw_swap(null)', 'dismiss_swap_result(null)']) c;
reset role;
select throws_ok(format('select pg_temp.cagir(99, %L)', c), '42501', 'Hesap bulunamadı', 'Hesapsız: ' || c) from unnest(array[
  'public.open_swap(null, null, null, null, null, null, null, null)', 'public.accept_swap(null)', 'public.dismiss_swap_result(null)']) c;
reset role;

select * from finish();
rollback;
