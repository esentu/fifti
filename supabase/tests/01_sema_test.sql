-- Şema, RLS ve yetkiler. Sorgular bütün tabloları tarar; ileride eklenen bir
-- tablo RLS'siz kalırsa ya da fazladan yetki alırsa bu dosya kırılır.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

select columns_are('public', 'profiles',
  array['id', 'display_name', 'created_at'], 'profiles sütunları');
select columns_are('public', 'households',
  array['id', 'name', 'type', 'create_request_id', 'created_at'], 'households sütunları');
select columns_are('public', 'household_members',
  array['id', 'household_id', 'user_id', 'slot', 'joined_at'], 'household_members sütunları');
select columns_are('private', 'household_invites',
  array['household_id', 'code', 'created_at', 'expires_at', 'used_at'], 'household_invites sütunları');
select columns_are('private', 'join_attempts',
  array['id', 'user_id', 'ip', 'attempted_at'], 'join_attempts sütunları');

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
  $$select r.rol, n.nspname || '.' || c.relname, y.yetki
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
    order by 1, (n.nspname || '.' || c.relname) collate "C", 3$$,
  $$values
    ('authenticated', 'public.household_members', 'SELECT'),
    ('authenticated', 'public.households', 'SELECT'),
    ('authenticated', 'public.profiles', 'SELECT')$$,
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

select is_empty(
  $$select n.nspname, p.proname, r.rol
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    cross join (values ('anon'), ('authenticated')) r(rol)
    where n.nspname in ('public', 'private')
      and has_function_privilege(r.rol, p.oid, 'EXECUTE')
      and not (r.rol = 'authenticated' and p.proname = 'current_household_id')$$,
  'İstemci rolleri yalnızca politika yardımcısını çağırabilir'
);

select is_empty(
  $$select p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.prosecdef
      and not coalesce(p.proconfig, '{}') @> array['search_path=""']$$,
  'Security definer fonksiyonlarda search_path boş'
);

select * from finish();
rollback;
