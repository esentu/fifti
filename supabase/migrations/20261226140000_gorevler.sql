-- Görevler ve tamamlamalar (#29). Kurallar: docs/specs/gorevler-ve-bugun.md
-- Sözleşme: docs/api/gorev-fonksiyonlari.md
--
-- Tablolar private şemadadır: uygulama onları okuyamaz, yalnızca public
-- fonksiyonları çağırır. Böylece kayıtların hesap kimliği API'ye hiç çıkmaz.
--
-- Kilit sırası: çağıran kişi -> evdekilerin profilleri -> ev (private.lock_home).
-- Görevlere dokunan her fonksiyon bununla başlar.


-- Evin saat dilimi --------------------------------------------------------------

alter table public.households add column timezone text not null default 'Europe/Istanbul';

create function private.valid_timezone(p_timezone text)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select z.name from pg_catalog.pg_timezone_names z
      where z.name = p_timezone and z.name !~ '^(posix|right|localtime|Factory)'),
    'Europe/Istanbul'
  )
$$;

-- Eski uygulama üç değerle çağırır; dördüncü değer bu yüzden isteğe bağlıdır.
drop function public.create_household(text, text, uuid);
drop function private.create_household(text, text, uuid);

create function private.create_household(p_name text, p_type text, p_request_id uuid, p_timezone text)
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
    insert into public.households (name, type, create_request_id, timezone)
    values (private.trim_text(p_name), p_type, p_request_id, private.valid_timezone(p_timezone))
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

create function public.create_household(
  p_name text, p_type text, p_request_id uuid, p_timezone text default null
)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.create_household(p_name, p_type, p_request_id, p_timezone) $$;


-- Tablolar ----------------------------------------------------------------------

-- Görev yalnızca kendi evinin üyesine verilebilsin diye (aşağıdaki çift anahtar).
alter table public.household_members
  add constraint household_members_household_and_id unique (household_id, id);

create table private.tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null,
  difficulty text not null,
  repeat text not null,
  weekday integer,
  month_day integer,
  -- Tekrar kuralının başladığı gün: ekleme ya da kuralın son değiştiği gün.
  start_date date not null,
  -- null: "Birlikte". Üyelik biterse (ayrılma, hesap silme) kendiliğinden null olur.
  assignee_member_id uuid,
  create_request_id uuid not null,
  created_at timestamptz not null default now(),
  -- Silinen görev satırı kalır ki tamamlama kayıtları kaybolmasın.
  deleted_at timestamptz,
  constraint tasks_assignee_in_household
    foreign key (household_id, assignee_member_id)
    references public.household_members (household_id, id)
    on delete set null (assignee_member_id),
  constraint tasks_create_request_unique unique (household_id, create_request_id),
  constraint tasks_title_length
    check (char_length(title) between 1 and 50),
  constraint tasks_title_trimmed
    check (title !~ '^[\s\u00a0\u200b\u2060\u3000\ufeff]|[\s\u00a0\u200b\u2060\u3000\ufeff]$'),
  constraint tasks_title_visible
    check (regexp_replace(title, '[\s\u0001-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e0fff]', '', 'g') <> ''),
  constraint tasks_difficulty_valid check (difficulty in ('easy', 'medium', 'hard')),
  constraint tasks_repeat_valid check (repeat in ('daily', 'weekly', 'monthly', 'as_needed')),
  -- 1 pazartesi, 7 pazar
  constraint tasks_weekday_valid
    check (weekday between 1 and 7 and (repeat = 'weekly') = (weekday is not null)),
  constraint tasks_month_day_valid
    check (month_day between 1 and 31 and (repeat = 'monthly') = (month_day is not null))
);

create index tasks_assignee_idx on private.tasks (household_id, assignee_member_id);

create table private.task_completions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references private.tasks (id) on delete cascade,
  request_id uuid not null,
  -- Kapattığı dönemin ilk günü; "gerektiğinde" görevde null.
  period_start date,
  completed_at timestamptz not null,
  -- Tamamlandığı gün, evin saat dilimiyle.
  completed_on date not null,
  together boolean not null,
  -- Hesaba bağlıdır, üyeliğe değil: evden ayrılıp dönen kişinin kayıtları yine
  -- onun olur. Hesap silinince bağ kalkar, kayıt kalır (kurucu kararı, H14.5).
  done_by uuid references public.profiles (id) on delete set null,
  done_with uuid references public.profiles (id) on delete set null,
  undone_at timestamptz,
  constraint task_completions_request_unique unique (task_id, request_id),
  constraint task_completions_done_with_only_together check (together or done_with is null)
);

-- Bir dönem bir kez tamamlanır; geri alınan kayıt sayılmaz.
create unique index task_completions_one_per_period
  on private.task_completions (task_id, period_start) where undone_at is null;
create index task_completions_recent_idx
  on private.task_completions (task_id, completed_at desc) where undone_at is null;
create index task_completions_done_by_idx on private.task_completions (done_by);
create index task_completions_done_with_idx on private.task_completions (done_with);

revoke all on table private.tasks, private.task_completions
from public, anon, authenticated, service_role;

-- Politikasız RLS: yanlışlıkla yetki verilse bile hiçbir satır görünmez.
alter table private.tasks enable row level security;
alter table private.task_completions enable row level security;


-- Kilitler ----------------------------------------------------------------------

-- "for update" yerine "for no key update": iki üye aynı anda "Birlikte yaptık"
-- derse her kayıt diğerinin profiline de bağlanır; "for update" bunu bekletir ve
-- iki istek birbirini kilitlerdi. Aynı kişinin istekleri yine sıraya girer,
-- hesap silme de yine bekler.
create or replace function private.lock_caller()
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
  for no key update;
  if not found then
    raise exception 'Hesap bulunamadı' using errcode = '42501';
  end if;
  return v_user_id;
end;
$$;

-- Çağıranı, evdekilerin profillerini ve evi kilitler. Evi yoksa household_id null.
-- Profiller evden önce kilitlenir: hesap silme de önce profili, sonra evi tutar.
create function private.lock_home(out user_id uuid, out household_id uuid)
language plpgsql
volatile
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_household_id uuid;
begin
  user_id := private.lock_caller();
  select m.household_id into v_household_id
  from public.household_members m
  where m.user_id = lock_home.user_id;

  perform 1
  from public.profiles p
  where p.id in (
    select m.user_id from public.household_members m where m.household_id = v_household_id
  )
  order by p.id
  for key share;
  perform 1 from public.households h where h.id = v_household_id for update;
  household_id := v_household_id;
end;
$$;


-- Gün ve dönem ------------------------------------------------------------------

-- Tek saat kaynağı; testler başka bir ana geçmek için bunu değiştirir.
create function private.clock()
returns timestamptz
language sql
stable
set search_path = ''
as $$ select now() $$;

create function private.household_today(p_household_id uuid)
returns date
language sql
stable
set search_path = ''
as $$
  select (private.clock() at time zone h.timezone)::date
  from public.households h
  where h.id = p_household_id
$$;

-- Ayın seçilen günü; o ayda yoksa ayın son günü.
create function private.day_in_month(p_month_start date, p_day integer)
returns date
language sql
immutable
set search_path = ''
as $$
  select least(p_month_start + (p_day - 1), (p_month_start + interval '1 month')::date - 1)
$$;

-- due: içinde bulunulan dönemin günü (bugün ya da öncesi); kural başladığından
-- beri hiç düşmediyse null. next_on: bugünden sonraki ilk gün.
create function private.occurrences(
  p_repeat text, p_weekday integer, p_month_day integer, p_start date, p_today date,
  out due date, out next_on date
)
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_month date := date_trunc('month', p_today::timestamp)::date;
begin
  if p_repeat = 'daily' then
    due := p_today;
    next_on := p_today + 1;
  elsif p_repeat = 'weekly' then
    due := p_today - (extract(isodow from p_today)::integer - p_weekday + 7) % 7;
    next_on := due + 7;
  elsif p_repeat = 'monthly' then
    due := private.day_in_month(v_month, p_month_day);
    if due <= p_today then
      next_on := private.day_in_month((v_month + interval '1 month')::date, p_month_day);
    else
      next_on := due;
      due := private.day_in_month((v_month - interval '1 month')::date, p_month_day);
    end if;
  end if;
  if due < p_start then
    due := null;
  end if;
end;
$$;

-- Görevin bekleyen günü; iş yoksa null. Kuralın başladığı gün, eski kuralla o gün
-- yapılmış iş de sayılır: düzenleme bugün yapılmış işi yeniden istetmez (H10.3).
create function private.pending_due(p_task private.tasks, p_today date)
returns date
language sql
stable
set search_path = ''
as $$
  select o.due
  from private.occurrences(
    p_task.repeat, p_task.weekday, p_task.month_day, p_task.start_date, p_today) o
  where not exists (
    select 1 from private.task_completions c
    where c.task_id = p_task.id
      and c.undone_at is null
      and (c.period_start = o.due or (o.due = p_task.start_date and c.completed_on = o.due))
  )
$$;


-- Yanıtlar ----------------------------------------------------------------------

-- Kişi şu anda evin üyesi değilse (ayrılmış ya da hesabı silinmiş) kim olduğu
-- hiçbir biçimde dönmez; uygulama "Evden ayrılan kişi" yazar.
create function private.person_json(p_user_id uuid, p_household_id uuid, p_caller uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select jsonb_build_object(
        'member_id', m.id, 'display_name', p.display_name, 'is_me', m.user_id = p_caller)
      from public.household_members m
      join public.profiles p on p.id = m.user_id
      where m.user_id = p_user_id and m.household_id = p_household_id),
    '{"member_id": null, "display_name": null, "is_me": false}'
  )
$$;

create function private.completion_json(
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
  )
$$;

-- Evin silinmemiş görevleri, "Bugün" sırasıyla. p_task_id verilirse yalnızca o.
create function private.tasks_json(p_household_id uuid, p_caller uuid, p_task_id uuid default null)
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

create function private.task_result(p_household_id uuid, p_caller uuid, p_task_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'ok', true, 'task', private.tasks_json(p_household_id, p_caller, p_task_id) -> 0)
$$;

create function private.failure(p_error text)
returns jsonb
language sql
immutable
set search_path = ''
as $$ select jsonb_build_object('ok', false, 'error', p_error) $$;


-- Fonksiyonlar ------------------------------------------------------------------
-- Görev bulunamadığında not_found döner; başka evin görevi ile hiç olmayan görev
-- ayırt edilmez.

create function private.get_tasks()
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
  v_today date;
begin
  if not exists (select 1 from public.profiles p where p.id = v_user_id) then
    raise exception 'Hesap bulunamadı' using errcode = '42501';
  end if;
  select h.id, h.timezone into v_household_id, v_timezone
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
    'today', v_today,
    'day_ends_at', (v_today + 1)::timestamp at time zone v_timezone,
    'tasks', private.tasks_json(v_household_id, v_user_id)
  );
end;
$$;

-- Bu evin üyesi mi? null ("Birlikte") geçerlidir.
create function private.valid_assignee(p_household_id uuid, p_member_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_member_id is null or exists (
    select 1 from public.household_members m
    where m.id = p_member_id and m.household_id = p_household_id
  )
$$;

create function private.create_task(
  p_household_id uuid, p_title text, p_difficulty text, p_repeat text,
  p_weekday integer, p_month_day integer, p_assignee_member_id uuid, p_request_id uuid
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
begin
  select * into v_home from private.lock_home();
  -- Geç gelen istek, kişinin bu arada girdiği başka eve görev eklemez.
  if v_home.household_id is distinct from p_household_id or p_household_id is null then
    return private.failure('not_member');
  end if;

  select t.* into v_task
  from private.tasks t
  where t.household_id = p_household_id and t.create_request_id = p_request_id;
  if found then
    -- Yanıtı kaybolmuş isteğin yinelenmesi (H9.8); silinmişse yeniden oluşmaz.
    if v_task.deleted_at is not null then
      return private.failure('task_deleted');
    end if;
    return private.task_result(p_household_id, v_home.user_id, v_task.id);
  end if;
  if not private.valid_assignee(p_household_id, p_assignee_member_id) then
    return private.failure('member_left');
  end if;

  begin
    insert into private.tasks (
      household_id, title, difficulty, repeat, weekday, month_day,
      start_date, assignee_member_id, create_request_id, created_at
    ) values (
      p_household_id, private.trim_text(p_title), p_difficulty, p_repeat,
      case when p_repeat = 'weekly' then p_weekday end,
      case when p_repeat = 'monthly' then p_month_day end,
      private.household_today(p_household_id), p_assignee_member_id, p_request_id, private.clock()
    )
    returning * into v_task;
  exception when check_violation or not_null_violation then
    return private.failure('invalid_input');
  end;
  return private.task_result(p_household_id, v_home.user_id, v_task.id);
end;
$$;

create function private.update_task(
  p_task_id uuid, p_title text, p_difficulty text, p_repeat text,
  p_weekday integer, p_month_day integer, p_assignee_member_id uuid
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
  v_weekday integer := case when p_repeat = 'weekly' then p_weekday end;
  v_month_day integer := case when p_repeat = 'monthly' then p_month_day end;
begin
  select * into v_home from private.lock_home();
  select t.* into v_task
  from private.tasks t
  where t.id = p_task_id and t.household_id = v_home.household_id;
  if not found then
    return private.failure('not_found');
  elsif v_task.deleted_at is not null then
    return private.failure('task_deleted');
  elsif not private.valid_assignee(v_home.household_id, p_assignee_member_id) then
    return private.failure('member_left');
  end if;

  begin
    update private.tasks t
    set title = private.trim_text(p_title),
        difficulty = p_difficulty,
        repeat = p_repeat,
        weekday = v_weekday,
        month_day = v_month_day,
        assignee_member_id = p_assignee_member_id,
        -- Yalnızca kural değişince yeniden başlar (H10.3).
        start_date = case
          when (t.repeat, t.weekday, t.month_day) is distinct from (p_repeat, v_weekday, v_month_day)
          then private.household_today(t.household_id)
          else t.start_date
        end
    where t.id = p_task_id;
  exception when check_violation or not_null_violation then
    return private.failure('invalid_input');
  end;
  return private.task_result(v_home.household_id, v_home.user_id, p_task_id);
end;
$$;

create function private.delete_task(p_task_id uuid)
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
  if not exists (
    select 1 from private.tasks t
    where t.id = p_task_id and t.household_id = v_home.household_id
  ) then
    return private.failure('not_found');
  end if;
  -- Zaten silinmişse hata yok (H10.6).
  update private.tasks t
  set deleted_at = private.clock()
  where t.id = p_task_id and t.deleted_at is null;
  return jsonb_build_object('ok', true);
end;
$$;

-- p_due_on: ekranda görünen due_on ("gerektiğinde" görevde null). İstek yalnızca o
-- günün işini kapatır; gece yarısını geçen istek yeni günün işini kapatmaz.
create function private.complete_task(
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
        task_id, request_id, period_start, completed_at, completed_on, together, done_by, done_with
      ) values (
        p_task_id, p_request_id, p_due_on, private.clock(), v_today, p_together, v_home.user_id, v_partner
      );
    end if;
  end if;
  return private.task_result(v_home.household_id, v_home.user_id, p_task_id)
    || jsonb_build_object('already_completed', v_already);
end;
$$;

create function private.undo_completion(p_completion_id uuid)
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
begin
  select * into v_home from private.lock_home();
  select c.* into v_completion
  from private.task_completions c
  join private.tasks t on t.id = c.task_id
  where c.id = p_completion_id and t.household_id = v_home.household_id;
  if not found then
    return private.failure('not_found');
  end if;
  select t.deleted_at into v_deleted_at from private.tasks t where t.id = v_completion.task_id;
  if v_deleted_at is not null then
    return private.failure('task_deleted');
  end if;

  -- Zaten geri alınmışsa hata yok (H12.4).
  if v_completion.undone_at is null then
    if v_completion.completed_at <= private.clock() - interval '24 hours' then
      return private.failure('too_late');
    end if;
    update private.task_completions c set undone_at = private.clock() where c.id = p_completion_id;
  end if;
  return private.task_result(v_home.household_id, v_home.user_id, v_completion.task_id);
end;
$$;


-- API ---------------------------------------------------------------------------

create function public.get_tasks()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$ select private.get_tasks() $$;

create function public.create_task(
  p_household_id uuid, p_title text, p_difficulty text, p_repeat text,
  p_request_id uuid, p_weekday integer default null, p_month_day integer default null,
  p_assignee_member_id uuid default null
)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.create_task(p_household_id, p_title, p_difficulty, p_repeat,
    p_weekday, p_month_day, p_assignee_member_id, p_request_id)
$$;

-- Bütün alanlar zorunlu: unutulan bir alan, görevi sessizce değiştirmesin.
create function public.update_task(
  p_task_id uuid, p_title text, p_difficulty text, p_repeat text,
  p_weekday integer, p_month_day integer, p_assignee_member_id uuid
)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.update_task(p_task_id, p_title, p_difficulty, p_repeat,
    p_weekday, p_month_day, p_assignee_member_id)
$$;

create function public.delete_task(p_task_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.delete_task(p_task_id) $$;

create function public.complete_task(
  p_task_id uuid, p_due_on date, p_together boolean, p_request_id uuid
)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.complete_task(p_task_id, p_due_on, p_together, p_request_id) $$;

create function public.undo_completion(p_completion_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.undo_completion(p_completion_id) $$;


-- Yetkiler ----------------------------------------------------------------------

revoke all on function
  private.valid_timezone(text),
  private.create_household(text, text, uuid, text),
  private.lock_home(),
  private.clock(),
  private.household_today(uuid),
  private.day_in_month(date, integer),
  private.occurrences(text, integer, integer, date, date),
  private.pending_due(private.tasks, date),
  private.person_json(uuid, uuid, uuid),
  private.completion_json(private.task_completions, uuid, uuid),
  private.tasks_json(uuid, uuid, uuid),
  private.task_result(uuid, uuid, uuid),
  private.failure(text),
  private.valid_assignee(uuid, uuid),
  private.get_tasks(),
  private.create_task(uuid, text, text, text, integer, integer, uuid, uuid),
  private.update_task(uuid, text, text, text, integer, integer, uuid),
  private.delete_task(uuid),
  private.complete_task(uuid, date, boolean, uuid),
  private.undo_completion(uuid),
  public.create_household(text, text, uuid, text),
  public.get_tasks(),
  public.create_task(uuid, text, text, text, uuid, integer, integer, uuid),
  public.update_task(uuid, text, text, text, integer, integer, uuid),
  public.delete_task(uuid),
  public.complete_task(uuid, date, boolean, uuid),
  public.undo_completion(uuid)
from public, anon, authenticated, service_role;

grant execute on function
  private.create_household(text, text, uuid, text),
  private.get_tasks(),
  private.create_task(uuid, text, text, text, integer, integer, uuid, uuid),
  private.update_task(uuid, text, text, text, integer, integer, uuid),
  private.delete_task(uuid),
  private.complete_task(uuid, date, boolean, uuid),
  private.undo_completion(uuid),
  public.create_household(text, text, uuid, text),
  public.get_tasks(),
  public.create_task(uuid, text, text, text, uuid, integer, integer, uuid),
  public.update_task(uuid, text, text, text, integer, integer, uuid),
  public.delete_task(uuid),
  public.complete_task(uuid, date, boolean, uuid),
  public.undo_completion(uuid)
to authenticated;
