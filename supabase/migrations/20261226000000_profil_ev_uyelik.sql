-- Sprint 1 veri modeli (#5): profil, ev, üyelik, davet kodu ve katılma denemeleri.
-- Uygulama public tabloları yalnızca okur. Yazma, #6'daki fonksiyonlarla yapılır.

-- API'ye açılmayan şema: kodlar, denemeler ve iç fonksiyonlar.
create schema private;
revoke all on schema private from public;
-- RLS politikaları buradaki yardımcıyı çağırdığı için yalnızca "usage" gerekir.
grant usage on schema private to authenticated;


-- Tablolar -------------------------------------------------------------------

-- Ad kuralları (üye ve ev adı için aynı):
--   trimmed: kenarda boşluk yok; bölünmez ve sıfır genişlikli boşluk dahil.
--   visible: en az bir görünen karakter var. Görünmeyen karakterler yalnızca
--            tek başlarına yasak; emoji ve bazı yazılar onları içerebilir.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now(),
  constraint profiles_display_name_length
    check (char_length(display_name) between 1 and 20),
  constraint profiles_display_name_trimmed
    check (display_name !~ '^[\s\u00a0\u200b\u2060\u3000\ufeff]|[\s\u00a0\u200b\u2060\u3000\ufeff]$'),
  constraint profiles_display_name_visible
    check (regexp_replace(display_name, '[\s\u0001-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e0fff]', '', 'g') <> '')
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null,
  -- Yinelenen kurma isteğini tanımak için (#6). İstemciye açık değildir.
  create_request_id uuid not null,
  created_at timestamptz not null default now(),
  constraint households_name_length
    check (char_length(name) between 1 and 30),
  constraint households_name_trimmed
    check (name !~ '^[\s\u00a0\u200b\u2060\u3000\ufeff]|[\s\u00a0\u200b\u2060\u3000\ufeff]$'),
  constraint households_name_visible
    check (regexp_replace(name, '[\s\u0001-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e0fff]', '', 'g') <> ''),
  constraint households_type_valid
    check (type in ('couple', 'family', 'roommates'))
);

-- İki kuralı kısıtlar korur, eşzamanlı isteklerde de:
--   bir kişi tek evde      -> unique (user_id)
--   bir evde en çok 2 kişi -> iki numaralı koltuk, her koltukta tek kişi
create table public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  slot smallint not null,
  joined_at timestamptz not null default now(),
  constraint household_members_one_household_per_user unique (user_id),
  constraint household_members_one_user_per_slot unique (household_id, slot),
  constraint household_members_two_slots check (slot in (1, 2))
);

create table private.household_invites (
  household_id uuid primary key references public.households (id) on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  -- İkinci kişi katılınca dolar; dolu kod bir daha çalışmaz.
  used_at timestamptz,
  constraint household_invites_code_unique unique (code),
  -- I, O, 0 ve 1 yok.
  constraint household_invites_code_format check (code ~ '^[A-HJ-NP-Z2-9]{6}$')
);

create table private.join_attempts (
  id bigint generated always as identity primary key,
  -- Hesap silinince satır kalır ki IP sayımı sıfırlanmasın.
  user_id uuid references public.profiles (id) on delete set null,
  ip inet,
  attempted_at timestamptz not null default now()
);

create index join_attempts_user_idx on private.join_attempts (user_id, attempted_at);
create index join_attempts_ip_idx on private.join_attempts (ip, attempted_at);


-- Yetkiler -------------------------------------------------------------------
-- Eski projelerde yeni tablolar API rollerine kendiliğinden açıldığı için
-- önce hepsi kapatılır, sonra yalnızca gereken okuma verilir.

revoke all on table
  public.profiles,
  public.households,
  public.household_members,
  private.household_invites,
  private.join_attempts
from public, anon, authenticated, service_role;

revoke all on sequence private.join_attempts_id_seq
from public, anon, authenticated, service_role;

grant select on table public.profiles to authenticated;
grant select on table public.household_members to authenticated;
-- create_request_id bilerek dışarıda.
grant select (id, name, type, created_at) on table public.households to authenticated;


-- RLS ------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
-- Politikasız RLS: yanlışlıkla yetki verilse bile hiçbir satır görünmez.
alter table private.household_invites enable row level security;
alter table private.join_attempts enable row level security;

-- Security definer: household_members politikası kendi tablosunu okurken
-- sonsuz döngüye girmesin. Yalnızca çağıranın kendi evini döndürür.
create function private.current_household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.household_id
  from public.household_members m
  where m.user_id = (select auth.uid())
$$;

revoke all on function private.current_household_id()
from public, anon, authenticated, service_role;
grant execute on function private.current_household_id() to authenticated;

create policy "Üye kendi evini okur"
on public.households for select
to authenticated
using (id = (select private.current_household_id()));

create policy "Üye kendi evinin üyelerini okur"
on public.household_members for select
to authenticated
using (household_id = (select private.current_household_id()));

create policy "Kişi kendi profilini ve ev arkadaşınınkini okur"
on public.profiles for select
to authenticated
using (
  id = (select auth.uid())
  or id in (
    select m.user_id
    from public.household_members m
    where m.household_id = (select private.current_household_id())
  )
);


-- Kayıtta profil --------------------------------------------------------------

-- Ad geçersizse kısıtlar hata verir ve kayıt da durur: adsız hesap oluşmaz.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    regexp_replace(
      new.raw_user_meta_data ->> 'display_name',
      '^[\s\u00a0\u200b\u2060\u3000\ufeff]+|[\s\u00a0\u200b\u2060\u3000\ufeff]+$',
      '',
      'g'
    )
  );
  return new;
end;
$$;

revoke all on function private.handle_new_user()
from public, anon, authenticated, service_role;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();


-- Üyesiz ev kalmaz -------------------------------------------------------------

-- Son üyenin hesabı silinince ev ve kodu da silinir; yoksa sahipsiz bir eve
-- kodla girilebilirdi. Ev satırı kilitlenir ki iki üye aynı anda silinirken
-- ikisi de diğerini hâlâ evde sanmasın.
create function private.delete_empty_household()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.households h where h.id = old.household_id for update;
  if not found then
    -- Ev zaten siliniyor; üyeler onunla birlikte gitti.
    return null;
  end if;

  if not exists (
    select 1 from public.household_members m where m.household_id = old.household_id
  ) then
    delete from public.households h where h.id = old.household_id;
  end if;
  return null;
end;
$$;

revoke all on function private.delete_empty_household()
from public, anon, authenticated, service_role;

create trigger on_household_member_deleted
after delete on public.household_members
for each row execute function private.delete_empty_household();
