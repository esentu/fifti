-- Görev takası (#127).
-- Kurallar: docs/specs/gorev-takasi.md (H33-H35). Sözleşme: docs/api/takas-fonksiyonlari.md
--
-- Görevin sorumlusu (tasks.assignee_member_id) hiç değişmez. Takas, görevin tek bir
-- gününe ayrı bir sorumlu yazar; o gün geçince görev kendiliğinden eski sorumlusundadır.
--
-- Düşme için zamanlanmış iş yoktur: okuma, günü geçmiş isteği düşmüş sayar; satırı, evde
-- takasa dokunan ya da iş tamamlayan ilk işlem kapatır (private.settle_swaps).
--
-- Görev değişince düşmeyi fonksiyonlar değil tablo tetikleyicileri sağlar; göreve yazan
-- yeni bir yol da bunu atlayamaz. Yazan her yol evi önceden kilitler.
--
-- Takas görevlere ve tamamlamalara yazmaz: puan, hedef ve ev sağlığı değişmez (H35.2).


-- Tablolar ----------------------------------------------------------------------

-- Takasın içeriği burada değil swap_turns içindedir ve istek kapanınca silinir. Kapanan
-- satır haftalık sınır, yineleme ve sonucun gönderene bir kez gösterilmesi için kalır.
create table private.swap_requests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  -- Üyeliğe değil hesaba bağlıdır: ayrılıp dönen kişinin sayısı sıfırlanmaz (H33.5).
  requester_user_id uuid not null references public.profiles (id) on delete cascade,
  request_id uuid not null,
  -- Açıldığı hafta: evin saat dilimiyle pazartesi.
  week_start date not null,
  status text not null default 'open',
  -- İki günden önce gelen; bu günün sonunda düşer (H34.5). Kapanınca boşalır.
  expires_on date,
  -- Sonucu (kabul ya da olmadı) gönderen daha görmedi (H34.4).
  unseen boolean not null default false,
  constraint swap_requests_request_unique unique (requester_user_id, household_id, request_id),
  constraint swap_requests_status_valid
    check (status in ('open', 'accepted', 'rejected', 'withdrawn', 'lapsed')),
  constraint swap_requests_expires_while_open check ((status = 'open') = (expires_on is not null)),
  constraint swap_requests_unseen_only_answered check (not unseen or status in ('accepted', 'rejected', 'lapsed'))
);
create index swap_requests_household_idx on private.swap_requests (household_id);

-- Görevin tek bir gününün sorumlusu. request_id doluysa yalnızca öneridir; boşsa takas
-- kabul edilmiştir ve iki gün artık birbirinden bağımsızdır (H35.4).
create table private.swap_turns (
  household_id uuid not null,
  task_id uuid not null references private.tasks (id) on delete cascade,
  day date not null,
  -- İşi o gün üstlenen kişi.
  assignee_member_id uuid not null,
  request_id uuid references private.swap_requests (id) on delete cascade,
  -- Aynı sefer iki kez değişmez (H33.2).
  primary key (task_id, day),
  constraint swap_turns_assignee_in_household
    foreign key (household_id, assignee_member_id)
    references public.household_members (household_id, id) on delete cascade
);
create index swap_turns_assignee_idx on private.swap_turns (household_id, assignee_member_id);
create index swap_turns_request_idx on private.swap_turns (request_id);

revoke all on table private.swap_requests, private.swap_turns
from public, anon, authenticated, service_role;

-- Politikasız RLS: yanlışlıkla yetki verilse bile hiçbir satır görünmez.
alter table private.swap_requests enable row level security;
alter table private.swap_turns enable row level security;


-- Sefer -------------------------------------------------------------------------

-- Görevin sıradaki seferi: bekleyen günü, yoksa bugünden sonraki ilk günü.
-- swap_obstacle: bu sefer neden takas edilemez (H33.2); edilebiliyorsa null.
create function private.task_turn(
  p_task private.tasks, p_today date,
  out day date, out assignee_member_id uuid, out swapped boolean, out swap_obstacle text
)
language sql
stable
set search_path = ''
as $$
  select d.day,
    coalesce(s.assignee_member_id, p_task.assignee_member_id),
    s.task_id is not null,
    case
      when p_task.assignee_member_id is null then 'together'
      when p_task.repeat = 'as_needed' then 'as_needed'
      when d.day < p_today then 'overdue'
      when exists (
        select 1 from private.swap_turns w
        join private.swap_requests r on r.id = w.request_id
        where w.task_id = p_task.id and r.expires_on >= p_today
      ) then 'pending'
      when s.task_id is not null then 'swapped'
    end
  from (
    select coalesce(private.pending_due(p_task, p_today), o.next_on) as day
    from private.occurrences(
      p_task.repeat, p_task.weekday, p_task.month_day, p_task.start_date, p_today) o
  ) d
  left join private.swap_turns s
    on s.task_id = p_task.id and s.day = d.day and s.request_id is null
$$;


-- İç fonksiyonlar -----------------------------------------------------------------
-- Ev kilitliyken çağrılır.

create function private.close_swap(p_swap_id uuid, p_status text)
returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  if p_status = 'accepted' then
    update private.swap_turns s set request_id = null where s.request_id = p_swap_id;
  else
    delete from private.swap_turns s where s.request_id = p_swap_id;
  end if;
  update private.swap_requests r
  set status = p_status, expires_on = null, unseen = p_status <> 'withdrawn'
  where r.id = p_swap_id;
end;
$$;

-- Günü geçenleri kapatır, artık gerekmeyenleri siler.
create function private.settle_swaps(p_household_id uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_today date := private.household_today(p_household_id);
begin
  perform private.close_swap(r.id, 'lapsed')
  from private.swap_requests r
  where r.household_id = p_household_id and r.expires_on < v_today;

  -- Yeni dönemi gelmiş sefer.
  delete from private.swap_turns s
  using private.tasks t
  where s.household_id = p_household_id
    and s.request_id is null
    and t.id = s.task_id
    and s.day < (
      select o.due
      from private.occurrences(t.repeat, t.weekday, t.month_day, t.start_date, v_today) o);

  -- Geçen haftanınkiler durur: pazar gecesi açılan istek pazartesi yinelenebilir.
  delete from private.swap_requests r
  where r.household_id = p_household_id
    and r.status <> 'open'
    and not r.unseen
    and r.week_start < private.week_start(v_today) - 7;
end;
$$;


-- Tetikleyiciler --------------------------------------------------------------------

-- H35.4: başlık dışında her değişiklik isteği düşürür. Zorluk, kabul edilmiş takası
-- bitirmez; öbür görevin seferi her durumda sürer.
create function private.update_swaps_after_task()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.close_swap(s.request_id, 'lapsed')
  from private.swap_turns s
  where s.task_id = new.id and s.request_id is not null;

  if (old.repeat, old.weekday, old.month_day, old.assignee_member_id, old.deleted_at)
    is distinct from (new.repeat, new.weekday, new.month_day, new.assignee_member_id, new.deleted_at) then
    delete from private.swap_turns s where s.task_id = new.id;
  end if;
  return null;
end;
$$;

-- Önerilen sefer yapılınca istek düşer; geri alma onu diriltmez.
create function private.update_swaps_after_completion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.close_swap(s.request_id, 'lapsed')
  from private.swap_turns s
  where s.task_id = new.task_id and s.day = new.period_start and s.request_id is not null;

  perform private.settle_swaps(t.household_id) from private.tasks t where t.id = new.task_id;
  return null;
end;
$$;

-- Biri ayrılınca ya da hesabını silince (H35.7). Kabul edilmiş takas da kalktığı için
-- sonucu artık doğru değildir. Evde kalana yalnızca olmayan isteği gösterilir; eve yeni
-- gelen, ayrılanın verdiği yanıtları kendisininmiş gibi görmez.
create function private.end_swaps_of_left_home()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.swap_turns s where s.household_id = old.household_id;
  update private.swap_requests r
  set status = 'lapsed',
      expires_on = null,
      unseen = r.requester_user_id <> old.user_id
        and (r.status = 'open' or (r.unseen and r.status <> 'accepted'))
  where r.household_id = old.household_id and r.status <> 'withdrawn';
  return null;
end;
$$;

create trigger update_swaps after update on private.tasks
for each row when (
  (old.difficulty, old.repeat, old.weekday, old.month_day, old.assignee_member_id, old.deleted_at)
  is distinct from
  (new.difficulty, new.repeat, new.weekday, new.month_day, new.assignee_member_id, new.deleted_at))
execute function private.update_swaps_after_task();

create trigger update_swaps after insert on private.task_completions
for each row execute function private.update_swaps_after_completion();

create trigger end_swaps after delete on public.household_members
for each row execute function private.end_swaps_of_left_home();


-- Yanıtlar ----------------------------------------------------------------------

-- Bekleyen istek, çağırana göre: give elindeki iş, take karşılığında alacağı.
create function private.swap_json(p_swap private.swap_requests, p_member_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_swap.id,
    'expires_on', p_swap.expires_on,
    'expires_at', (p_swap.expires_on + 1)::timestamp at time zone h.timezone
  ) || (
    select jsonb_object_agg(
      case when s.assignee_member_id = p_member_id then 'take' else 'give' end,
      jsonb_build_object(
        'task_id', t.id, 'title', t.title, 'difficulty', t.difficulty, 'day', s.day))
    from private.swap_turns s
    join private.tasks t on t.id = s.task_id
    where s.request_id = p_swap.id
  )
  from public.households h
  where h.id = p_swap.household_id
$$;

-- Açık istekler, çağıranın kalan hakkı ve onun açısından kapananlar. Gönderene ret ile
-- düşme ayrı dönmez (H34.4); alana yalnızca kendi verdiği yanıtlar döner. Eşin hakkı
-- dönmez.
create function private.swaps_json(p_household_id uuid, p_caller uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'remaining', greatest(2 - count(*) filter (where x.mine and r.week_start = private.week_start(g.today)), 0),
    'incoming', coalesce(jsonb_agg(private.swap_json(r, g.member_id) order by r.expires_on, r.id)
      filter (where not x.mine and r.expires_on >= g.today), '[]'),
    'outgoing', coalesce(jsonb_agg(private.swap_json(r, g.member_id) order by r.expires_on, r.id)
      filter (where x.mine and r.expires_on >= g.today), '[]'),
    'closed', coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id,
        'outcome', o.outcome,
        'unseen', x.mine and (r.unseen or r.status = 'open')) order by r.id)
      filter (where o.outcome is not null), '[]')
  )
  from (
    select m.id as member_id, private.household_today(p_household_id) as today
    from public.household_members m
    where m.household_id = p_household_id and m.user_id = p_caller
  ) g
  left join private.swap_requests r on r.household_id = p_household_id
  cross join lateral (select coalesce(r.requester_user_id = p_caller, false) as mine) x
  cross join lateral (
    select case
      when r.expires_on >= g.today then null
      when r.status = 'accepted' then 'accepted'
      when not x.mine then case when r.status = 'rejected' then 'declined' end
      when r.status = 'withdrawn' then 'withdrawn'
      else 'failed'
    end as outcome
  ) o
$$;

-- Tek fark: turn alanı. assignee görevin kalıcı sorumlusu olarak kalır.
create or replace function private.tasks_json(p_household_id uuid, p_caller uuid, p_task_id uuid default null)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', t.id,
      'title', t.title,
      'difficulty', t.difficulty,
      'repeat', t.repeat,
      'weekday', t.weekday,
      'month_day', t.month_day,
      'assignee', case when t.assignee_member_id is not null then (
        select private.person_json(m.user_id, m.household_id, p_caller)
        from public.household_members m where m.id = t.assignee_member_id) end,
      'turn', (
        select jsonb_build_object(
          'day', u.day,
          'assignee', case when u.assignee_member_id is not null then (
            select private.person_json(m.user_id, m.household_id, p_caller)
            from public.household_members m where m.id = u.assignee_member_id) end,
          'swapped', u.swapped,
          'swap_obstacle', u.swap_obstacle)
        from private.task_turn(t, g.today) u),
      'status', s.status,
      'due_on', d.due_on,
      'next_on', o.next_on,
      'completed_today', c.completed_today,
      'last_completion', l.last_completion
    )
    order by array_position(array['overdue', 'due', 'as_needed', 'done', 'upcoming'], s.status),
      coalesce(d.due_on, o.next_on), t.created_at, t.id
  ), '[]')
  from private.tasks t
  cross join (select private.household_today(p_household_id) as today) g
  cross join lateral private.occurrences(t.repeat, t.weekday, t.month_day, t.start_date, g.today) o
  cross join lateral (select private.pending_due(t, g.today) as due_on) d
  cross join lateral (
    select coalesce(jsonb_agg(private.completion_json(c, p_household_id, p_caller)
      order by c.completed_at, c.id), '[]') as completed_today
    from private.task_completions c
    where c.task_id = t.id and c.undone_at is null and c.completed_on = g.today
  ) c
  left join lateral (
    select private.completion_json(c, p_household_id, p_caller) as last_completion
    from private.task_completions c
    where c.task_id = t.id and c.undone_at is null
    order by c.completed_at desc, c.id desc
    limit 1
  ) l on true
  cross join lateral (
    select case
      when t.repeat = 'as_needed' then 'as_needed'
      when d.due_on < g.today then 'overdue'
      when d.due_on = g.today then 'due'
      when c.completed_today <> '[]' then 'done'
      else 'upcoming'
    end as status
  ) s
  where t.household_id = p_household_id
    and t.deleted_at is null
    and (p_task_id is null or t.id = p_task_id)
$$;

-- Liste ve takaslar aynı andan okunur: karttaki görev listeden farklı görünmez. Takası
-- yazan fonksiyonlar da bunu döndürür.
create function private.task_list_json(p_household_id uuid, p_caller uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'ok', true,
    'household_id', h.id,
    'timezone', h.timezone,
    'game_enabled', h.game_enabled,
    'today', g.today,
    'day_ends_at', (g.today + 1)::timestamp at time zone h.timezone,
    'tasks', private.tasks_json(h.id, p_caller),
    'swaps', private.swaps_json(h.id, p_caller)
  )
  from public.households h
  cross join lateral (select private.household_today(h.id) as today) g
  where h.id = p_household_id
$$;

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
begin
  if not exists (select 1 from public.profiles p where p.id = v_user_id) then
    raise exception 'Hesap bulunamadı' using errcode = '42501';
  end if;
  select m.household_id into v_household_id
  from public.household_members m where m.user_id = v_user_id;
  if not found then
    return private.failure('no_household');
  end if;
  return private.task_list_json(v_household_id, v_user_id);
end;
$$;


-- Fonksiyonlar ------------------------------------------------------------------

-- Günler ve zorluklar ekranda görünenlerdir: kişi görmediği bir şeyi önermiş olmaz. Görevlerden
-- biri değişmişse ya da uygun değilse nedeni ayrılmaz, swap_unavailable döner (E18); başka evin görevi de.
create function private.open_swap(
  p_household_id uuid, p_my_task_id uuid, p_my_day date, p_my_difficulty text,
  p_their_task_id uuid, p_their_day date, p_their_difficulty text, p_request_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_home record;
  v_today date;
  v_week date;
  v_me uuid;
  v_partner uuid;
  v_swap_id uuid;
begin
  select * into v_home from private.lock_home();
  -- Geç gelen istek, kişinin sonraki evinde takas açmaz.
  if v_home.household_id is distinct from p_household_id or p_household_id is null then
    return private.failure('not_member');
  end if;
  -- Yanıtı kaybolmuş isteğin yinelenmesi; istek bu arada kapanmış olsa da yenisi açılmaz.
  if exists (
    select 1 from private.swap_requests r
    where r.household_id = p_household_id
      and r.requester_user_id = v_home.user_id
      and r.request_id = p_request_id
  ) then
    return private.task_list_json(p_household_id, v_home.user_id);
  elsif num_nulls(p_my_task_id, p_my_day, p_my_difficulty,
    p_their_task_id, p_their_day, p_their_difficulty, p_request_id) > 0 then
    return private.failure('invalid_input');
  end if;

  perform private.settle_swaps(p_household_id);
  v_today := private.household_today(p_household_id);
  v_week := private.week_start(v_today);
  select m.id into v_me from public.household_members m where m.user_id = v_home.user_id;
  select m.id into v_partner from public.household_members m
  where m.household_id = p_household_id and m.id <> v_me;
  if not found then
    return private.failure('member_left');
  elsif (
    select count(*) from private.swap_requests r
    where r.household_id = p_household_id
      and r.requester_user_id = v_home.user_id
      and r.week_start = v_week
  ) >= 2 then
    return private.failure('swap_limit');
  elsif (
    select count(*)
    from private.tasks t
    cross join lateral private.task_turn(t, v_today) u
    where t.household_id = p_household_id
      and t.deleted_at is null
      and u.swap_obstacle is null
      and (t.id, u.day, t.difficulty, t.assignee_member_id) in (
        (p_my_task_id, p_my_day, p_my_difficulty, v_me),
        (p_their_task_id, p_their_day, p_their_difficulty, v_partner))
  ) < 2 then
    return private.failure('swap_unavailable');
  end if;

  insert into private.swap_requests (household_id, requester_user_id, request_id, week_start, expires_on)
  values (p_household_id, v_home.user_id, p_request_id, v_week, least(p_my_day, p_their_day))
  returning id into v_swap_id;
  insert into private.swap_turns (household_id, task_id, day, assignee_member_id, request_id) values
    (p_household_id, p_my_task_id, p_my_day, v_partner, v_swap_id),
    (p_household_id, p_their_task_id, p_their_day, v_me, v_swap_id);
  -- Ödüldeki haberin aynısı: evdekilere tasks_changed.
  perform private.notify_reward_changed(p_household_id);
  return private.task_list_json(p_household_id, v_home.user_id);
end;
$$;

-- Kabul, ret ve geri çekme. İstek kimliği gerekmez: aynı yanıtın yinelenmesi hiçbir şey
-- yazmaz ve başarı döner; başka biçimde kapanmış istekte E18.
create function private.answer_swap(p_swap_id uuid, p_status text)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_home record;
  v_swap private.swap_requests;
begin
  select * into v_home from private.lock_home();
  if v_home.household_id is null then
    return private.failure('no_household');
  end if;
  perform private.settle_swaps(v_home.household_id);
  select r.* into v_swap from private.swap_requests r
  where r.id = p_swap_id and r.household_id = v_home.household_id;
  if not found then
    -- Başka evin isteği ile hiç olmayan istek ayırt edilmez.
    return private.failure('swap_unavailable');
  elsif (v_swap.requester_user_id = v_home.user_id) <> (p_status = 'withdrawn') then
    -- Yalnızca açan geri çeker, yalnızca alan yanıtlar (H35.8).
    return private.failure('not_allowed');
  elsif v_swap.status not in ('open', p_status) then
    return private.failure('swap_unavailable');
  end if;

  if v_swap.status = 'open' then
    perform private.close_swap(p_swap_id, p_status);
    perform private.notify_reward_changed(v_home.household_id);
  end if;
  return private.task_list_json(v_home.household_id, v_home.user_id);
end;
$$;

create function private.accept_swap(p_swap_id uuid)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$ select private.answer_swap(p_swap_id, 'accepted') $$;

create function private.reject_swap(p_swap_id uuid)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$ select private.answer_swap(p_swap_id, 'rejected') $$;

create function private.withdraw_swap(p_swap_id uuid)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$ select private.answer_swap(p_swap_id, 'withdrawn') $$;

-- Gönderen sonucu gördü; öbür telefonu da haber alır, eşine haber gitmez. Başkasının ya da olmayan istekte de ok döner, hiçbir şey yazılmaz.
create function private.dismiss_swap_result(p_swap_id uuid)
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
  if v_home.household_id is not null then
    perform private.settle_swaps(v_home.household_id);
    update private.swap_requests r
    set unseen = false
    where r.id = p_swap_id
      and r.household_id = v_home.household_id
      and r.requester_user_id = v_home.user_id
      and r.unseen;
    if found then
      perform private.notify_users('tasks_changed', array[v_home.user_id]);
    end if;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Hesaba bağlanan yeni tablo da evini kilitletir (#77).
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
    union all
    select r.household_id from private.swap_requests r where r.requester_user_id = old.id
  )
  order by h.id
  for update;
  return old;
end;
$$;


-- API ---------------------------------------------------------------------------

create function public.open_swap(
  p_household_id uuid, p_my_task_id uuid, p_my_day date, p_my_difficulty text,
  p_their_task_id uuid, p_their_day date, p_their_difficulty text, p_request_id uuid
)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.open_swap(p_household_id, p_my_task_id, p_my_day, p_my_difficulty,
    p_their_task_id, p_their_day, p_their_difficulty, p_request_id)
$$;

create function public.accept_swap(p_swap_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.accept_swap(p_swap_id) $$;

create function public.reject_swap(p_swap_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.reject_swap(p_swap_id) $$;

create function public.withdraw_swap(p_swap_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.withdraw_swap(p_swap_id) $$;

create function public.dismiss_swap_result(p_swap_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.dismiss_swap_result(p_swap_id) $$;


-- Yetkiler ----------------------------------------------------------------------
-- Yeniden yazılan fonksiyonların yetkileri aynı kalır.

revoke all on function
  private.task_turn(private.tasks, date),
  private.close_swap(uuid, text),
  private.settle_swaps(uuid),
  private.update_swaps_after_task(),
  private.update_swaps_after_completion(),
  private.end_swaps_of_left_home(),
  private.swap_json(private.swap_requests, uuid),
  private.swaps_json(uuid, uuid),
  private.task_list_json(uuid, uuid),
  private.open_swap(uuid, uuid, date, text, uuid, date, text, uuid),
  private.answer_swap(uuid, text),
  private.accept_swap(uuid),
  private.reject_swap(uuid),
  private.withdraw_swap(uuid),
  private.dismiss_swap_result(uuid),
  public.open_swap(uuid, uuid, date, text, uuid, date, text, uuid),
  public.accept_swap(uuid),
  public.reject_swap(uuid),
  public.withdraw_swap(uuid),
  public.dismiss_swap_result(uuid)
from public, anon, authenticated, service_role;

grant execute on function
  private.open_swap(uuid, uuid, date, text, uuid, date, text, uuid),
  private.accept_swap(uuid),
  private.reject_swap(uuid),
  private.withdraw_swap(uuid),
  private.dismiss_swap_result(uuid),
  public.open_swap(uuid, uuid, date, text, uuid, date, text, uuid),
  public.accept_swap(uuid),
  public.reject_swap(uuid),
  public.withdraw_swap(uuid),
  public.dismiss_swap_result(uuid)
to authenticated;
