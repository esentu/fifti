-- Hesap silme, kişinin izi olan evleri de kilitler (#77).
--
-- Evden ayrılmış kişinin hesabı silinirken veritabanı onun eski evdeki kayıtlarını
-- ve giderlerini günceller, ama evi kilitlemezdi. Aynı anda ev silinirse ikisi aynı
-- satırları ters sırada tutup birbirini bekleyebilirdi: hesap silme önce kayıtları,
-- sonra giderleri; ev silme önce giderleri, sonra kayıtları kilitler.
--
-- Artık hesap silme de herkesle aynı sırayı izler: kişi -> ev -> evin satırları.
-- Tetikleyici çalıştığında profil satırı kilitlidir. Üyesi olduğu ev de baştan
-- alınır; birden çok ev varsa sıra bütün hesap silmelerde aynıdır.
create function private.lock_homes_of_deleted_profile()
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
    where c.done_by = old.id or c.done_with = old.id
  )
  order by h.id
  for update;
  return old;
end;
$$;

revoke all on function private.lock_homes_of_deleted_profile()
from public, anon, authenticated, service_role;

create trigger lock_homes_before_delete before delete on public.profiles
for each row execute function private.lock_homes_of_deleted_profile();
