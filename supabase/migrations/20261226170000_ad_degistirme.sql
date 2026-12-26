-- Görünen adı değiştirme (#50). Sözleşme: docs/api/ev-fonksiyonlari.md

-- Ad temizleme artık tek yerde: kayıt da, değiştirme de private.trim_text kullanır.
-- Kural aynı kaldı; uzunluk ve görünürlük yine profiles kısıtlarında.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, private.trim_text(new.raw_user_meta_data ->> 'display_name'));
  return new;
end;
$$;

create function private.update_display_name(p_display_name text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  -- Ev de kilitlenir (evi yoksa yalnızca kişi): o anda katılan kişi ya yeni adı
  -- okur ya da haberi alır. Sıra bütün fonksiyonlarda aynıdır.
  v_home record;
  v_name text := private.trim_text(p_display_name);
begin
  select * into v_home from private.lock_home();
  begin
    -- Ad aynıysa satır yazılmaz, haber de gitmez.
    update public.profiles p
    set display_name = v_name
    where p.id = v_home.user_id and p.display_name is distinct from v_name;
  exception when check_violation or not_null_violation then
    return private.failure('invalid_input');
  end;
  return jsonb_build_object('ok', true, 'display_name', v_name);
end;
$$;

create function public.update_display_name(p_display_name text)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.update_display_name(p_display_name) $$;

-- Haber kişinin kendisine (başka telefonu) ve o anki ev arkadaşına gider. Evden
-- ayrılmış kişinin adı değişince eski evine haber gitmez. household_changed alan
-- uygulama görevleri de yeniden okuduğu için ayrıca tasks_changed gerekmez.
create function private.notify_name_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify_users('household_changed', array(
    select new.id
    union
    select m.user_id
    from public.household_members me
    join public.household_members m on m.household_id = me.household_id
    where me.user_id = new.id
  ));
  return null;
end;
$$;

create trigger notify_name_update after update on public.profiles
for each row when (old.display_name is distinct from new.display_name)
execute function private.notify_name_changed();

revoke all on function
  private.update_display_name(text),
  private.notify_name_changed(),
  public.update_display_name(text)
from public, anon, authenticated, service_role;
grant execute on function private.update_display_name(text), public.update_display_name(text)
to authenticated;
