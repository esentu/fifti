-- Puan, puanlı yarış ve teşekkür (#111).
-- Kurallar: docs/specs/puanli-oyun.md (H26-H28, H32). Sözleşme:
-- docs/api/gorev-fonksiyonlari.md ve docs/api/ozet-fonksiyonlari.md
--
-- Puan saklanmaz; her okumada tamamlama kayıtlarından hesaplanır. Böylece geri
-- alma, günlük sınırın kayması (H26.3) ve kapalı dönem (H32.2) ayrıca bir şey
-- düzeltmeyi gerektirmez.


-- Tamamlama kaydı ------------------------------------------------------------------

alter table private.task_completions
  -- Tamamlandığı andaki zorluk; görev sonradan değişse de aynı kalır (H26.4).
  add column difficulty text,
  -- Puandan önceki kayıt: zorluğu görevden dolduruldu, teşekkür edilemez (H26.7).
  add column backfilled boolean not null default false,
  -- Her tamamlamaya en çok bir teşekkür (H28.2). Eden kişinin hesabı silinirse bağ
  -- kalkar, teşekkür kalır.
  add column thanked_at timestamptz,
  add column thanked_by uuid references public.profiles (id) on delete set null;

-- Doldurma kimsenin ekranını değiştirmez; bütün telefonlara haber gitmesin.
alter table private.task_completions disable trigger notify_update;
update private.task_completions c
set difficulty = t.difficulty, backfilled = true
from private.tasks t
where t.id = c.task_id;
alter table private.task_completions enable trigger notify_update;

alter table private.task_completions
  alter column difficulty set not null,
  add constraint task_completions_difficulty_valid check (difficulty in ('easy', 'medium', 'hard')),
  add constraint task_completions_thanks_only_alone check (thanked_at is null or not together),
  add constraint task_completions_thanked_by_needs_time check (thanked_by is null or thanked_at is not null);

create index task_completions_thanked_by_idx on private.task_completions (thanked_by);


-- Puan -----------------------------------------------------------------------------

-- İşin puanı; birlikte yapılan işte de bir kez (evin haftalık puanı bunu toplar).
-- "Gerektiğinde" yapılan işte günün geri alınmamış ilk iki kaydı puan alır. Görevin
-- tekrarı sonradan değişebildiği için kaydın kendisine bakılır: period_start null.
create function private.chore_points(p_completion private.task_completions)
returns integer
language sql
stable
set search_path = ''
as $$
  select case
    when p_completion.undone_at is not null then 0
    when p_completion.period_start is null and (
      select count(*) from private.task_completions c
      where c.task_id = p_completion.task_id
        and c.completed_on = p_completion.completed_on
        and c.period_start is null
        and c.undone_at is null
        and (c.completed_at, c.id) < (p_completion.completed_at, p_completion.id)
    ) >= 2 then 0
    else case p_completion.difficulty when 'easy' then 5 when 'medium' then 10 when 'hard' then 20 end
  end
$$;

-- Yapanın teşekkürden aldığı puan; iş puansız kaldıkça 0 (H28.2).
create function private.thanks_points(p_completion private.task_completions)
returns integer
language sql
stable
set search_path = ''
as $$
  select case
    when p_completion.thanked_at is not null and private.chore_points(p_completion) > 0 then 2
    else 0
  end
$$;

-- Kişi puanının tek kaynağı (plandaki PointEvent): geri alınmamış her tamamlama için
-- yapan kişi başına bir satır. Evin puanı buradan toplanmaz, birlikte yapılan iş iki
-- satırdır.
create view private.point_events with (security_invoker = true) as
select t.household_id, c.id as completion_id, c.completed_on, u.user_id,
  private.chore_points(c) + private.thanks_points(c) as points,
  private.thanks_points(c) as thanks_points
from private.task_completions c
join private.tasks t on t.id = c.task_id
cross join lateral (values (c.done_by), (c.done_with)) u (user_id)
where c.undone_at is null and u.user_id is not null;

revoke all on table private.point_events from public, anon, authenticated, service_role;


-- Teşekkür -------------------------------------------------------------------------

-- Kişi bu kayda neden teşekkür edemez? Edebiliyorsa null. Önceden edilmiş
-- teşekküre ve oyun ayarına bakmaz.
create function private.thanks_obstacle(
  p_completion private.task_completions, p_household_id uuid, p_caller uuid
)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_completion.together or p_completion.done_by = p_caller then 'not_thankable'
    when not exists (
      select 1 from public.household_members m
      where m.household_id = p_household_id and m.user_id = p_completion.done_by
    ) then 'member_left'
    when p_completion.completed_at <= private.clock() - interval '24 hours' then 'too_late'
    when p_completion.backfilled then 'not_thankable'
  end
$$;

-- İstek kimliği gerekmez: kayıt başına tek teşekkür vardır, yineleme aynı sonucu
-- döndürür ve hiçbir şey yazmaz.
create function private.thank_completion(p_completion_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_home record;
  v_completion private.task_completions;
  v_deleted_at timestamptz;
  v_obstacle text;
begin
  select * into v_home from private.lock_home();
  select c.* into v_completion
  from private.task_completions c
  join private.tasks t on t.id = c.task_id
  where c.id = p_completion_id and t.household_id = v_home.household_id;
  if not found then
    return private.failure('not_found');
  elsif not (select h.game_enabled from public.households h where h.id = v_home.household_id) then
    return private.failure('game_disabled');
  end if;
  select t.deleted_at into v_deleted_at from private.tasks t where t.id = v_completion.task_id;
  if v_deleted_at is not null then
    return private.failure('task_deleted');
  elsif v_completion.undone_at is not null then
    return private.failure('completion_undone');
  end if;

  -- Yanıtı kaybolmuş isteğin yinelenmesi süre dolduktan sonra da başarılıdır.
  if v_completion.thanked_by is distinct from v_home.user_id then
    v_obstacle := private.thanks_obstacle(v_completion, v_home.household_id, v_home.user_id);
    if v_obstacle is not null then
      return private.failure(v_obstacle);
    end if;
    update private.task_completions c
    set thanked_at = private.clock(), thanked_by = v_home.user_id
    where c.id = p_completion_id and c.thanked_at is null;
  end if;
  return private.task_result(v_home.household_id, v_home.user_id, v_completion.task_id);
end;
$$;

create function public.thank_completion(p_completion_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.thank_completion(p_completion_id) $$;


-- Var olan fonksiyonlar --------------------------------------------------------------
-- Girdiler ve eski alanlar aynıdır; yalnızca yeni alanlar eklenir.

-- game yalnızca oyunlaştırma açıkken vardır (H32.1).
create or replace function private.completion_json(
  p_completion private.task_completions, p_household_id uuid, p_caller uuid
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_completion.id,
    'completed_at', p_completion.completed_at,
    'completed_on', p_completion.completed_on,
    'together', p_completion.together,
    'people', jsonb_build_array(private.person_json(p_completion.done_by, p_household_id, p_caller))
      || case when p_completion.together
        then jsonb_build_array(private.person_json(p_completion.done_with, p_household_id, p_caller))
        else '[]' end,
    'can_undo', p_completion.completed_at > private.clock() - interval '24 hours'
  ) || case when (select h.game_enabled from public.households h where h.id = p_household_id)
    then jsonb_build_object('game', jsonb_build_object(
      'points', private.chore_points(p_completion) + private.thanks_points(p_completion),
      'thanks', case
        when p_completion.thanked_by = p_caller then 'sent'
        when p_completion.thanked_at is not null and p_completion.done_by = p_caller then 'received'
        when p_completion.thanked_at is null
          and private.thanks_obstacle(p_completion, p_household_id, p_caller) is null then 'available'
      end))
    else '{}' end
$$;

-- Ayar listeyle birlikte gelir ki puanlar ve form aynı anda doğru çizilsin.
create or replace function private.get_tasks()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_household_id uuid;
  v_timezone text;
  v_game_enabled boolean;
  v_today date;
begin
  if not exists (select 1 from public.profiles p where p.id = v_user_id) then
    raise exception 'Hesap bulunamadı' using errcode = '42501';
  end if;
  select h.id, h.timezone, h.game_enabled into v_household_id, v_timezone, v_game_enabled
  from public.household_members m
  join public.households h on h.id = m.household_id
  where m.user_id = v_user_id;
  if not found then
    return private.failure('no_household');
  end if;

  v_today := private.household_today(v_household_id);
  return jsonb_build_object(
    'ok', true,
    'household_id', v_household_id,
    'timezone', v_timezone,
    'game_enabled', v_game_enabled,
    'today', v_today,
    'day_ends_at', (v_today + 1)::timestamp at time zone v_timezone,
    'tasks', private.tasks_json(v_household_id, v_user_id)
  );
end;
$$;

-- Tek fark: kayda o anki zorluk da yazılır.
create or replace function private.complete_task(
  p_task_id uuid, p_due_on date, p_together boolean, p_request_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_home record;
  v_task private.tasks;
  v_today date;
  v_partner uuid;
  v_already boolean := false;
begin
  select * into v_home from private.lock_home();
  select t.* into v_task
  from private.tasks t
  where t.id = p_task_id and t.household_id = v_home.household_id;
  if not found then
    return private.failure('not_found');
  elsif v_task.deleted_at is not null then
    return private.failure('task_deleted');
  elsif p_together is null or p_request_id is null then
    return private.failure('invalid_input');
  end if;

  if not exists (
    select 1 from private.task_completions c
    where c.task_id = p_task_id and c.request_id = p_request_id
  ) then
    v_today := private.household_today(v_home.household_id);
    if private.pending_due(v_task, v_today) is distinct from p_due_on
      or (p_due_on is null and v_task.repeat <> 'as_needed') then
      -- O gün artık beklemiyor: biri tamamlamıştır (H11.5) ya da gün, dönem
      -- veya kural değişmiştir.
      v_already := exists (
        select 1 from private.task_completions c
        where c.task_id = p_task_id
          and c.undone_at is null
          and (c.period_start = p_due_on
            or (v_task.start_date = p_due_on and c.completed_on = p_due_on))
      );
      if not v_already then
        return private.failure('period_changed');
      end if;
    else
      if p_together then
        select m.user_id into v_partner
        from public.household_members m
        where m.household_id = v_home.household_id and m.user_id <> v_home.user_id;
        if not found then
          return private.failure('member_left');
        end if;
      end if;
      insert into private.task_completions (
        task_id, request_id, period_start, completed_at, completed_on, together, done_by, done_with,
        difficulty
      ) values (
        p_task_id, p_request_id, p_due_on, private.clock(), v_today, p_together, v_home.user_id, v_partner,
        v_task.difficulty
      );
    end if;
  end if;
  return private.task_result(v_home.household_id, v_home.user_id, p_task_id)
    || jsonb_build_object('already_completed', v_already);
end;
$$;

-- Yarışa puan eklenir; ortak görünüm aynıdır (H27).
create or replace function private.get_month_chores(p_month date)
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
    -- Birinin puanında teşekkür var mı; kimin olduğu yazmaz.
    'includes_thanks', exists (
      select 1 from private.point_events e
      where e.household_id = v_home.id
        and e.user_id = any (v_member_ids)
        and e.thanks_points > 0
        and e.completed_on >= v_month
        and e.completed_on < (v_month + interval '1 month')::date
    ),
    -- Dizinin sırası iş sayısınadır ve değişmez: puanı bilmeyen eski uygulama ilk
    -- kişiye "önde" yazar. Puan yarışının sırası place alanıdır (H27.1); ikisinde
    -- de eşitlikte önce katılan öndedir.
    'members', (
      select jsonb_agg(
        private.person_json(r.user_id, v_home.id, v_user_id)
          || jsonb_build_object('count', r.count, 'points', r.points, 'place', r.place)
        order by r.count desc, r.joined_at, r.slot)
      from (
        select m.user_id, m.joined_at, m.slot, n.count, n.points,
          row_number() over (order by n.points desc, m.joined_at, m.slot) as place
        from public.household_members m
        cross join lateral (
          select count(*) as count, coalesce(sum(e.points), 0) as points
          from private.point_events e
          where e.household_id = v_home.id
            and e.user_id = m.user_id
            and e.completed_on >= v_month
            and e.completed_on < (v_month + interval '1 month')::date
        ) n
        where m.household_id = v_home.id
      ) r
    )
  );
end;
$$;

-- Hesaba bağlanan yeni sütun (thanked_by) da evini kilitletir; yoksa hesap silme o
-- evin satırına evi kilitlemeden dokunurdu (#77).
create or replace function private.lock_homes_of_deleted_profile()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform 1
  from public.households h
  where h.id in (
    select m.household_id from public.household_members m where m.user_id = old.id
    union all
    select e.household_id from private.expenses e where e.payer_user_id = old.id
    union all
    select t.household_id
    from private.task_completions c
    join private.tasks t on t.id = c.task_id
    where c.done_by = old.id or c.done_with = old.id or c.thanked_by = old.id
  )
  order by h.id
  for update;
  return old;
end;
$$;


-- Yetkiler ----------------------------------------------------------------------
-- Yeniden yazılan fonksiyonların yetkileri aynı kalır.

revoke all on function
  private.chore_points(private.task_completions),
  private.thanks_points(private.task_completions),
  private.thanks_obstacle(private.task_completions, uuid, uuid),
  private.thank_completion(uuid),
  public.thank_completion(uuid)
from public, anon, authenticated, service_role;

grant execute on function private.thank_completion(uuid), public.thank_completion(uuid)
to authenticated;
