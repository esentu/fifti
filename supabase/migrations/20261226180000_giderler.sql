-- Ortak giderler ve aylık bütçe (#66). Kurallar: docs/specs/giderler.md
-- Sözleşme: docs/api/gider-fonksiyonlari.md
--
-- Yalnızca kayıt tutar; para hareketi ve hesap bilgisi yoktur (G.5). Tutarlar
-- kuruştur. Tablolar private şemadadır; değiştiren her fonksiyon
-- private.lock_home() ile başlar (20261226140000_gorevler.sql).
--
-- Denetim sırası her fonksiyonda aynıdır: üyelik ve hedef ev, istek kimliği,
-- sonra alanlar. Evden ayrılan kişi eski isteğini yineleyerek gideri okuyamaz.


-- Tablolar ----------------------------------------------------------------------

create table private.expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  create_request_id uuid not null,
  amount bigint not null,
  category text not null,
  spent_on date not null,
  note text,
  -- "Ortak hesap" ayrı saklanır: payer_user_id boşsa ve bu false ise ödeyenin
  -- hesabı silinmiştir (H19.4).
  paid_from_shared boolean not null,
  -- Hesaba bağlıdır, üyeliğe değil: ayrılıp dönen kişinin adı yeniden görünür.
  payer_user_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null,
  constraint expenses_create_request_unique unique (household_id, create_request_id),
  constraint expenses_amount_range check (amount between 1 and 100000000),
  constraint expenses_category_valid check (category in (
    'groceries', 'housing', 'bills', 'dining', 'home_supplies', 'transport',
    'children', 'entertainment', 'other')),
  constraint expenses_note_length check (char_length(note) between 1 and 50),
  constraint expenses_shared_has_no_payer check (not paid_from_shared or payer_user_id is null)
);
create index expenses_month_idx on private.expenses (household_id, spent_on desc, created_at desc);
create index expenses_payer_idx on private.expenses (payer_user_id);

-- Silinen giderden kalan her şey: geç gelen istek onu yeniden oluşturmasın (H17.5).
create table private.deleted_expenses (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  create_request_id uuid not null,
  constraint deleted_expenses_create_request_unique unique (household_id, create_request_id)
);

-- Yazılmış düzenleme istekleri; yinelenen istek yeniden yazmaz (H17.4). Gidere,
-- onun üzerinden eve bağlıdır: ikisinden biri silinince silinir.
create table private.expense_edits (
  expense_id uuid not null references private.expenses (id) on delete cascade,
  request_id uuid not null,
  primary key (expense_id, request_id)
);

-- Satır yoksa evin bütçesi yoktur.
create table private.budgets (
  household_id uuid primary key references public.households (id) on delete cascade,
  amount bigint not null,
  constraint budgets_amount_range check (amount between 1 and 1000000000)
);

-- Yazılmış bütçe istekleri; bütçe kaldırılsa da kalır (H18.7).
create table private.budget_requests (
  household_id uuid not null references public.households (id) on delete cascade,
  request_id uuid not null,
  primary key (household_id, request_id)
);

revoke all on table
  private.expenses, private.deleted_expenses, private.expense_edits,
  private.budgets, private.budget_requests
from public, anon, authenticated, service_role;

-- Politikasız RLS: yanlışlıkla yetki verilse bile hiçbir satır görünmez.
alter table private.expenses enable row level security;
alter table private.deleted_expenses enable row level security;
alter table private.expense_edits enable row level security;
alter table private.budgets enable row level security;
alter table private.budget_requests enable row level security;


-- Yardımcılar -------------------------------------------------------------------

create function private.month_start(p_day date)
returns date
language sql
immutable
set search_path = ''
as $$ select date_trunc('month', p_day::timestamp)::date $$;

-- Seçilebilen en eski tarih: 12 ay önceki ayın ilk günü (H15.7).
create function private.earliest_expense_date(p_today date)
returns date
language sql
immutable
set search_path = ''
as $$ select (private.month_start(p_today) - interval '12 months')::date $$;

-- Görünen karakteri olmayan not boş sayılır (H15.6).
create function private.clean_note(p_note text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when regexp_replace(p_note, '[\s\u0001-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e0fff]', '', 'g') <> ''
    then private.trim_text(p_note)
  end
$$;

-- p_payer: 'shared' ya da üyelik kimliği. Üye artık evde değilse member_left.
create function private.resolve_payer(
  p_household_id uuid, p_payer text,
  out paid_from_shared boolean, out user_id uuid, out error text
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_member_id uuid;
begin
  paid_from_shared := coalesce(p_payer = 'shared', false);
  if paid_from_shared then
    return;
  end if;
  begin
    v_member_id := p_payer::uuid;
  exception when invalid_text_representation then
    v_member_id := null;
  end;
  if v_member_id is null then
    error := 'invalid_input';
    return;
  end if;
  select m.user_id into resolve_payer.user_id
  from public.household_members m
  where m.id = v_member_id and m.household_id = p_household_id;
  if not found then
    error := 'member_left';
  end if;
end;
$$;

create function private.expense_json(p_expense private.expenses, p_caller uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_expense.id,
    'amount', p_expense.amount,
    'category', p_expense.category,
    'spent_on', p_expense.spent_on,
    'note', p_expense.note,
    'payer', p.person || jsonb_build_object('kind', case
      when p_expense.paid_from_shared then 'shared'
      when p.person ->> 'member_id' is null then 'left'
      else 'member'
    end)
  )
  from (select private.person_json(p_expense.payer_user_id, p_expense.household_id, p_caller) as person) p
$$;


-- Fonksiyonlar ------------------------------------------------------------------

-- p_month: aydaki herhangi bir gün; null ise içinde bulunulan ay.
create function private.get_expenses(p_month date)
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
  v_earliest date;
  v_oldest date;
  v_month date;
  v_total bigint;
  v_expenses jsonb;
  v_budget bigint;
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
  v_earliest := private.earliest_expense_date(v_today);
  v_month := private.month_start(coalesce(p_month, v_today));

  select min(e.spent_on) into v_oldest
  from private.expenses e where e.household_id = v_household_id;

  select coalesce(sum(e.amount), 0),
    coalesce(jsonb_agg(private.expense_json(e, v_user_id)
      order by e.spent_on desc, e.created_at desc, e.id), '[]')
  into v_total, v_expenses
  from private.expenses e
  where e.household_id = v_household_id
    and e.spent_on >= v_month
    and e.spent_on < (v_month + interval '1 month')::date;

  -- Bugünkü bütçe geçmiş aya uygulanmaz (H18.5).
  if v_month = private.month_start(v_today) then
    select b.amount into v_budget from private.budgets b where b.household_id = v_household_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'household_id', v_household_id,
    'timezone', v_timezone,
    'today', v_today,
    'day_ends_at', (v_today + 1)::timestamp at time zone v_timezone,
    'earliest_date', v_earliest,
    'first_month', least(v_earliest, private.month_start(v_oldest)),
    'current_month', private.month_start(v_today),
    'month', v_month,
    'has_expenses', v_oldest is not null,
    'total', v_total,
    'budget', v_budget,
    'remaining', v_budget - v_total,
    'expenses', v_expenses
  );
end;
$$;

create function private.create_expense(
  p_household_id uuid, p_amount bigint, p_category text, p_spent_on date,
  p_payer text, p_note text, p_request_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_home record;
  v_expense private.expenses;
  v_payer record;
  v_today date;
begin
  select * into v_home from private.lock_home();
  -- Geç gelen istek, kişinin bu arada girdiği başka eve gider eklemez.
  if v_home.household_id is distinct from p_household_id or p_household_id is null then
    return private.failure('not_member');
  end if;

  -- Yineleme alan denetimlerinden önce: kaydedilmiş gider için sonradan tarih ya
  -- da ödeyen hatası çıkmaz, silinmişse yeniden oluşmaz (H15.10).
  select e.* into v_expense
  from private.expenses e
  where e.household_id = p_household_id and e.create_request_id = p_request_id;
  if found then
    return jsonb_build_object(
      'ok', true, 'repeated', true, 'expense', private.expense_json(v_expense, v_home.user_id));
  elsif exists (
    select 1 from private.deleted_expenses d
    where d.household_id = p_household_id and d.create_request_id = p_request_id
  ) then
    return private.failure('expense_deleted');
  end if;

  select * into v_payer from private.resolve_payer(p_household_id, p_payer);
  if v_payer.error is not null then
    return private.failure(v_payer.error);
  end if;
  v_today := private.household_today(p_household_id);
  if p_spent_on not between private.earliest_expense_date(v_today) and v_today then
    return private.failure('date_out_of_range');
  end if;

  begin
    insert into private.expenses (
      household_id, create_request_id, amount, category, spent_on, note,
      paid_from_shared, payer_user_id, created_at
    ) values (
      p_household_id, p_request_id, p_amount, p_category, p_spent_on, private.clean_note(p_note),
      v_payer.paid_from_shared, v_payer.user_id, private.clock()
    )
    returning * into v_expense;
  exception when check_violation or not_null_violation then
    return private.failure('invalid_input');
  end;
  return jsonb_build_object(
    'ok', true, 'repeated', false, 'expense', private.expense_json(v_expense, v_home.user_id));
end;
$$;

-- p_changes yalnızca dokunulan alanları taşır: amount, category, spent_on, payer,
-- note. Olmayan alan ne yazılır ne denetlenir (H17.3); note null ise not silinir.
create function private.update_expense(p_expense_id uuid, p_changes jsonb, p_request_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_home record;
  v_old private.expenses;
  v_new private.expenses;
  v_input record;
  v_payer record;
  v_today date;
begin
  select * into v_home from private.lock_home();
  -- "for update": evden ayrılmış ödeyenin hesabı bu sırada siliniyor olabilir ve
  -- o işlem evi kilitlemez. Kilitsiz okunan eski bağ geri yazılırdı.
  select e.* into v_old
  from private.expenses e
  where e.id = p_expense_id and e.household_id = v_home.household_id
  for update;
  if not found then
    return private.failure(case when exists (
      select 1 from private.deleted_expenses d
      where d.id = p_expense_id and d.household_id = v_home.household_id
    ) then 'expense_deleted' else 'not_found' end);
  elsif exists (
    select 1 from private.expense_edits r
    where r.expense_id = p_expense_id and r.request_id = p_request_id
  ) then
    return jsonb_build_object('ok', true, 'expense', private.expense_json(v_old, v_home.user_id));
  elsif p_request_id is null or p_changes is null then
    return private.failure('invalid_input');
  end if;

  begin
    select * into v_input
    from jsonb_to_record(p_changes)
      as c(amount bigint, category text, spent_on date, payer text, note text);
    -- Yanlış yazılmış alan adı sessizce yok sayılmaz.
    if p_changes - array['amount', 'category', 'spent_on', 'payer', 'note'] <> '{}' then
      return private.failure('invalid_input');
    end if;
  exception when data_exception then
    return private.failure('invalid_input');
  end;

  v_new := v_old;
  if p_changes ? 'amount' then
    v_new.amount := v_input.amount;
  end if;
  if p_changes ? 'category' then
    v_new.category := v_input.category;
  end if;
  if p_changes ? 'note' then
    v_new.note := private.clean_note(v_input.note);
  end if;
  if p_changes ? 'payer' then
    select * into v_payer from private.resolve_payer(v_home.household_id, v_input.payer);
    if v_payer.error is not null then
      return private.failure(v_payer.error);
    end if;
    v_new.paid_from_shared := v_payer.paid_from_shared;
    v_new.payer_user_id := v_payer.user_id;
  end if;
  if p_changes ? 'spent_on' then
    v_today := private.household_today(v_home.household_id);
    if v_input.spent_on not between private.earliest_expense_date(v_today) and v_today then
      return private.failure('date_out_of_range');
    end if;
    v_new.spent_on := v_input.spent_on;
  end if;

  -- Değer aynıysa satır yazılmaz, haber de gitmez.
  if v_new is distinct from v_old then
    begin
      update private.expenses e
      set amount = v_new.amount,
          category = v_new.category,
          spent_on = v_new.spent_on,
          note = v_new.note,
          paid_from_shared = v_new.paid_from_shared,
          payer_user_id = v_new.payer_user_id
      where e.id = p_expense_id;
    exception when check_violation or not_null_violation then
      return private.failure('invalid_input');
    end;
  end if;
  insert into private.expense_edits (expense_id, request_id) values (p_expense_id, p_request_id);
  return jsonb_build_object('ok', true, 'expense', private.expense_json(v_new, v_home.user_id));
end;
$$;

create function private.delete_expense(p_expense_id uuid)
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
  with deleted as (
    delete from private.expenses e
    where e.id = p_expense_id and e.household_id = v_home.household_id
    returning e.id, e.household_id, e.create_request_id
  )
  insert into private.deleted_expenses (id, household_id, create_request_id)
  select d.id, d.household_id, d.create_request_id from deleted d;
  -- Zaten silinmişse hata yok (H17.6).
  if not found and not exists (
    select 1 from private.deleted_expenses d
    where d.id = p_expense_id and d.household_id = v_home.household_id
  ) then
    return private.failure('not_found');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- p_amount null ise bütçe kaldırılır. Dışarıya iki ayrı fonksiyonla açılır: boş
-- kalan tutar yanlışlıkla bütçeyi kaldırmasın.
create function private.write_budget(p_household_id uuid, p_amount bigint, p_request_id uuid)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_home record;
begin
  select * into v_home from private.lock_home();
  -- Geç gelen istek, kişinin sonraki evinin bütçesini değiştirmez (H18.7).
  if v_home.household_id is distinct from p_household_id or p_household_id is null then
    return private.failure('not_member');
  elsif p_request_id is null then
    return private.failure('invalid_input');
  end if;

  -- Yineleme yeniden yazmaz: eş arada değiştirdiyse onunki kalır.
  if not exists (
    select 1 from private.budget_requests r
    where r.household_id = p_household_id and r.request_id = p_request_id
  ) then
    if p_amount is null then
      delete from private.budgets b where b.household_id = p_household_id;
    else
      begin
        insert into private.budgets as b (household_id, amount)
        values (p_household_id, p_amount)
        on conflict (household_id) do update
        set amount = excluded.amount where b.amount <> excluded.amount;
      exception when check_violation then
        return private.failure('invalid_input');
      end;
    end if;
    insert into private.budget_requests (household_id, request_id)
    values (p_household_id, p_request_id);
  end if;
  return jsonb_build_object('ok', true, 'budget', (
    select b.amount from private.budgets b where b.household_id = p_household_id));
end;
$$;

create function private.set_budget(p_household_id uuid, p_amount bigint, p_request_id uuid)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  -- 0 sınır dışıdır; boş tutar da aynı yanıtı alır.
  select private.write_budget(p_household_id, coalesce(p_amount, 0), p_request_id)
$$;

create function private.remove_budget(p_household_id uuid, p_request_id uuid)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$ select private.write_budget(p_household_id, null, p_request_id) $$;


-- API ---------------------------------------------------------------------------

create function public.get_expenses(p_month date default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$ select private.get_expenses(p_month) $$;

create function public.create_expense(
  p_household_id uuid, p_amount bigint, p_category text, p_spent_on date,
  p_payer text, p_request_id uuid, p_note text default null
)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.create_expense(p_household_id, p_amount, p_category, p_spent_on,
    p_payer, p_note, p_request_id)
$$;

create function public.update_expense(p_expense_id uuid, p_changes jsonb, p_request_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.update_expense(p_expense_id, p_changes, p_request_id) $$;

create function public.delete_expense(p_expense_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.delete_expense(p_expense_id) $$;

create function public.set_budget(p_household_id uuid, p_amount bigint, p_request_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.set_budget(p_household_id, p_amount, p_request_id) $$;

create function public.remove_budget(p_household_id uuid, p_request_id uuid)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.remove_budget(p_household_id, p_request_id) $$;


-- Canlı haber -------------------------------------------------------------------
-- Tetikleyici deyim başınadır ve veri taşımaz (20261226150000_canli_duyuru.sql).

create function private.notify_expenses_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify_users('expenses_changed', array(
    select m.user_id from public.household_members m
    where m.household_id in (select c.household_id from changed c)
  ));
  return null;
end;
$$;

create trigger notify_insert after insert on private.expenses
referencing new table as changed
for each statement execute function private.notify_expenses_changed();
create trigger notify_update after update on private.expenses
referencing new table as changed
for each statement execute function private.notify_expenses_changed();
create trigger notify_delete after delete on private.expenses
referencing old table as changed
for each statement execute function private.notify_expenses_changed();

create trigger notify_insert after insert on private.budgets
referencing new table as changed
for each statement execute function private.notify_expenses_changed();
create trigger notify_update after update on private.budgets
referencing new table as changed
for each statement execute function private.notify_expenses_changed();
create trigger notify_delete after delete on private.budgets
referencing old table as changed
for each statement execute function private.notify_expenses_changed();


-- Yetkiler ----------------------------------------------------------------------

revoke all on function
  private.month_start(date),
  private.earliest_expense_date(date),
  private.clean_note(text),
  private.resolve_payer(uuid, text),
  private.expense_json(private.expenses, uuid),
  private.write_budget(uuid, bigint, uuid),
  private.notify_expenses_changed(),
  private.get_expenses(date),
  private.create_expense(uuid, bigint, text, date, text, text, uuid),
  private.update_expense(uuid, jsonb, uuid),
  private.delete_expense(uuid),
  private.set_budget(uuid, bigint, uuid),
  private.remove_budget(uuid, uuid),
  public.get_expenses(date),
  public.create_expense(uuid, bigint, text, date, text, uuid, text),
  public.update_expense(uuid, jsonb, uuid),
  public.delete_expense(uuid),
  public.set_budget(uuid, bigint, uuid),
  public.remove_budget(uuid, uuid)
from public, anon, authenticated, service_role;

grant execute on function
  private.get_expenses(date),
  private.create_expense(uuid, bigint, text, date, text, text, uuid),
  private.update_expense(uuid, jsonb, uuid),
  private.delete_expense(uuid),
  private.set_budget(uuid, bigint, uuid),
  private.remove_budget(uuid, uuid),
  public.get_expenses(date),
  public.create_expense(uuid, bigint, text, date, text, uuid, text),
  public.update_expense(uuid, jsonb, uuid),
  public.delete_expense(uuid),
  public.set_budget(uuid, bigint, uuid),
  public.remove_budget(uuid, uuid)
to authenticated;
