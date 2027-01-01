-- Oyunlaştırma ayarı ve ay içinde tamamlanan iş sayısı (#98).
-- Kurallar: docs/specs/katki-ve-butce.md (H23-H25). Sözleşme: docs/api/ozet-fonksiyonlari.md
--
-- Kişi kişi sayı yalnızca yarış görünümünde döner; ortak görünümde telefona hiç
-- inmez (H23.2). Hiçbir sayı saklanmaz, her okumada kayıtlardan hesaplanır.


-- Ayar ---------------------------------------------------------------------------

-- Yeni ve mevcut evlerde kapalı (H25.10). Sütun düzeyinde okuma yetkisi bilerek
-- verilmez; uygulama ayarı get_game_setting ile alır. get_my_household yanıtına
-- eklenmez: eski uygulamanın okuduğu yanıt aynı kalır.
alter table public.households add column game_enabled boolean not null default false;

-- Yazılmış ayar istekleri; yinelenen istek yeniden yazmaz (H25.7). Kimin
-- değiştirdiği tutulmaz (H25.3).
create table private.game_setting_requests (
  household_id uuid not null references public.households (id) on delete cascade,
  request_id uuid not null,
  primary key (household_id, request_id)
);

revoke all on table private.game_setting_requests
from public, anon, authenticated, service_role;

-- Politikasız RLS: yanlışlıkla yetki verilse bile hiçbir satır görünmez.
alter table private.game_setting_requests enable row level security;

create function private.get_game_setting()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_result jsonb;
begin
  if not exists (select 1 from public.profiles p where p.id = v_user_id) then
    raise exception 'Hesap bulunamadı' using errcode = '42501';
  end if;
  select jsonb_build_object('ok', true, 'household_id', h.id, 'game_enabled', h.game_enabled)
  into v_result
  from public.household_members m
  join public.households h on h.id = m.household_id
  where m.user_id = v_user_id;
  return coalesce(v_result, private.failure('no_household'));
end;
$$;

create function private.set_game_enabled(p_household_id uuid, p_enabled boolean, p_request_id uuid)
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
  -- Geç gelen istek, kişinin sonraki evinin ayarını değiştirmez.
  if v_home.household_id is distinct from p_household_id or p_household_id is null then
    return private.failure('not_member');
  elsif p_enabled is null or p_request_id is null then
    return private.failure('invalid_input');
  end if;

  -- Yineleme yeniden yazmaz: eş arada değiştirdiyse onunki kalır.
  insert into private.game_setting_requests (household_id, request_id)
  values (p_household_id, p_request_id)
  on conflict do nothing;
  if found then
    -- Değer aynıysa satır yazılmaz, haber de gitmez.
    update public.households h
    set game_enabled = p_enabled
    where h.id = p_household_id and h.game_enabled <> p_enabled;
  end if;
  return jsonb_build_object('ok', true, 'game_enabled', (
    select h.game_enabled from public.households h where h.id = p_household_id));
end;
$$;


-- Ayın biten işleri ---------------------------------------------------------------

-- p_month: aydaki herhangi bir gün; null ise içinde bulunulan ay.
create function private.get_month_chores(p_month date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_home public.households;
  v_today date;
  v_month date;
  v_member_ids uuid[];
  v_last_joined_on date;
  v_total integer;
  v_done_together boolean;
  v_includes_former boolean;
  v_result jsonb;
begin
  if not exists (select 1 from public.profiles p where p.id = v_user_id) then
    raise exception 'Hesap bulunamadı' using errcode = '42501';
  end if;
  select h.* into v_home
  from public.household_members m
  join public.households h on h.id = m.household_id
  where m.user_id = v_user_id;
  if not found then
    return private.failure('no_household');
  end if;

  v_today := private.household_today(v_home.id);
  v_month := private.month_start(coalesce(p_month, v_today));
  select array_agg(m.user_id), max((m.joined_at at time zone v_home.timezone)::date)
  into v_member_ids, v_last_joined_on
  from public.household_members m
  where m.household_id = v_home.id;

  -- Silinen görevin kayıtları da sayılır. Ayrılan ya da hesabı silinen kişi
  -- v_member_ids içinde yoktur; coalesce, silinen hesabın boş bağı içindir.
  select count(*),
    coalesce(bool_or(d.by_member and d.with_member), false),
    coalesce(bool_or(not d.by_member and not d.with_member), false)
  into v_total, v_done_together, v_includes_former
  from private.task_completions c
  join private.tasks t on t.id = c.task_id
  cross join lateral (
    select coalesce(c.done_by = any (v_member_ids), false) as by_member,
      coalesce(c.done_with = any (v_member_ids), false) as with_member
  ) d
  where t.household_id = v_home.id
    and c.undone_at is null
    and c.completed_on >= v_month
    and c.completed_on < (v_month + interval '1 month')::date;

  v_result := jsonb_build_object(
    'ok', true,
    'household_id', v_home.id,
    'today', v_today,
    'day_ends_at', (v_today + 1)::timestamp at time zone v_home.timezone,
    'current_month', private.month_start(v_today),
    'month', v_month,
    'view', 'shared',
    'total', v_total
  );
  -- Yarış: ayar açık, iki üye var ve ikisi de en geç bu ay katılmış (H23.1).
  if not v_home.game_enabled
    or cardinality(v_member_ids) < 2
    or v_month < private.month_start(v_last_joined_on) then
    return v_result;
  end if;

  return v_result || jsonb_build_object(
    'view', 'race',
    'done_together', v_done_together,
    'includes_former', v_includes_former,
    -- Ekrandaki sıra: büyük sayı, eşitse önce katılan (H23.7).
    'members', (
      select jsonb_agg(
        private.person_json(m.user_id, m.household_id, v_user_id) || jsonb_build_object('count', n.count)
        order by n.count desc, m.joined_at, m.slot)
      from public.household_members m
      cross join lateral (
        select count(*) as count
        from private.task_completions c
        join private.tasks t on t.id = c.task_id
        where t.household_id = v_home.id
          and m.user_id in (c.done_by, c.done_with)
          and c.undone_at is null
          and c.completed_on >= v_month
          and c.completed_on < (v_month + interval '1 month')::date
      ) n
      where m.household_id = v_home.id
    )
  );
end;
$$;


-- API ---------------------------------------------------------------------------

create function public.get_game_setting()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$ select private.get_game_setting() $$;

create function public.set_game_enabled(p_household_id uuid, p_enabled boolean, p_request_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.set_game_enabled(p_household_id, p_enabled, p_request_id) $$;

create function public.get_month_chores(p_month date default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$ select private.get_month_chores(p_month) $$;


-- Canlı haber -------------------------------------------------------------------
-- Yeni bir haber adı yerine household_changed: uygulama bu haberde evle ilgili her
-- şeyi yeniden okur, eski sürüm de onu tanır. Haber veri taşımaz.

create function private.notify_game_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify_users('household_changed', array(
    select m.user_id from public.household_members m where m.household_id = new.id
  ));
  return null;
end;
$$;

create trigger notify_game_update after update on public.households
for each row when (old.game_enabled is distinct from new.game_enabled)
execute function private.notify_game_changed();


-- Yetkiler ----------------------------------------------------------------------

revoke all on function
  private.get_game_setting(),
  private.set_game_enabled(uuid, boolean, uuid),
  private.get_month_chores(date),
  private.notify_game_changed(),
  public.get_game_setting(),
  public.set_game_enabled(uuid, boolean, uuid),
  public.get_month_chores(date)
from public, anon, authenticated, service_role;

grant execute on function
  private.get_game_setting(),
  private.set_game_enabled(uuid, boolean, uuid),
  private.get_month_chores(date),
  public.get_game_setting(),
  public.set_game_enabled(uuid, boolean, uuid),
  public.get_month_chores(date)
to authenticated;
