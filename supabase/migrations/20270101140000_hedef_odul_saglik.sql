-- Haftalık hedef, ödül ve ev sağlığı (#112).
-- Kurallar: docs/specs/puanli-oyun.md (H29-H32). Sözleşme: docs/api/hafta-fonksiyonlari.md
--
-- Pazartesi planı için zamanlanmış iş yoktur. Haftanın planı, görevleri o hafta ilk
-- kez değiştiren işlemden hemen önce, ev kilidi altında yazılır. O ana dek görevler
-- değişmediği için sonuç pazartesi 00:00'daki planla aynıdır. Plan daha yazılmadıysa
-- okuma aynı hesabı yazmadan yapar (private.planned_days).
--
-- Bunu fonksiyonlar değil tablo tetikleyicileri yapar: görev ekleyen ya da değiştiren,
-- iş tamamlayan, geri alan ve oyun ayarını değiştiren yollar, ileride eklenecekler de,
-- planı atlayamaz. Görev satırının gerçekten silinmesi (DELETE) bunun dışındadır; bugün
-- böyle bir yol yoktur, görev deleted_at yazılarak silinir, satır yalnızca evle gider.
-- Yazan her yol evi önceden kilitlediği için tetikleyici ayrıca kilit almaz.


-- Günde 2 sınırının ve haftanın puanının hesabı (#118 incelemesi)
create index task_completions_done_on_idx
  on private.task_completions (task_id, completed_on) where undone_at is null;


-- Tablolar ----------------------------------------------------------------------

-- Evin içinde bulunulan haftası; ev başına tek satır. Geçmiş haftalar tutulmaz.
create table private.weeks (
  household_id uuid primary key references public.households (id) on delete cascade,
  -- Evin saat dilimiyle pazartesi.
  week_start date not null,
  -- Hedefe ulaşıldı. Saklanır, çünkü plan silmelerle 0'a inince de kalır (H29.7) ve
  -- oyun kapalıyken oluşmaz (H32.1).
  reached boolean not null default false,
  -- Bu haftanın ödülüne "Yaptık" denmiş; bu hafta yenisi yazılmaz.
  reward_done boolean not null default false,
  constraint weeks_start_on_monday check (extract(isodow from week_start) = 1)
);

-- Haftanın planı: görevin bu hafta düşen her günü bir satır. Hafta içinde satır
-- eklenmez, puan artmaz; bu yüzden hedef yükselmez (H29.3).
create table private.week_plan (
  household_id uuid not null references private.weeks (household_id) on delete cascade,
  task_id uuid not null references private.tasks (id) on delete cascade,
  day date not null,
  -- İşin bu hafta yapılabileceği son gün. Her günkü iş gününden sonra beklemez,
  -- öbürleri hafta boyunca "gecikti" olarak bekler.
  doable_until date not null,
  points integer not null,
  primary key (task_id, day)
);
create index week_plan_household_idx on private.week_plan (household_id);

-- Yalnızca kısa bir metin; tutar, bağlantı ya da yazan kişi tutulmaz (H30.3).
-- "Yaptık" denince ve biri ayrılınca satır silinir.
create table private.rewards (
  -- Metin değişince kimlik de değişir: geciken bir "Yaptık", eşin yeni yazdığı
  -- ödülü kaldıramaz (H32.9).
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null,
  -- Açıldığı hafta; null ise bekliyor ve sonraki haftaya kendiliğinden taşınır.
  opened_week date,
  constraint rewards_one_per_week unique nulls not distinct (household_id, opened_week),
  constraint rewards_title_length
    check (char_length(title) between 1 and 50),
  constraint rewards_title_trimmed
    check (title !~ '^[\s\u00a0\u200b\u2060\u3000\ufeff]|[\s\u00a0\u200b\u2060\u3000\ufeff]$'),
  constraint rewards_title_visible
    check (regexp_replace(title, '[\s\u0001-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e0fff]', '', 'g') <> '')
);

-- Yazılmış ödül istekleri; yinelenen istek yeniden yazmaz.
create table private.reward_requests (
  household_id uuid not null references public.households (id) on delete cascade,
  request_id uuid not null,
  primary key (household_id, request_id)
);

revoke all on table private.weeks, private.week_plan, private.rewards, private.reward_requests
from public, anon, authenticated, service_role;

-- Politikasız RLS: yanlışlıkla yetki verilse bile hiçbir satır görünmez.
alter table private.weeks enable row level security;
alter table private.week_plan enable row level security;
alter table private.rewards enable row level security;
alter table private.reward_requests enable row level security;


-- Puan ve hafta --------------------------------------------------------------------

create function private.difficulty_points(p_difficulty text)
returns integer
language sql
immutable
set search_path = ''
as $$ select case p_difficulty when 'easy' then 5 when 'medium' then 10 when 'hard' then 20 end $$;

-- Tek fark: sayılar plandakiyle aynı yerden gelir.
create or replace function private.chore_points(p_completion private.task_completions)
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
    else private.difficulty_points(p_completion.difficulty)
  end
$$;

create function private.week_start(p_day date)
returns date
language sql
immutable
set search_path = ''
as $$ select p_day - (extract(isodow from p_day)::integer - 1) $$;

-- Görevlerin, verilen haftaya düşen günleri. O hafta başlamış kural (yeni görev ya da
-- değişmiş tekrar) plana girmez.
create function private.planned_days(p_household_id uuid, p_week date)
returns table (task_id uuid, day date, doable_until date, points integer)
language sql
stable
set search_path = ''
as $$
  select t.id, d.day, case when t.repeat = 'daily' then d.day else p_week + 6 end,
    private.difficulty_points(t.difficulty)
  from private.tasks t
  cross join lateral (select p_week + n as day from generate_series(0, 6) n) d
  cross join lateral private.occurrences(t.repeat, t.weekday, t.month_day, t.start_date, d.day) o
  where t.household_id = p_household_id
    and t.deleted_at is null
    and t.start_date < p_week
    and o.due = d.day
$$;

-- Evin o haftaki puanı: her iş bir kez, teşekkürsüz (H26.2).
create function private.week_points(p_household_id uuid, p_week date)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(private.chore_points(c)), 0)::integer
  from private.task_completions c
  join private.tasks t on t.id = c.task_id
  where t.household_id = p_household_id
    and c.undone_at is null
    and c.completed_on between p_week and p_week + 6
$$;

-- Hedef planın %80'idir; puanlar 5'in katı olduğu için bölme tamdır (H29.1).
create function private.week_goal(p_plan_points bigint)
returns integer
language sql
immutable
set search_path = ''
as $$ select (coalesce(p_plan_points, 0) * 4 / 5)::integer $$;


-- Haftayı yazan iç fonksiyonlar ---------------------------------------------------------
-- Ev kilitliyken çağrılır.

-- Haftanın planı yoksa oluşturur. Pazar gece yarısından önce başlayıp kilidi geç alan
-- işlem, yazılmış yeni haftayı geri çevirmez.
create function private.ensure_week(p_household_id uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_week date := private.week_start(private.household_today(p_household_id));
begin
  if exists (
    select 1 from private.weeks w where w.household_id = p_household_id and w.week_start >= v_week
  ) then
    return;
  end if;
  delete from private.weeks w where w.household_id = p_household_id;
  insert into private.weeks (household_id, week_start) values (p_household_id, v_week);
  insert into private.week_plan (household_id, task_id, day, doable_until, points)
  select p_household_id, d.task_id, d.day, d.doable_until, d.points
  from private.planned_days(p_household_id, v_week) d;
end;
$$;

-- Görevin kalan günlerini görevin şimdiki hâline indirir (H29.3). Kalan: yapılmamış ve
-- bu hafta hâlâ yapılabilen gün.
create function private.trim_week_plan(p_task_id uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_task private.tasks;
  v_today date;
  v_dropped boolean;
begin
  select t.* into v_task from private.tasks t where t.id = p_task_id;
  v_today := private.household_today(v_task.household_id);
  -- Tekrar kuralı bu hafta değiştiyse eski günler silinmiş gibidir.
  v_dropped := v_task.deleted_at is not null or v_task.start_date >= (
    select w.week_start from private.weeks w where w.household_id = v_task.household_id);

  with remaining as (
    select p.day
    from private.week_plan p
    where p.task_id = p_task_id
      and p.doable_until >= v_today
      and not exists (
        select 1 from private.task_completions c
        where c.task_id = p.task_id and c.period_start = p.day and c.undone_at is null
      )
  ), dropped as (
    delete from private.week_plan p
    using remaining r
    where v_dropped and p.task_id = p_task_id and p.day = r.day
  )
  update private.week_plan p
  set points = private.difficulty_points(v_task.difficulty)
  from remaining r
  where not v_dropped
    and p.task_id = p_task_id
    and p.day = r.day
    and p.points > private.difficulty_points(v_task.difficulty);
end;
$$;

-- Hedefe ulaşıldığını ve ödülün açılıp kapanmasını yeniden hesaplar.
create function private.refresh_week(p_household_id uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_week private.weeks;
  v_goal integer;
  v_reached boolean;
begin
  select w.* into v_week from private.weeks w where w.household_id = p_household_id;
  select private.week_goal(sum(p.points)) into v_goal
  from private.week_plan p where p.household_id = p_household_id;

  v_reached := case
    -- Plan 0'a indiyse önceden ulaşılmış hedef, evin o hafta puanı oldukça kalır (H29.7).
    when v_goal = 0 then
      v_week.reached and private.week_points(p_household_id, v_week.week_start) > 0
    -- Oyun kapalıyken yeni sonuç oluşmaz, ama geri alma eskisini kaldırır (H32.1).
    when private.week_points(p_household_id, v_week.week_start) >= v_goal then
      v_week.reached or (select h.game_enabled from public.households h where h.id = p_household_id)
    else false
  end;

  update private.weeks w set reached = v_reached
  where w.household_id = p_household_id and w.reached <> v_reached;
  if v_reached then
    update private.rewards r set opened_week = v_week.week_start
    where r.household_id = p_household_id and r.opened_week is null;
  else
    update private.rewards r set opened_week = null
    where r.household_id = p_household_id and r.opened_week = v_week.week_start;
  end if;
end;
$$;


-- Tetikleyiciler -----------------------------------------------------------------------
-- Ayrılma, katılma ve ad değişikliği planı etkilemez: görevin sorumlusu değişir, günü ve
-- zorluğu değişmez. Evin saat dilimini değiştiren bir yol yoktur.

create function private.ensure_week_before_task()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.ensure_week(new.household_id);
  return new;
end;
$$;

create function private.update_week_after_task()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.trim_week_plan(new.id);
  perform private.refresh_week(new.household_id);
  return null;
end;
$$;

create function private.update_week_after_completion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household_id uuid;
begin
  select t.household_id into v_household_id from private.tasks t where t.id = new.task_id;
  perform private.ensure_week(v_household_id);
  -- Geri alınan gün yeniden kalan gün olur; görev bu arada değişmiş olabilir.
  perform private.trim_week_plan(new.task_id);
  perform private.refresh_week(v_household_id);
  return null;
end;
$$;

create function private.update_week_after_game_setting()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.ensure_week(new.id);
  perform private.refresh_week(new.id);
  return null;
end;
$$;

-- Ödül o iki kişinindir: biri ayrılınca ya da hesabını silince metni kalmaz (H32.5).
create function private.delete_rewards_of_left_home()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.rewards r where r.household_id = old.household_id;
  return null;
end;
$$;

create trigger ensure_week_insert before insert on private.tasks
for each row execute function private.ensure_week_before_task();
create trigger ensure_week_update before update on private.tasks
for each row when (
  (old.difficulty, old.repeat, old.weekday, old.month_day, old.deleted_at)
  is distinct from (new.difficulty, new.repeat, new.weekday, new.month_day, new.deleted_at))
execute function private.ensure_week_before_task();
create trigger update_week after update on private.tasks
for each row when (
  (old.difficulty, old.repeat, old.weekday, old.month_day, old.deleted_at)
  is distinct from (new.difficulty, new.repeat, new.weekday, new.month_day, new.deleted_at))
execute function private.update_week_after_task();

create trigger update_week_insert after insert on private.task_completions
for each row execute function private.update_week_after_completion();
create trigger update_week_undo after update on private.task_completions
for each row when (old.undone_at is distinct from new.undone_at)
execute function private.update_week_after_completion();

create trigger update_week after update on public.households
for each row when (old.game_enabled is distinct from new.game_enabled)
execute function private.update_week_after_game_setting();

create trigger delete_rewards after delete on public.household_members
for each row execute function private.delete_rewards_of_left_home();


-- Okuma --------------------------------------------------------------------------------

-- Görev şu anda bekliyor mu (H31.2)? "Gerektiğinde" görev sorulmaz.
create function private.is_waiting(p_task private.tasks, p_today date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when p_task.repeat = 'daily' then
      private.pending_due(p_task, p_today - 1) is not null and private.pending_due(p_task, p_today) is not null
    else coalesce(private.pending_due(p_task, p_today) < p_today, false)
  end
$$;

-- Tekrarlı görev yoksa null (H31.4).
create function private.health_json(p_household_id uuid, p_today date)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case when count(*) > 0 then jsonb_build_object(
    'value', 100 * coalesce(sum(x.points) filter (where not x.waiting), 0) / sum(x.points),
    'waiting', count(*) filter (where x.waiting)
  ) end
  from (
    select private.difficulty_points(t.difficulty) as points, private.is_waiting(t, p_today) as waiting
    from private.tasks t
    where t.household_id = p_household_id and t.deleted_at is null and t.repeat <> 'as_needed'
  ) x
$$;

-- Evin haftası. Oyun kapalıyken yalnızca ödül olup olmadığı döner; ayrılma onayı
-- bunu o zaman da söyler (H32.5).
create function private.home_week_json(p_household_id uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_home public.households;
  v_today date := private.household_today(p_household_id);
  v_week private.weeks;
  v_goal integer;
  v_result jsonb;
begin
  select h.* into v_home from public.households h where h.id = p_household_id;
  v_result := jsonb_build_object(
    'ok', true,
    'household_id', p_household_id,
    'game_enabled', v_home.game_enabled,
    'has_reward', exists (select 1 from private.rewards r where r.household_id = p_household_id)
  );
  if not v_home.game_enabled then
    return v_result;
  end if;

  select w.* into v_week from private.weeks w
  where w.household_id = p_household_id and w.week_start >= private.week_start(v_today);
  if found then
    -- Gece yarısından önce başlamış bir istek, yeni haftanın ilk günü sayılır.
    v_today := greatest(v_today, v_week.week_start);
    select private.week_goal(sum(p.points)) into v_goal
    from private.week_plan p where p.household_id = p_household_id;
  else
    v_week.week_start := private.week_start(v_today);
    v_week.reached := false;
    v_week.reward_done := false;
    select private.week_goal(sum(d.points)) into v_goal
    from private.planned_days(p_household_id, v_week.week_start) d;
  end if;

  return v_result || jsonb_build_object(
    'today', v_today,
    'day_ends_at', (v_today + 1)::timestamp at time zone v_home.timezone,
    'week_start', v_week.week_start,
    'days_left', v_week.week_start + 7 - v_today,
    'points', private.week_points(p_household_id, v_week.week_start),
    'goal', nullif(v_goal, 0),
    'reached', v_week.reached,
    'next_week_has_goal', exists (
      select 1 from private.planned_days(p_household_id, v_week.week_start + 7)),
    'reward', (
      select jsonb_build_object('id', r.id, 'title', r.title)
      from private.rewards r where r.household_id = p_household_id and r.opened_week is null),
    'reward_locked', v_week.reached or v_week.reward_done,
    'opened_rewards', (
      select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title) order by r.opened_week), '[]')
      from private.rewards r where r.household_id = p_household_id and r.opened_week is not null),
    'health', private.health_json(p_household_id, v_today)
  );
end;
$$;

create function private.get_home_week()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_household_id uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = v_user_id) then
    raise exception 'Hesap bulunamadı' using errcode = '42501';
  end if;
  select m.household_id into v_household_id
  from public.household_members m where m.user_id = v_user_id;
  if not found then
    return private.failure('no_household');
  end if;
  return private.home_week_json(v_household_id);
end;
$$;


-- Ödülü yazma -----------------------------------------------------------------------------

-- Ödül değişince "Bugün" ve "Evin haftası" yeniden okunsun. Yeni bir haber adı yoktur.
create function private.notify_reward_changed(p_household_id uuid)
returns void
language sql
volatile
set search_path = ''
as $$
  select private.notify_users('tasks_changed', array(
    select m.user_id from public.household_members m where m.household_id = p_household_id))
$$;

-- p_title null ise ödül kaldırılır. Dışarıya iki ayrı fonksiyonla açılır: boş kalan
-- metin yanlışlıkla ödülü kaldırmasın.
create function private.write_reward(p_household_id uuid, p_title text, p_request_id uuid)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_home record;
  v_title text := private.trim_text(p_title);
begin
  select * into v_home from private.lock_home();
  -- Geç gelen istek, kişinin sonraki evinin ödülünü değiştirmez.
  if v_home.household_id is distinct from p_household_id or p_household_id is null then
    return private.failure('not_member');
  elsif p_request_id is null then
    return private.failure('invalid_input');
  elsif not (select h.game_enabled from public.households h where h.id = p_household_id) then
    return private.failure('game_disabled');
  end if;

  -- Yineleme yeniden yazmaz: eş arada değiştirdiyse onunki kalır (H32.9).
  if exists (
    select 1 from private.reward_requests r
    where r.household_id = p_household_id and r.request_id = p_request_id
  ) then
    return private.home_week_json(p_household_id);
  end if;

  perform private.ensure_week(p_household_id);
  if (select w.reached or w.reward_done from private.weeks w where w.household_id = p_household_id) then
    return private.failure('reward_locked');
  end if;
  -- Aynı metin yeniden yazılmaz, haber de gitmez.
  if v_title is distinct from (
    select r.title from private.rewards r where r.household_id = p_household_id and r.opened_week is null
  ) then
    begin
      delete from private.rewards r where r.household_id = p_household_id and r.opened_week is null;
      if v_title is not null then
        insert into private.rewards (household_id, title) values (p_household_id, v_title);
      end if;
    exception when check_violation then
      return private.failure('invalid_input');
    end;
    perform private.notify_reward_changed(p_household_id);
  end if;
  insert into private.reward_requests (household_id, request_id) values (p_household_id, p_request_id);
  return private.home_week_json(p_household_id);
end;
$$;

create function private.set_reward(p_household_id uuid, p_title text, p_request_id uuid)
returns jsonb
language sql
volatile
security definer
set search_path = ''
-- Boş metin sınır dışıdır; null da aynı yanıtı alır.
as $$ select private.write_reward(p_household_id, coalesce(p_title, ''), p_request_id) $$;

create function private.remove_reward(p_household_id uuid, p_request_id uuid)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$ select private.write_reward(p_household_id, null, p_request_id) $$;

-- "Yaptık". İstek kimliği gerekmez: ödül kalkmışsa (yineleme, eş önce bastı ya da başka
-- bir evin ödülü) hiçbir şey yazılmaz ve güncel hafta döner.
create function private.finish_reward(p_reward_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_home record;
  v_reward private.rewards;
begin
  select * into v_home from private.lock_home();
  if v_home.household_id is null then
    return private.failure('no_household');
  elsif not (select h.game_enabled from public.households h where h.id = v_home.household_id) then
    return private.failure('game_disabled');
  end if;
  select r.* into v_reward from private.rewards r
  where r.id = p_reward_id and r.household_id = v_home.household_id;
  if found then
    if v_reward.opened_week is null then
      -- Bu sırada bir iş geri alınmış, hedefin altına düşülmüş (H30.4).
      return private.failure('reward_not_open');
    end if;
    delete from private.rewards r where r.id = p_reward_id;
    update private.weeks w set reward_done = true
    where w.household_id = v_home.household_id and w.week_start = v_reward.opened_week;
    perform private.notify_reward_changed(v_home.household_id);
  end if;
  return private.home_week_json(v_home.household_id);
end;
$$;


-- API -------------------------------------------------------------------------------------

create function public.get_home_week()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$ select private.get_home_week() $$;

create function public.set_reward(p_household_id uuid, p_title text, p_request_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.set_reward(p_household_id, p_title, p_request_id) $$;

create function public.remove_reward(p_household_id uuid, p_request_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.remove_reward(p_household_id, p_request_id) $$;

create function public.finish_reward(p_reward_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.finish_reward(p_reward_id) $$;


-- Mevcut evler ------------------------------------------------------------------------------

-- Bu haftanın planı boştur: ilk hedef gelecek pazartesi başlar (H29.8).
insert into private.weeks (household_id, week_start)
select h.id, private.week_start(private.household_today(h.id)) from public.households h;


-- Yetkiler ----------------------------------------------------------------------------------

revoke all on function
  private.difficulty_points(text),
  private.week_start(date),
  private.planned_days(uuid, date),
  private.week_points(uuid, date),
  private.week_goal(bigint),
  private.ensure_week(uuid),
  private.trim_week_plan(uuid),
  private.refresh_week(uuid),
  private.ensure_week_before_task(),
  private.update_week_after_task(),
  private.update_week_after_completion(),
  private.update_week_after_game_setting(),
  private.delete_rewards_of_left_home(),
  private.is_waiting(private.tasks, date),
  private.health_json(uuid, date),
  private.home_week_json(uuid),
  private.get_home_week(),
  private.notify_reward_changed(uuid),
  private.write_reward(uuid, text, uuid),
  private.set_reward(uuid, text, uuid),
  private.remove_reward(uuid, uuid),
  private.finish_reward(uuid),
  public.get_home_week(),
  public.set_reward(uuid, text, uuid),
  public.remove_reward(uuid, uuid),
  public.finish_reward(uuid)
from public, anon, authenticated, service_role;

grant execute on function
  private.get_home_week(),
  private.set_reward(uuid, text, uuid),
  private.remove_reward(uuid, uuid),
  private.finish_reward(uuid),
  public.get_home_week(),
  public.set_reward(uuid, text, uuid),
  public.remove_reward(uuid, uuid),
  public.finish_reward(uuid)
to authenticated;
