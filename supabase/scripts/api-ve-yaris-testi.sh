#!/usr/bin/env bash
# pgTAP'ın gösteremediği iki şeyi yerel Supabase'te dener:
#   1. Gerçek kayıt ve silme yolu (Auth servisi) ile API'nin dışarıya kapalı olması
#   2. İki bağlantıdan aynı anda gelen işlemler
# Ev fonksiyonları (#6) için ikisi de burada: gerçek oturumlar ve yarışlar.
# Çalışan bir yerel Supabase ister: supabase start
set -euo pipefail

# Yalnızca yerel ortamın herkesçe bilinen anahtarları; ekrana yazılmaz.
eval "$(supabase status -o env 2>/dev/null | grep -E '^(API_URL|DB_URL|ANON_KEY|SERVICE_ROLE_KEY)=')"
case "$API_URL" in
  http://127.0.0.1:*|http://localhost:*) ;;
  *) echo "Bu betik yalnızca yerel Supabase'e karşı çalışır." >&2; exit 1 ;;
esac

hata=0
gecici=$(mktemp -d)
yanit=$gecici/yanit
trap 'rm -rf "$gecici"' EXIT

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
# İşlemlerin son satırları $gecici/ilk ve $gecici/ikinci dosyalarına yazılır.
yaris() { # ilk SQL, ikinci SQL, [ikincisi beklerken ilk işlemin çalıştıracağı SQL]
  local boru ilk ikinci sonuc=f
  boru=$gecici/boru
  mkfifo "$boru"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -qAtX <"$boru" >"$gecici/ilk" 2>&1 &
  ilk=$!
  exec 3>"$boru"
  rm "$boru"
  # Ad değişikliği, ilk SQL'in bittiğini ve işlemin açık olduğunu gösterir.
  echo "begin; $1; set application_name = 'ilk-hazir';" >&3
  if [ "$(bekle "select 1 from pg_stat_activity where application_name = 'ilk-hazir'" "$ilk")" = t ]; then
    PGAPPNAME=ikinci psql "$DB_URL" -qAtX -c "$2" >"$gecici/ikinci" 2>&1 3>&- &
    ikinci=$!
    sonuc=$(bekle "select 1 from pg_stat_activity where application_name = 'ikinci' and wait_event_type = 'Lock'" "$ikinci")
    echo "${3:+$3;} commit;" >&3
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

echo "# Ev fonksiyonları: gerçek oturumlar"
oturum() { # ad; oturum belgesini yazar
  kayit "{\"email\":\"$1@example.com\",\"password\":\"deneme-1234\",\"data\":{\"display_name\":\"$1\"}}" >/dev/null
  jq -r '.access_token // empty' "$yanit"
}
cagir() { # jwt, fonksiyon, gövde, ek curl seçenekleri; durum kodunu yazar
  local jwt=$1 fonksiyon=$2 govde=$3
  shift 3
  istek POST "/rest/v1/rpc/$fonksiyon" "$jwt" "$govde" "$@"
}
alan() { jq -r "$1" "$yanit"; }
kimlik() { sql "select id from auth.users where email = '$1@example.com'"; }
deneme() { sql 'select count(*) from private.join_attempts'; }

A=$(oturum ayse); B=$(oturum baris); C=$(oturum cem); D=$(oturum deniz)
esit "oturumsuz çağrı reddedilir" 401 "$(cagir "$ANON_KEY" get_my_household '{}')"
esit "A ev kurar" 200 "$(cagir "$A" create_household '{"p_name":"A evi","p_type":"couple","p_request_id":"aaaaaaaa-0000-0000-0000-00000000000a"}')"
EV_A=$(alan .household.id); KOD_A=$(alan .household.invite.code)
esit "B ev kurar" 200 "$(cagir "$B" create_household '{"p_name":"B evi","p_type":"family","p_request_id":"aaaaaaaa-0000-0000-0000-00000000000b"}')"
EV_B=$(alan .household.id); KOD_B=$(alan .household.invite.code)

# G.3: arayüz atlanarak
cagir "$B" get_my_household '{}' >/dev/null
esit "B yalnızca kendi evini alır" "$EV_B B evi 1" "$(alan '"\(.household.id) \(.household.name) \(.household.members | length)"')"
istek GET "/rest/v1/households?select=id,name&id=eq.$EV_A" "$B" '' >/dev/null
esit "B, A'nın evini okuyamaz" '[]' "$(jq -c . "$yanit")"
istek GET "/rest/v1/household_members?select=id&household_id=eq.$EV_A" "$B" '' >/dev/null
esit "B, A'nın üyelerini okuyamaz" '[]' "$(jq -c . "$yanit")"
istek GET '/rest/v1/profiles?select=display_name' "$B" '' >/dev/null
esit "B yalnızca kendi adını okur" '[{"display_name":"baris"}]' "$(jq -c . "$yanit")"
esit "B, A'nın evini değiştiremez" 403 "$(istek PATCH "/rest/v1/households?id=eq.$EV_A" "$B" '{"name":"x"}')"
cagir "$B" delete_household "{\"p_household_id\":\"$EV_A\"}" >/dev/null
esit "B, A'nın evini silemez" not_member "$(alan .error)"
cagir "$B" renew_invite_code "{\"p_current_code\":\"$KOD_A\"}" >/dev/null
esit "B, A'nın koduyla kod yenileyemez" "$KOD_B" "$(alan .invite.code)"
cagir "$A" get_my_household '{}' >/dev/null
esit "A'nın evi ve kodu değişmedi" "$EV_A A evi $KOD_A" "$(alan '"\(.household.id) \(.household.name) \(.household.invite.code)"')"
esit "private fonksiyon API'de yok" 404 "$(cagir "$A" purge_join_attempts '{}')"

echo "# Deneme sayacı API üzerinden kalıcı"
esit "yanlış kod normal yanıttır" 200 "$(cagir "$C" join_household '{"p_code":"zzzzzz"}' -H 'cf-connecting-ip: 192.0.2.10')"
esit "yanlış kod E3 verir" invalid_code "$(alan .error)"
esit "deneme ve IP kaydedildi" 192.0.2.10 "$(sql 'select host(ip) from private.join_attempts')"
cagir "$C" join_household '{"p_code":"zzzzzz"}' -H 'Prefer: tx=rollback' >/dev/null
esit "tx=rollback denemeyi geri almaz" 2 "$(deneme)"

# İstemci sonucu süzerek yanlış kodu hataya düşürebilseydi hem sonucu öğrenir
# hem de denemeyi geri aldırırdı. Yanlış ve doğru kod aynı yanıtı almalı.
sql 'truncate private.join_attempts'
sizinti() { # açıklama, sorgu, Accept
  local yanlis dogru
  yanlis="$(cagir "$C" "join_household?$2" '{"p_code":"ZZZZZZ"}' -H "Accept: $3") $(cat "$yanit")"
  dogru="$(cagir "$C" "join_household?$2" "{\"p_code\":\"$KOD_A\"}" -H "Accept: $3") $(cat "$yanit")"
  esit "$1: yanıt sonucu ele vermez" "$yanlis" "$dogru"
  esit "$1: istek reddedilir" 400 "${dogru%% *}"
}
TEK='application/vnd.pgrst.object+json'
sizinti "satır süzgeci" 'pgrst_scalar-%3E%3Eok=eq.true' "$TEK"
sizinti "sütun dönüşümü" 'select=pgrst_scalar:pgrst_scalar-%3E%3Eerror::int' application/json
sizinti "yıldızla birlikte dönüşüm" 'select=*,x:pgrst_scalar-%3E%3Eerror::int' application/json
sizinti "sıralama" 'order=pgrst_scalar-%3E%3Eerror' application/json
sizinti "taklit metin" "select=x:pgrst_scalar-%3E%3E%22FROM%20(SELECT%20pgrst_source.*%20FROM%20pgrst_source)%20_postgrest_t%22" application/json
esit "süzgeçli isteklerle eve girilmedi" 1 "$(sql "select count(*) from public.household_members where household_id = '$EV_A'")"
# İstemci kitaplığının ekleyebileceği zararsız biçimler çalışmaya devam eder.
esit "tek nesne isteği çalışır" 200 "$(cagir "$C" join_household '{"p_code":"ZZZZZZ"}' -H "Accept: $TEK")"
esit "select=* çalışır" 200 "$(cagir "$C" 'join_household?select=*' '{"p_code":"ZZZZZZ"}')"
esit "ikisi de sayılır" 2 "$(deneme)"

paralel() { # istek sayısı, jwt'ler; istekleri aynı anda gönderir, sonuçları sayar
  local adet=$1 i
  shift
  local belgeler=("$@") surecler=()
  for ((i = 0; i < adet; i++)); do
    curl -sS -o "$gecici/p$i" -X POST "$API_URL/rest/v1/rpc/join_household" -H "apikey: $ANON_KEY" \
      -H "Authorization: Bearer ${belgeler[i % ${#belgeler[@]}]}" -H 'Content-Type: application/json' \
      -H 'cf-connecting-ip: 192.0.2.20' -d '{"p_code":"ZZZZZZ"}' &
    surecler+=($!)
  done
  wait "${surecler[@]}"
  cat "$gecici"/p[0-9]* | jq -r .error | sort | uniq -c | awk '{print $2"="$1}' | paste -sd ' ' -
  rm -f "$gecici"/p[0-9]*
}
sql 'truncate private.join_attempts'
esit "tek hesaptan aynı anda 20 istekte sınır 5" "invalid_code=5 too_many_attempts=15" "$(paralel 20 "$C")"
sql 'truncate private.join_attempts'
esit "aynı IP'den iki hesapla aynı anda sınır 5" "invalid_code=5 too_many_attempts=15" "$(paralel 20 "$C" "$D")"
cagir "$C" join_household "{\"p_code\":\"$KOD_A\"}" -H 'cf-connecting-ip: 192.0.2.20' >/dev/null
esit "sınırdayken doğru kod da reddedilir" too_many_attempts "$(alan .error)"
sql 'truncate private.join_attempts'

cagir "$C" join_household "{\"p_code\":\"$KOD_A\"}" >/dev/null
esit "C doğru kodla A'nın evine katılır" "$EV_A ayse,cem" "$(alan '"\(.household.id) \([.household.members[].display_name] | join(","))"')"

echo "# Ev fonksiyonları: aynı anda işlemler"
P1=$(kimlik ayse); P2=$(kimlik baris); P3=$(kimlik cem); P4=$(kimlik deniz)
kisi() { echo "select set_config('request.jwt.claim.sub', '$1', true); select public.$2"; } # kişi, çağrı
kur() { kisi "$1" "create_household('Ev', 'couple', '$2')"; }
katil() { kisi "$1" "join_household('$KOD')"; }
yenile() { kisi "$1" "renew_invite_code('$KOD')"; }
evsil() { kisi "$1" "delete_household('$EV')"; }
hesapsil() { echo "delete from auth.users where id = '$1'"; }
sonuc() { tail -n 1 "$gecici/$1" | jq -r 'if .ok then "ok" else .error end' 2>/dev/null || tail -n 3 "$gecici/$1"; }
uyeler() { sql "select coalesce(string_agg(p.display_name, ',' order by m.slot), 'yok') from public.household_members m join public.profiles p on p.id = m.user_id"; }
# Bütün evleri siler; P1'e yeni ev kurar, diğerleri evsiz kalır.
sifirla() {
  sql 'delete from public.households; truncate private.join_attempts'
  sql "$(kur "$P1" "$(sql 'select gen_random_uuid()')")" >/dev/null
  EV=$(sql 'select id from public.households')
  KOD=$(sql 'select code from private.household_invites')
}
cakisti() { esit "$1: gerçekten çakıştı" t "$(yaris "$2" "$3" "${4:-}")"; }

R1=bbbbbbbb-0000-0000-0000-000000000001; R2=bbbbbbbb-0000-0000-0000-000000000002
sql 'delete from public.households'
cakisti "aynı kurma isteği" "$(kur "$P1" $R1)" "$(kur "$P1" $R1)"
esit "ikisi de aynı evi döndürür (H4.4)" "$(tail -n 1 "$gecici/ilk")" "$(tail -n 1 "$gecici/ikinci")"
esit "tek ev kuruldu" 1 "$(sql 'select count(*) from public.households')"
sql 'delete from public.households'
cakisti "farklı iki kurma" "$(kur "$P1" $R1)" "$(kur "$P1" $R2)"
esit "ikincisi E6 alır" already_in_household "$(sonuc ikinci)"
esit "yine tek ev var" 1 "$(sql 'select count(*) from public.households')"

sifirla
cakisti "iki kişi aynı kodla" "$(katil "$P2")" "$(katil "$P3")"
esit "biri katılır, diğeri E5 alır (H6.5)" "ok household_full" "$(sonuc ilk) $(sonuc ikinci)"
esit "evde iki kişi var" ayse,baris "$(uyeler)"

sifirla
cakisti "aynı kişi iki kez katılır" "$(katil "$P2")" "$(katil "$P2")"
esit "yineleme hata vermez (E.4)" "ok ok" "$(sonuc ilk) $(sonuc ikinci)"

sifirla
cakisti "önce katılma, sonra silme" "$(katil "$P2")" "$(evsil "$P1")"
esit "silme E10 alır (H7.5)" "ok household_not_empty" "$(sonuc ilk) $(sonuc ikinci)"
esit "ev iki üyeyle kalır" ayse,baris "$(uyeler)"

sifirla
cakisti "önce silme, sonra katılma" "$(evsil "$P1")" "$(katil "$P2")"
esit "katılan E3 alır (H7.5)" "ok invalid_code" "$(sonuc ilk) $(sonuc ikinci)"
esit "ev ve üyelik kalmaz" "0 yok" "$(sql 'select count(*) from public.households') $(uyeler)"

sifirla
cakisti "önce katılma, sonra yenileme" "$(katil "$P2")" "$(yenile "$P1")"
esit "yenileme E11 alır (H5.6)" "ok household_full" "$(sonuc ilk) $(sonuc ikinci)"
esit "yeni kod oluşmaz" "$KOD" "$(sql 'select code from private.household_invites')"

sifirla
cakisti "önce yenileme, sonra eski kodla katılma" "$(yenile "$P1")" "$(katil "$P2")"
esit "eski kod E3 alır (H5.4)" "ok invalid_code" "$(sonuc ilk) $(sonuc ikinci)"

sifirla
cakisti "çift yenileme" "$(yenile "$P1")" "$(yenile "$P1")"
esit "ikisi de aynı kodu döndürür" "$(tail -n 1 "$gecici/ilk")" "$(tail -n 1 "$gecici/ikinci")"

# Hesap silme önce profili ve üyeliği, sonra evi kilitler. İlk işlem bu yolun
# ortasında durur; ev silme evi önce kilitleseydi ikisi birbirini beklerdi.
sifirla
cakisti "hesap silmenin ortasında ev silme" \
  "select 1 from public.profiles where id = '$P1' for update; select 1 from public.household_members where user_id = '$P1' for update" \
  "$(evsil "$P1")" "$(hesapsil "$P1")"
esit "hesap ve ev silinir, deadlock olmaz" "0 0" "$(sql "select count(*) filter (where id = '$P1') from auth.users") $(sql 'select count(*) from public.households')"
esit "hesapsız kalan istek reddedilir" 1 "$(grep -c 'Hesap bulunamadı' "$gecici/ikinci")"
P1=$P4

sifirla
cakisti "ev silerken hesap silme" "$(evsil "$P1")" "$(hesapsil "$P1")"
esit "ikisi de tamamlanır" "0 0" "$(sql "select count(*) filter (where id = '$P1') from auth.users") $(sql 'select count(*) from public.households')"

# Kalan iki kişi: P2 ve P3.
P1=$P2
sifirla
cakisti "önce hesap silme, sonra katılma" "$(hesapsil "$P1")" "$(katil "$P3")"
esit "katılan E3 alır, sahipsiz eve girilmez" "invalid_code yok" "$(sonuc ikinci) $(uyeler)"
oturum elif >/dev/null; P1=$(kimlik elif)
sifirla
cakisti "önce katılma, sonra hesap silme" "$(katil "$P3")" "$(hesapsil "$P1")"
esit "ev katılanla kalır" cem "$(uyeler)"

echo "# Karışık yük"
# Üç kişi aynı evde rastgele sırayla işlem yapar. Beklenen hatalar serbest;
# deadlock ve bozuk durum değil.
oturum fatma >/dev/null; oturum gul >/dev/null
P1=$(kimlik fatma); P2=$(kimlik gul)
: >"$gecici/yuk"
for ((tur = 0; tur < 25; tur++)); do
  sifirla
  sql "insert into private.join_attempts (user_id, attempted_at) select id, now() - interval '2 hours' from public.profiles"
  surecler=()
  for is in "$(katil "$P2")" "$(katil "$P3")" "$(evsil "$P1")" "$(yenile "$P1")" "$(kur "$P2" $R1)" \
    "begin; $(hesapsil "$P3"); rollback"; do
    psql "$DB_URL" -qAtX -c "$is" >>"$gecici/yuk" 2>&1 &
    surecler+=($!)
  done
  wait "${surecler[@]}" || true
  bozuk=$(sql "select count(*) from public.households h
    where (select count(*) from public.household_members m where m.household_id = h.id) not in (1, 2)")
  [ "$bozuk" = 0 ] || { esit "tur $tur: her evde 1 ya da 2 üye" 0 "$bozuk"; break; }
done
esit "karışık yükte beklenmeyen hata yok" 0 "$(grep -c ERROR "$gecici/yuk" || true)"
if grep -q ERROR "$gecici/yuk"; then grep -A3 ERROR "$gecici/yuk" | sort | uniq -c | head -20; fi
esit "veritabanı deadlock kaydetmedi" 0 "$(sql "select deadlocks from pg_stat_database where datname = current_database()")"

echo "# Zamanlanmış silme"
esit "cron şeması API'de istenemez" 406 "$(istek GET /rest/v1/job "$B" '' -H 'Accept-Profile: cron')"
sql "truncate private.join_attempts;
     insert into private.join_attempts (ip, attempted_at) values
       ('192.0.2.1', now() - interval '2 hours'), ('192.0.2.2', now())"
# Saatlik iş, beklememek için kısa süreliğine her saniye çalıştırılır.
zamanla() { sql "select cron.alter_job((select jobid from cron.job where jobname = 'purge-join-attempts'), schedule := '$1')" >/dev/null; }
zamanla '1 second'
esit "katılma isteği olmadan eski IP silinir" t \
  "$(bekle "select 1 where not exists (select 1 from private.join_attempts where ip = '192.0.2.1')")"
esit "yeni IP kaydı kalır" 192.0.2.2 "$(sql 'select host(ip) from private.join_attempts')"
zamanla '17 * * * *'

exit "$hata"
