-- Evden ayrılma (#30, H14). Sözleşme: docs/api/ev-fonksiyonlari.md
--
-- Üyelik satırı silinince gerisi kendiliğinden olur: görevlerin sorumlusu
-- "Birlikte"ye döner, kayıtlar kalır, kayıtlarda ad görünmez, haber gider
-- (20261226140000_gorevler.sql, 20261226150000_canli_duyuru.sql). Evin eski kodu
-- ikinci kişi katılırken kullanılmış sayıldığı için yeniden çalışmaz.

-- İstek evi değil üyeliği hedefler. Her katılma yeni üyelik kimliği verir; geç
-- gelen yineleme, kişi aynı eve dönmüş olsa bile onu yeniden çıkarmaz (H14.8).
create function private.leave_household(p_member_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_home record;
begin
  select * into v_home from private.lock_home();
  if p_member_id is null or exists (
    select 1 from public.household_members m
    where m.id = p_member_id
      and m.household_id = v_home.household_id
      and m.user_id <> v_home.user_id
  ) then
    return private.failure('not_member');
  end if;
  if not exists (
    select 1 from public.household_members m
    where m.id = p_member_id and m.user_id = v_home.user_id
  ) then
    -- Yanıtı kaybolmuş isteğin yinelenmesi ya da başka bir evin üyeliği. İkisi
    -- ayırt edilmez: ayrılan kişi, eski eşinin hâlâ evde olup olmadığını buradan
    -- öğrenemez.
    return jsonb_build_object('ok', true);
  end if;

  -- Kilitten sonra sayılır: iki üye aynı anda ayrılırsa ikincisi burada durur.
  if (select count(*) from public.household_members m where m.household_id = v_home.household_id) < 2 then
    return private.failure('last_member');
  end if;
  delete from public.household_members m where m.id = p_member_id;
  return jsonb_build_object('ok', true);
end;
$$;

create function public.leave_household(p_member_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.leave_household(p_member_id) $$;

-- Ev silme: kişi üye değilse evin durup durmadığı söylenmez. Önceki hâli, ev
-- duruyorsa not_member, silinmişse ok döndürüyordu; ayrılan kişi böylece eski
-- evinin silindiğini öğrenebilirdi. Hiçbir durumda başkasının evi silinmez.
create or replace function private.delete_household(p_household_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.lock_caller();
begin
  if p_household_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_member');
  end if;
  if not exists (
    select 1 from public.household_members m
    where m.user_id = v_user_id and m.household_id = p_household_id
  ) then
    -- Yinelenen istek de buraya düşer; kişinin bu arada girdiği ev etkilenmez (H7.7).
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

revoke all on function private.leave_household(uuid), public.leave_household(uuid)
from public, anon, authenticated, service_role;
grant execute on function private.leave_household(uuid), public.leave_household(uuid)
to authenticated;
