-- Ev fonksiyonları (#6): ev bilgisi, kurma, kod yenileme, katılma ve silme.
-- Sözleşme: docs/api/ev-fonksiyonlari.md
--
-- public fonksiyonlar yalnızca private'takileri çağırır; asıl iş orada yapılır.
-- Beklenen hatalar exception değil {"ok": false, "error": "..."} olarak döner:
-- exception bütün işlemi, dolayısıyla deneme kaydını da geri alırdı.
--
-- Kilit sırası her yerde aynıdır: kişi (profiles) -> IP -> ev (households).
-- Hesap silme de önce profili, sonra evi kilitler. Kilitten sonraki her sorgu
-- güncel veriyi görür (read committed), bu yüzden durum kilitten sonra okunur.


-- Yardımcılar ------------------------------------------------------------------

-- Kenar boşluklarını atar; liste ad kısıtlarındakiyle aynıdır.
create function private.trim_text(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    p_text,
    '^[\s\u00a0\u200b\u2060\u3000\ufeff]+|[\s\u00a0\u200b\u2060\u3000\ufeff]+$',
    '',
    'g'
  )
$$;

-- upper() yerine translate(): sonuç sunucunun dil ayarına bağlı olmasın.
create function private.normalize_invite_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(
    private.trim_text(p_code),
    'abcdefghijklmnopqrstuvwxyz',
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  )
$$;

-- gen_random_uuid() kriptografik rastgeledir. İlk 6 baytı tamamen rastgele
-- (sürüm ve varyant bitleri 6. ve 8. baytta), 256 da 32'nin katı olduğu için
-- her karakterin olasılığı eşittir.
create function private.generate_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(
    substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', (get_byte(r.bytes, i) & 31) + 1, 1),
    '' order by i
  )
  from (select uuid_send(gen_random_uuid()) as bytes) r
  cross join generate_series(0, 5) i
$$;

-- Eve yeni kod ve yeni 7 günlük süre verir; eski kodun üzerine yazar.
create function private.issue_invite_code(p_household_id uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  for i in 1..10 loop
    begin
      insert into private.household_invites as v (household_id, code, created_at, expires_at, used_at)
      values (p_household_id, private.generate_invite_code(), now(), now() + interval '7 days', null)
      on conflict (household_id) do update
      set code = excluded.code,
          created_at = excluded.created_at,
          expires_at = excluded.expires_at,
          used_at = null;
      return;
    exception when unique_violation then
      -- Kod başka bir evde var; yenisi denenir.
      null;
    end;
  end loop;
  raise exception 'Davet kodu üretilemedi';
end;
$$;

-- Çağıranın profilini kilitler; aynı kişinin istekleri sıraya girer.
-- Hesabı silinmiş ama oturum belgesi hâlâ geçerli olan kişi burada durur.
create function private.lock_caller()
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  select p.id into v_user_id
  from public.profiles p
  where p.id = (select auth.uid())
  for update;
  if not found then
    raise exception 'Hesap bulunamadı' using errcode = '42501';
  end if;
  return v_user_id;
end;
$$;

create function private.invite_json(p_household_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'code', v.code,
    'expires_at', v.expires_at,
    'status', case
      when v.used_at is not null then 'used'
      when v.expires_at <= now() then 'expired'
      else 'active'
    end
  )
  from private.household_invites v
  where v.household_id = p_household_id
$$;

-- Kişinin evi; evi yoksa household null olur. Ev doluysa kod dönmez.
create function private.household_result(p_user_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('ok', true, 'household', (
    select jsonb_build_object(
      'id', h.id,
      'name', h.name,
      'type', h.type,
      'members', m.members,
      'invite', case when m.member_count = 1 then private.invite_json(h.id) end
    )
    from public.household_members me
    join public.households h on h.id = me.household_id
    cross join lateral (
      select
        count(*) as member_count,
        jsonb_agg(jsonb_build_object(
          'member_id', hm.id,
          'display_name', p.display_name,
          'is_me', hm.user_id = p_user_id
        ) order by hm.slot) as members
      from public.household_members hm
      join public.profiles p on p.id = hm.user_id
      where hm.household_id = h.id
    ) m
    where me.user_id = p_user_id
  ))
$$;


-- Deneme sınırı ----------------------------------------------------------------

-- cf-connecting-ip'yi Cloudflare yazar. x-forwarded-for bilerek kullanılmaz:
-- istemcinin gönderdiği sahte değer orada kalabiliyor. Başlık yoksa ya da
-- bozuksa null döner ve yalnızca hesap sınırı işler.
create function private.client_ip()
returns inet
language plpgsql
stable
set search_path = ''
as $$
declare
  v_ip inet;
begin
  v_ip := nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip';
  if family(v_ip) = 6 then
    -- Bir IPv6 abonesi bütün /64 bloğunu kullanabilir; blok tek adres sayılır.
    return network(set_masklen(v_ip, 64));
  end if;
  return host(v_ip)::inet;
exception when data_exception then
  return null;
end;
$$;

create function private.too_many_join_attempts(p_user_id uuid, p_ip inet)
returns boolean
language sql
stable
set search_path = ''
as $$
  select
    (select count(*) from private.join_attempts a
      where a.user_id = p_user_id and a.attempted_at > now() - interval '15 minutes') >= 5
    or
    (select count(*) from private.join_attempts a
      where a.ip = p_ip and a.attempted_at > now() - interval '15 minutes') >= 5
$$;

-- Sınır 15 dakikaya baktığı için 1 saatten eski kayda gerek yok. Kilitli
-- satırlar atlanır; onları tutan işlem bitince sonraki çağrı siler.
create function private.purge_join_attempts()
returns void
language sql
volatile
set search_path = ''
as $$
  delete from private.join_attempts
  where id in (
    select a.id from private.join_attempts a
    where a.attempted_at < now() - interval '1 hour'
    for update skip locked
  )
$$;

-- API, fonksiyonun sonucunu istemcinin yazdığı süzgeç ve sütun seçimiyle aynı
-- sorguda işler. Yanlış kodda o sorguyu hataya düşüren bir istek, sonucu
-- öğrenip deneme kaydını geri aldırabilirdi. Bu yüzden yalnızca süzgeçsiz
-- sorgu kabul edilir. Biçim tanınmazsa istek reddedilir (güvenli taraf):
-- PostgREST sürümü değişip katılma bozulursa ilk bakılacak yer burasıdır.
create function private.require_plain_join_request()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if coalesce(current_setting('request.path', true), '') = '' then
    return; -- API'den gelmiyor (testler, yönetim).
  end if;
  if current_query() !~ (
    '^WITH pgrst_source AS \(SELECT pgrst_call\.pgrst_scalar FROM .*"public"\."join_household"\('
    || '.*FROM \(\s*SELECT "(join_household|pgrst_source)"\.\* FROM "pgrst_source"( AS "join_household")?\s*'
    || '(LIMIT (ALL|\$?\d+) OFFSET \$?\d+\s*)?\) _postgrest_t\s*$'
  ) then
    raise exception 'join_household süzgeç ya da sütun seçimi kabul etmez'
      using errcode = '22023';
  end if;
end;
$$;


-- Fonksiyonlar -----------------------------------------------------------------

create function private.get_my_household()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = (select auth.uid())) then
    raise exception 'Hesap bulunamadı' using errcode = '42501';
  end if;
  return private.household_result((select auth.uid()));
end;
$$;

create function private.create_household(p_name text, p_type text, p_request_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.lock_caller();
  v_request_id uuid;
  v_household_id uuid;
begin
  select h.create_request_id into v_request_id
  from public.household_members m
  join public.households h on h.id = m.household_id
  where m.user_id = v_user_id;
  if found then
    if v_request_id = p_request_id then
      -- Yanıtı kaybolmuş isteğin yinelenmesi.
      return private.household_result(v_user_id);
    end if;
    return jsonb_build_object('ok', false, 'error', 'already_in_household');
  end if;

  -- Ad ve tip kuralları tablo kısıtlarında; burada yalnızca yanıta çevrilir.
  begin
    insert into public.households (name, type, create_request_id)
    values (private.trim_text(p_name), p_type, p_request_id)
    returning id into v_household_id;
  exception when check_violation or not_null_violation then
    return jsonb_build_object('ok', false, 'error', 'invalid_input');
  end;

  insert into public.household_members (household_id, user_id, slot)
  values (v_household_id, v_user_id, 1);
  perform private.issue_invite_code(v_household_id);
  return private.household_result(v_user_id);
end;
$$;

create function private.renew_invite_code(p_current_code text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.lock_caller();
  v_household_id uuid;
begin
  select m.household_id into v_household_id
  from public.household_members m
  where m.user_id = v_user_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_household');
  end if;

  perform 1 from public.households h where h.id = v_household_id for update;
  if (select count(*) from public.household_members m where m.household_id = v_household_id) > 1 then
    return jsonb_build_object('ok', false, 'error', 'household_full');
  end if;

  -- Gönderilen kod güncel değilse kod zaten yenilenmiştir (çift dokunuş ya da
  -- yinelenen istek): yenisi üretilmez, güncel olan döner.
  if exists (
    select 1 from private.household_invites v
    where v.household_id = v_household_id
      and v.code = private.normalize_invite_code(p_current_code)
  ) then
    perform private.issue_invite_code(v_household_id);
  end if;
  return jsonb_build_object('ok', true, 'invite', private.invite_json(v_household_id));
end;
$$;

-- Hata sırası (E.5): E6 -> E7 -> E3 -> E5 -> E4.
create function private.try_join_household(p_code text)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_user_id uuid := private.lock_caller();
  v_code text := private.normalize_invite_code(p_code);
  v_ip inet := private.client_ip();
  v_household_id uuid;
  v_invite private.household_invites;
  v_error text;
begin
  select m.household_id into v_household_id
  from public.household_members m
  where m.user_id = v_user_id;
  if found then
    if exists (
      select 1 from private.household_invites v
      where v.household_id = v_household_id and v.code = v_code
    ) then
      -- Yanıtı kaybolmuş isteğin yinelenmesi (E.4).
      return private.household_result(v_user_id);
    end if;
    return jsonb_build_object('ok', false, 'error', 'already_in_household');
  end if;

  -- Aynı IP'den gelen istekler de sıraya girer; yoksa aynı anda gönderilen
  -- istekler birbirini saymadan sınırı aşardı.
  if v_ip is not null then
    perform pg_advisory_xact_lock(hashtext('join_household'), hashtext(v_ip::text));
  end if;
  if private.too_many_join_attempts(v_user_id, v_ip) then
    return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
  end if;

  select v.household_id into v_household_id
  from private.household_invites v
  where v.code = v_code;
  if found then
    perform 1 from public.households h where h.id = v_household_id for update;
    -- Kilit beklenirken ev silinmiş ya da kod yenilenmiş olabilir.
    select v.* into v_invite
    from private.household_invites v
    where v.household_id = v_household_id and v.code = v_code;
  end if;

  if v_invite.household_id is null then
    v_error := 'invalid_code';
  elsif (select count(*) from public.household_members m where m.household_id = v_household_id) > 1 then
    v_error := 'household_full';
  elsif v_invite.used_at is not null then
    -- Kullanılmış kod, evde yer açılsa da yeniden çalışmaz.
    v_error := 'invalid_code';
  elsif v_invite.expires_at <= now() then
    v_error := 'code_expired';
  end if;

  if v_error is not null then
    insert into private.join_attempts (user_id, ip) values (v_user_id, v_ip);
    return jsonb_build_object('ok', false, 'error', v_error);
  end if;

  insert into public.household_members (household_id, user_id, slot)
  select v_household_id, v_user_id, min(s.slot)
  from (values (1), (2)) s(slot)
  where not exists (
    select 1 from public.household_members m
    where m.household_id = v_household_id and m.slot = s.slot
  );
  update private.household_invites v set used_at = now() where v.household_id = v_household_id;
  return private.household_result(v_user_id);
end;
$$;

create function private.join_household(p_code text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  perform private.require_plain_join_request();
  v_result := private.try_join_household(p_code);
  -- En sonda: eski kayıtlar kilitliyken ev kilidi beklenirse, aynı evdeki
  -- hesap silmeyle deadlock olabilirdi.
  perform private.purge_join_attempts();
  return v_result;
end;
$$;

create function private.delete_household(p_household_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.lock_caller();
begin
  if not exists (
    select 1 from public.household_members m
    where m.user_id = v_user_id and m.household_id = p_household_id
  ) then
    if p_household_id is null
      or exists (select 1 from public.households h where h.id = p_household_id) then
      return jsonb_build_object('ok', false, 'error', 'not_member');
    end if;
    -- Ev zaten silinmiş; kişinin bu arada girdiği ev etkilenmez (H7.7).
    return jsonb_build_object('ok', true);
  end if;

  perform 1 from public.households h where h.id = p_household_id for update;
  if (select count(*) from public.household_members m where m.household_id = p_household_id) > 1 then
    return jsonb_build_object('ok', false, 'error', 'household_not_empty');
  end if;
  delete from public.households h where h.id = p_household_id;
  return jsonb_build_object('ok', true);
end;
$$;


-- API --------------------------------------------------------------------------

create function public.get_my_household()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$ select private.get_my_household() $$;

create function public.create_household(p_name text, p_type text, p_request_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.create_household(p_name, p_type, p_request_id) $$;

create function public.renew_invite_code(p_current_code text)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.renew_invite_code(p_current_code) $$;

create function public.join_household(p_code text)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.join_household(p_code) $$;

create function public.delete_household(p_household_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.delete_household(p_household_id) $$;


-- Yetkiler ---------------------------------------------------------------------
-- Fonksiyonlar varsayılan olarak herkese açıktır; önce hepsi kapatılır.

revoke all on function
  private.trim_text(text),
  private.normalize_invite_code(text),
  private.generate_invite_code(),
  private.issue_invite_code(uuid),
  private.lock_caller(),
  private.invite_json(uuid),
  private.household_result(uuid),
  private.client_ip(),
  private.too_many_join_attempts(uuid, inet),
  private.purge_join_attempts(),
  private.require_plain_join_request(),
  private.try_join_household(text),
  private.get_my_household(),
  private.create_household(text, text, uuid),
  private.renew_invite_code(text),
  private.join_household(text),
  private.delete_household(uuid),
  public.get_my_household(),
  public.create_household(text, text, uuid),
  public.renew_invite_code(text),
  public.join_household(text),
  public.delete_household(uuid)
from public, anon, authenticated, service_role;

grant execute on function
  private.get_my_household(),
  private.create_household(text, text, uuid),
  private.renew_invite_code(text),
  private.join_household(text),
  private.delete_household(uuid),
  public.get_my_household(),
  public.create_household(text, text, uuid),
  public.renew_invite_code(text),
  public.join_household(text),
  public.delete_household(uuid)
to authenticated;
