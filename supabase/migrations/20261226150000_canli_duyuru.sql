-- Canlı bağlantı (#29, H12.5): görev, tamamlama ve üyelik değişince evdekilere
-- "yenile" haberi gider. Haber veri taşımaz; uygulama listeyi yeniden okur.
--
-- Neden tablo değişiklikleri (Postgres Changes) değil: Supabase silme olaylarına
-- RLS uygulayamaz, silinen satırın kimliği bütün abonelere gider.
-- Neden ev kanalı değil, kişi kanalı: Supabase kanal iznini bağlanırken bir kez
-- denetler; evden çıkan kişi oturum belgesi yenilenene kadar ev kanalını duymayı
-- sürdürürdü. Burada alıcıları her değişiklikte sunucu seçer: o anki üyeler.

create policy "Kişi yalnızca kendi kanalını dinler"
on realtime.messages for select
to authenticated
using (
  extension = 'broadcast'
  and (select realtime.topic()) = 'user:' || (select auth.uid())::text
);
-- Yazma politikası bilerek yok: istemci bu kanallara haber gönderemez.

create function private.notify_users(p_event text, p_user_ids uuid[])
returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  -- Hesabı silinen kişiye haber de, kimliğini taşıyan kayıt da oluşmaz.
  perform realtime.send('{}'::jsonb, p_event, 'user:' || p.id::text, true)
  from public.profiles p
  where p.id = any (p_user_ids);
exception when others then
  -- Haber gitmese de asıl işlem tamamlanır; uygulama öne gelince yeniler.
  raise warning 'Canlı haber gönderilemedi: %', sqlerrm;
end;
$$;

-- Tetikleyiciler satır değil deyim başınadır: toplu değişiklik tek haber olur.
create function private.notify_tasks_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify_users('tasks_changed', array(
    select m.user_id from public.household_members m
    where m.household_id in (select c.household_id from changed c)
  ));
  return null;
end;
$$;

create function private.notify_completions_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify_users('tasks_changed', array(
    select m.user_id from public.household_members m
    where m.household_id in (
      select t.household_id from changed c join private.tasks t on t.id = c.task_id)
  ));
  return null;
end;
$$;

-- Üyeliği biten kişiye de haber gider ki diğer telefonu evden çıksın.
create function private.notify_household_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify_users('household_changed', array(
    select c.user_id from changed c
    union
    select m.user_id from public.household_members m
    where m.household_id in (select c.household_id from changed c)
  ));
  return null;
end;
$$;

revoke all on function
  private.notify_users(text, uuid[]),
  private.notify_tasks_changed(),
  private.notify_completions_changed(),
  private.notify_household_changed()
from public, anon, authenticated, service_role;

create trigger notify_insert after insert on private.tasks
referencing new table as changed
for each statement execute function private.notify_tasks_changed();
create trigger notify_update after update on private.tasks
referencing new table as changed
for each statement execute function private.notify_tasks_changed();

create trigger notify_insert after insert on private.task_completions
referencing new table as changed
for each statement execute function private.notify_completions_changed();
create trigger notify_update after update on private.task_completions
referencing new table as changed
for each statement execute function private.notify_completions_changed();

create trigger notify_insert after insert on public.household_members
referencing new table as changed
for each statement execute function private.notify_household_changed();
create trigger notify_delete after delete on public.household_members
referencing old table as changed
for each statement execute function private.notify_household_changed();
