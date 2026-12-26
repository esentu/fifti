#!/usr/bin/env bash
# pgTAP'ın gösteremediği iki şeyi yerel Supabase'te dener:
#   1. Gerçek kayıt ve silme yolu (Auth servisi) ile API'nin dışarıya kapalı olması
#   2. İki bağlantıdan aynı anda gelen işlemler
# Çalışan bir yerel Supabase ister: supabase start
set -euo pipefail

# Yalnızca yerel ortamın herkesçe bilinen anahtarları; ekrana yazılmaz.
eval "$(supabase status -o env 2>/dev/null | grep -E '^(API_URL|DB_URL|ANON_KEY|SERVICE_ROLE_KEY)=')"
case "$API_URL" in
  http://127.0.0.1:*|http://localhost:*) ;;
  *) echo "Bu betik yalnızca yerel Supabase'e karşı çalışır." >&2; exit 1 ;;
esac

hata=0
yanit=$(mktemp)
trap 'rm -f "$yanit"' EXIT

esit() { # açıklama, beklenen, gelen
  if [ "$2" = "$3" ]; then
    echo "ok - $1"
  else
    echo "HATA - $1 (beklenen: $2, gelen: $3)"
    hata=1
  fi
}
sql() { psql "$DB_URL" -v ON_ERROR_STOP=1 -qAtX -c "$1"; }
istek() { # yöntem, yol, jwt, gövde, ek curl seçenekleri; durum kodunu yazar
  local yontem=$1 yol=$2 jwt=$3 govde=$4
  shift 4
  curl -sS -o "$yanit" -w '%{http_code}' -X "$yontem" "$API_URL$yol" \
    -H "apikey: $ANON_KEY" -H "Authorization: Bearer $jwt" \
    -H 'Content-Type: application/json' ${govde:+-d "$govde"} "$@"
}
kayit() { istek POST /auth/v1/signup "$ANON_KEY" "$1"; }

echo "# Kayıt"
esit "adla kayıt" 200 "$(kayit '{"email":"a@example.com","password":"deneme-1234","data":{"display_name":"  Ayşe "}}')"
JWT=$(jq -r '.access_token // empty' "$yanit")
KISI=$(jq -r '.user.id // empty' "$yanit")
if [ -z "$JWT" ]; then echo "HATA - kayıt oturum açmadı"; exit 1; fi
esit "profil API'den okunur" 200 "$(istek GET '/rest/v1/profiles?select=display_name' "$JWT" '')"
esit "ad temizlenerek yazıldı" '[{"display_name":"Ayşe"}]' "$(jq -c . "$yanit")"
esit "adsız kayıt reddedilir" 500 "$(kayit '{"email":"b@example.com","password":"deneme-1234"}')"
esit "boşluk adla kayıt reddedilir" 500 "$(kayit '{"email":"c@example.com","password":"deneme-1234","data":{"display_name":"  "}}')"
esit "reddedilen kayıttan hesap kalmaz" 1 "$(sql 'select count(*) from auth.users')"

echo "# API'nin kapalı yerleri"
esit "kod tablosu API'de yok" 404 "$(istek GET /rest/v1/household_invites "$JWT" '')"
esit "deneme tablosu API'de yok" 404 "$(istek GET /rest/v1/join_attempts "$JWT" '')"
esit "private şema istenemez" 406 "$(istek GET /rest/v1/household_invites "$JWT" '' -H 'Accept-Profile: private')"
esit "oturumsuz okuma reddedilir" 401 "$(istek GET '/rest/v1/profiles?select=id' "$ANON_KEY" '')"
esit "ev doğrudan kurulamaz" 403 "$(istek POST /rest/v1/households "$JWT" '{"name":"Ev","type":"couple"}')"

echo "# Auth servisiyle hesap silme"
sql "with h as (insert into public.households (name, type, create_request_id)
       values ('Ev', 'couple', gen_random_uuid()) returning id)
     insert into public.household_members (household_id, user_id, slot) select id, '$KISI', 1 from h"
esit "hesap silinir" 200 "$(curl -sS -o "$yanit" -w '%{http_code}' -X DELETE \
  "$API_URL/auth/v1/admin/users/$KISI" -H "apikey: $SERVICE_ROLE_KEY" -H "Authorization: Bearer $SERVICE_ROLE_KEY")"
esit "profil ve ev de silinir" 0 "$(sql 'select (select count(*) from public.profiles) + (select count(*) from public.households)')"

echo "# Aynı anda işlemler"
U1=11111111-1111-1111-1111-111111111111
U2=22222222-2222-2222-2222-222222222222
U3=33333333-3333-3333-3333-333333333333
EV=aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa
sql "insert into auth.users (id, email, raw_user_meta_data) values
       ('$U1', 'y1@example.com', '{\"display_name\": \"Bir\"}'),
       ('$U2', 'y2@example.com', '{\"display_name\": \"Iki\"}'),
       ('$U3', 'y3@example.com', '{\"display_name\": \"Uc\"}');
     insert into public.households (id, name, type, create_request_id) values ('$EV', 'Ev', 'couple', gen_random_uuid());
     insert into public.household_members (household_id, user_id, slot) values ('$EV', '$U1', 1)"

# Koşul doğru olana kadar kısa aralıklarla sorar; en çok 20 saniye bekler.
# Süreç numarası verilirse o süreç bitince de vazgeçer. Çıktı: t ya da f.
bekle() { # koşul SQL'i, [süreç]
  local son=$((SECONDS + 20)) surec=${2:-}
  while [ "$SECONDS" -lt "$son" ]; do
    if [ "$(sql "select exists ($1)")" = t ]; then echo t; return; fi
    if [ -n "$surec" ] && ! kill -0 "$surec" 2>/dev/null; then break; fi
    sleep 0.1
  done
  echo f
}

# İlk işlem, ikincisi kilitte beklerken görülene kadar açık tutulur, sonra
# kaydedilir. Çıktı: ikinci işlemin beklediği görüldüyse t, yoksa f.
yaris() { # ilk SQL, ikinci SQL
  local boru ilk ikinci sonuc=f
  boru=$(mktemp -u)
  mkfifo "$boru"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -qAtX <"$boru" >/dev/null 2>&1 &
  ilk=$!
  exec 3>"$boru"
  rm "$boru"
  # Ad değişikliği, ilk SQL'in bittiğini ve işlemin açık olduğunu gösterir.
  echo "begin; $1; set application_name = 'ilk-hazir';" >&3
  if [ "$(bekle "select 1 from pg_stat_activity where application_name = 'ilk-hazir'" "$ilk")" = t ]; then
    PGAPPNAME=ikinci psql "$DB_URL" -qAtX -c "$2" >/dev/null 2>&1 3>&- &
    ikinci=$!
    sonuc=$(bekle "select 1 from pg_stat_activity where application_name = 'ikinci' and wait_event_type = 'Lock'" "$ikinci")
    echo "commit;" >&3
    exec 3>&-
    wait "$ikinci" || true
  else
    exec 3>&-
  fi
  wait "$ilk" || true
  echo "$sonuc"
}

# Kontrol: birbirini beklemeyen iki işlem çakışma sayılmamalı.
esit "çakışmayan işlemler ayırt ediliyor" f "$(yaris "select 1" "select 1")"

ekle="insert into public.household_members (household_id, user_id, slot) values ('$EV',"
esit "iki katılma gerçekten çakıştı" t "$(yaris "$ekle '$U2', 2)" "$ekle '$U3', 2)")"
esit "son koltuğa yalnızca biri oturdu" "$U1,$U2" "$(sql "select string_agg(user_id::text, ',' order by slot) from public.household_members")"

esit "iki hesap silme gerçekten çakıştı" t "$(yaris "delete from auth.users where id = '$U1'" "delete from auth.users where id = '$U2'")"
esit "iki üye de silindi" 0 "$(sql 'select count(*) from public.household_members')"
esit "üyesiz ev kalmadı" 0 "$(sql 'select count(*) from public.households')"

sql "delete from auth.users where id = '$U3'"
exit "$hata"
