-- Şema, RLS ve yetkiler. Sorgular bütün tabloları tarar; ileride eklenen bir
-- tablo RLS'siz kalırsa ya da fazladan yetki alırsa bu dosya kırılır.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

select columns_are('public', 'profiles',
  array['id', 'display_name', 'created_at'], 'profiles sütunları');
select columns_are('public', 'households',
  array['id', 'name', 'type', 'create_request_id', 'created_at', 'timezone', 'game_enabled'], 'households sütunları');
select columns_are('public', 'household_members',
  array['id', 'household_id', 'user_id', 'slot', 'joined_at'], 'household_members sütunları');
select columns_are('private', 'household_invites',
  array['household_id', 'code', 'created_at', 'expires_at', 'used_at'], 'household_invites sütunları');
select columns_are('private', 'join_attempts',
  array['id', 'user_id', 'ip', 'attempted_at'], 'join_attempts sütunları');
select columns_are('private', 'tasks',
  array['id', 'household_id', 'title', 'difficulty', 'repeat', 'weekday', 'month_day', 'start_date',
    'assignee_member_id', 'create_request_id', 'created_at', 'deleted_at'], 'tasks sütunları (puan yok)');
select columns_are('private', 'task_completions',
  array['id', 'task_id', 'request_id', 'period_start', 'completed_at', 'completed_on', 'together',
    'done_by', 'done_with', 'undone_at', 'difficulty', 'backfilled', 'thanked_at', 'thanked_by'],
  'task_completions sütunları (puan saklanmaz)');
select columns_are('private', 'expenses',
  array['id', 'household_id', 'create_request_id', 'amount', 'category', 'spent_on', 'note',
    'paid_from_shared', 'payer_user_id', 'created_at'], 'expenses sütunları (ekleyen tutulmaz)');
select columns_are('private', 'deleted_expenses',
  array['id', 'household_id', 'create_request_id'], 'Silinen giderden yalnızca kimlikler kalır (H17.5)');
select columns_are('private', 'expense_edits', array['expense_id', 'request_id'], 'expense_edits sütunları');
select columns_are('private', 'budgets', array['household_id', 'amount'], 'budgets sütunları');
select columns_are('private', 'budget_requests', array['household_id', 'request_id'], 'budget_requests sütunları');
select columns_are('private', 'game_setting_requests', array['household_id', 'request_id'],
  'Ayarı kimin değiştirdiği tutulmaz (H25.3)');
select columns_are('private', 'weeks', array['household_id', 'week_start', 'reached', 'reward_done'], 'weeks sütunları');
select columns_are('private', 'week_plan', array['household_id', 'task_id', 'day', 'doable_until', 'points'], 'week_plan sütunları');
select columns_are('private', 'rewards', array['id', 'household_id', 'title', 'opened_week'],
  'Ödülde yalnızca metin var: tutar, bağlantı ya da yazan kişi yok (H30.3)');
select columns_are('private', 'reward_requests', array['household_id', 'request_id'], 'reward_requests sütunları');

select columns_are('private', 'swap_requests',
  array['id', 'household_id', 'requester_user_id', 'request_id', 'week_start', 'status', 'expires_on', 'unseen'],
  'Takas isteğinde görev, gerekçe ya da zaman damgası yok');
select columns_are('private', 'swap_turns', array['household_id', 'task_id', 'day', 'assignee_member_id', 'request_id'], 'swap_turns sütunları');

select is_empty(
  $$select table_schema, table_name, column_name
    from information_schema.columns
    where table_schema in ('public', 'private')
      and (table_name || '.' || column_name) ~* '(iban|bank|card|payment|transfer|swift|cvv|odeme|kart)'$$,
  'Ödeme, kart ya da banka bilgisi tutan alan yok'
);

select is_empty(
  $$select n.nspname, c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and c.relkind in ('r', 'p')
      and not c.relrowsecurity$$,
  'RLS her tabloda açık'
);

-- Tablo ya da sütun düzeyinde verilmiş bütün yetkiler.
select results_eq(
  $$select (r.rol || ' ' || n.nspname || '.' || c.relname || ' ' || y.yetki) collate "default"
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    cross join (values ('anon'), ('authenticated'), ('service_role')) r(rol)
    cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
                       ('TRUNCATE'), ('REFERENCES'), ('TRIGGER'), ('MAINTAIN')) y(yetki)
    where n.nspname in ('public', 'private')
      and c.relkind in ('r', 'p', 'v', 'm')
      and case
        when y.yetki in ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES')
          then has_any_column_privilege(r.rol, c.oid, y.yetki)
        else has_table_privilege(r.rol, c.oid, y.yetki)
      end
    order by 1$$,
  array[
    'authenticated public.household_members SELECT',
    'authenticated public.households SELECT',
    'authenticated public.profiles SELECT'
  ],
  'Verilen tek yetki: authenticated için public tabloları okuma'
);

select ok(
  not has_column_privilege('authenticated', 'public.households', 'create_request_id', 'SELECT'),
  'create_request_id istemciye açık değil'
);

select ok(
  not has_schema_privilege('anon', 'private', 'USAGE'),
  'anon private şemaya giremez'
);

select results_eq(
  $$select (r.rol || ' ' || n.nspname || '.' || p.proname) collate "default"
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    cross join (values ('anon'), ('authenticated'), ('service_role')) r(rol)
    where n.nspname in ('public', 'private')
      and has_function_privilege(r.rol, p.oid, 'EXECUTE')
    order by 1$$,
  $$select 'authenticated ' || f from (values
      ('private.complete_task'), ('private.create_household'), ('private.create_task'),
      ('private.current_household_id'), ('private.delete_household'), ('private.delete_task'),
      ('private.get_my_household'), ('private.get_tasks'), ('private.join_household'), ('private.leave_household'),
      ('private.renew_invite_code'), ('private.thank_completion'), ('private.undo_completion'), ('private.update_display_name'), ('private.update_task'),
      ('public.complete_task'), ('public.create_household'), ('public.create_task'),
      ('public.delete_household'), ('public.delete_task'), ('public.get_my_household'),
      ('public.get_tasks'), ('public.join_household'), ('public.leave_household'), ('public.renew_invite_code'),
      ('public.thank_completion'), ('public.undo_completion'), ('public.update_display_name'), ('public.update_task'),
      ('private.create_expense'), ('private.delete_expense'), ('private.get_expenses'),
      ('private.remove_budget'), ('private.set_budget'), ('private.update_expense'),
      ('public.create_expense'), ('public.delete_expense'), ('public.get_expenses'),
      ('public.remove_budget'), ('public.set_budget'), ('public.update_expense'),
      ('private.get_game_setting'), ('private.get_month_chores'), ('private.set_game_enabled'),
      ('public.get_game_setting'), ('public.get_month_chores'), ('public.set_game_enabled'),
      ('private.finish_reward'), ('private.get_home_week'), ('private.remove_reward'), ('private.set_reward'),
      ('public.finish_reward'), ('public.get_home_week'), ('public.remove_reward'), ('public.set_reward'),
      ('private.accept_swap'), ('private.dismiss_swap_result'), ('private.open_swap'), ('private.reject_swap'), ('private.withdraw_swap'),
      ('public.accept_swap'), ('public.dismiss_swap_result'), ('public.open_swap'), ('public.reject_swap'), ('public.withdraw_swap')
    ) v(f) order by 1$$,
  'Yalnızca authenticated, yalnızca izin verilen fonksiyonları çağırabilir'
);

select is_empty(
  $$select p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.prosecdef
      and not coalesce(p.proconfig, '{}') @> array['search_path=""']$$,
  'Security definer fonksiyonlarda search_path boş'
);

select is_empty(
  $$select p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef$$,
  'API şemasında security definer fonksiyon yok'
);

select results_eq(
  $$select (policyname || ' ' || cmd) collate "default" from pg_policies
    where schemaname = 'realtime' and tablename = 'messages'$$,
  array['Kişi yalnızca kendi kanalını dinler SELECT'],
  'Canlı bağlantıda tek izin kendi kanalını dinlemek; haber göndermek kapalı'
);

-- Tablo değişiklikleri yayınlansa silme olayları başka evlere de giderdi.
select is_empty(
  $$select schemaname, tablename from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname in ('public', 'private')$$,
  'Hiçbir tablonun değişiklikleri canlı bağlantıya yayınlanmıyor'
);

select * from finish();
rollback;
