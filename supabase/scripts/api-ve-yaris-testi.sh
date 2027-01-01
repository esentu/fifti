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

# İki gerçek işlemi yarı yolda buluşturur: başka bir bağlantı bir satırı tutar,
# ilk işlem orada bekler, ikincisi de beklemeye başlayınca satır bırakılır.
# Çıktı ve dosyalar yaris ile aynı.
arada() { # tutulan satırın SQL'i, ilk SQL, ikinci SQL
  local boru tutan ilk ikinci sonuc=f
  boru=$gecici/boru
  mkfifo "$boru"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -qAtX <"$boru" >"$gecici/tutan" 2>&1 &
  tutan=$!
  exec 3>"$boru"
  rm "$boru"
  echo "begin; $1; set application_name = 'tutan-hazir';" >&3
  if [ "$(bekle "select 1 from pg_stat_activity where application_name = 'tutan-hazir'" "$tutan")" = t ]; then
    PGAPPNAME=ilk psql "$DB_URL" -qAtX -c "$2" >"$gecici/ilk" 2>&1 3>&- &
    ilk=$!
    sonuc=$(bekle "select 1 from pg_stat_activity where application_name = 'ilk' and wait_event_type = 'Lock'" "$ilk")
    PGAPPNAME=ikinci psql "$DB_URL" -qAtX -c "$3" >"$gecici/ikinci" 2>&1 3>&- &
    ikinci=$!
    [ "$(bekle "select 1 from pg_stat_activity where application_name = 'ikinci' and wait_event_type = 'Lock'" "$ikinci")" = t ] || sonuc=f
    echo "commit;" >&3
    exec 3>&-
    wait "$ilk" || true
    wait "$ikinci" || true
  else
    exec 3>&-
  fi
  wait "$tutan" || true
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
esit "B, A'nın evinin durduğunu öğrenemez" '{"ok":true}' "$(jq -c . "$yanit")"
esit "B, A'nın evini silemez" 1 "$(sql "select count(*) from public.households where id = '$EV_A'")"
cagir "$B" renew_invite_code "{\"p_current_code\":\"$KOD_A\"}" >/dev/null
esit "B, A'nın koduyla kod yenileyemez" "$KOD_B" "$(alan .invite.code)"
cagir "$A" get_my_household '{}' >/dev/null
esit "A'nın evi ve kodu değişmedi" "$EV_A A evi $KOD_A" "$(alan '"\(.household.id) \(.household.name) \(.household.invite.code)"')"
esit "private fonksiyon API'de yok" 404 "$(cagir "$A" purge_join_attempts '{}')"

echo "# Görevler: API ve yalıtım"
esit "dört değerli kurma isteği çalışır" 200 "$(cagir "$D" create_household '{"p_name":"D evi","p_type":"couple","p_request_id":"aaaaaaaa-0000-0000-0000-00000000000d","p_timezone":"Europe/Berlin"}')"
esit "saat dilimi saklandı" Europe/Berlin "$(sql "select timezone from public.households where name = 'D evi'")"
cagir "$D" delete_household "{\"p_household_id\":\"$(alan .household.id)\"}" >/dev/null
govde() { jq -cn "$@"; } # iç içe tırnaktan kaçınmak için gövdeyi jq kurar
ekle=$(govde --arg ev "$EV_A" '{p_household_id: $ev, p_title: "Çöp", p_difficulty: "easy", p_repeat: "daily",
  p_request_id: "cccccccc-0000-0000-0000-000000000001"}')
esit "seçimsiz görev eklenir" 200 "$(cagir "$A" create_task "$ekle")"
GOREV_A=$(alan .task.id)
tamamla=$(govde --arg id "$GOREV_A" --arg gun "$(alan .task.due_on)" '{p_task_id: $id, p_due_on: $gun, p_together: false,
  p_request_id: "cccccccc-0000-0000-0000-000000000002"}')
esit "A tamamlar" "200 done" "$(cagir "$A" complete_task "$tamamla") $(alan .task.status)"
geri=$(govde --arg id "$(alan .task.last_completion.id)" '{p_completion_id: $id}')
sil=$(govde --arg id "$GOREV_A" '{p_task_id: $id}')
duzenle=$(govde --arg id "$GOREV_A" '{p_task_id: $id, p_title: "x", p_difficulty: "easy", p_repeat: "daily",
  p_weekday: null, p_month_day: null, p_assignee_member_id: null}')
cagir "$B" get_tasks '{}' >/dev/null
esit "B yalnızca kendi listesini alır" "$EV_B 0" "$(alan '"\(.household_id) \(.tasks | length)"')"
cagir "$B" complete_task "$tamamla" >/dev/null
esit "B, A'nın görevini tamamlayamaz" not_found "$(alan .error)"
cagir "$B" undo_completion "$geri" >/dev/null
esit "B, A'nın kaydını geri alamaz" not_found "$(alan .error)"
cagir "$B" delete_task "$sil" >/dev/null
esit "B, A'nın görevini silemez" not_found "$(alan .error)"
cagir "$B" update_task "$duzenle" >/dev/null
esit "B, A'nın görevini düzenleyemez" not_found "$(alan .error)"
eksik=$(jq -c 'del(.p_weekday)' <<<"$duzenle")
esit "eksik alanlı düzenleme reddedilir" 404 "$(cagir "$A" update_task "$eksik")"
esit "günsüz tamamlama reddedilir" 404 "$(cagir "$A" complete_task "$(jq -c 'del(.p_due_on)' <<<"$tamamla")")"
for tablo in tasks task_completions; do
  esit "$tablo tablosu API'de yok" 404 "$(istek GET "/rest/v1/$tablo" "$A" '')"
done
esit "oturumsuz liste alınamaz" 401 "$(cagir "$ANON_KEY" get_tasks '{}')"

echo "# Giderler: API ve yalıtım"
cagir "$A" get_expenses '{}' >/dev/null
BUGUN=$(alan .today)
gider=$(govde --arg ev "$EV_A" --arg gun "$BUGUN" '{p_household_id: $ev, p_amount: 12550, p_category: "groceries",
  p_spent_on: $gun, p_payer: "shared", p_request_id: "dddddddd-0000-0000-0000-000000000001"}')
esit "notsuz gider eklenir" "200 12550 shared" "$(cagir "$A" create_expense "$gider") $(alan '"\(.expense.amount) \(.expense.payer.kind)"')"
GIDER_A=$(alan .expense.id)
esit "sınırı aşan tutar normal yanıttır" "200 invalid_input" \
  "$(cagir "$A" create_expense "$(jq -c '.p_amount = 9000000000000000 | .p_request_id = "dddddddd-0000-0000-0000-000000000009"' <<<"$gider")") $(alan .error)"
esit "ödeyensiz istek ortak hesap sayılmaz" 404 "$(cagir "$A" create_expense "$(jq -c 'del(.p_payer)' <<<"$gider")")"
gduzenle=$(govde --arg id "$GIDER_A" '{p_expense_id: $id, p_changes: {note: "Pazar"}, p_request_id: "dddddddd-0000-0000-0000-000000000002"}')
esit "yalnızca not değişir" "200 12550 Pazar" "$(cagir "$A" update_expense "$gduzenle") $(alan '"\(.expense.amount) \(.expense.note)"')"
esit "not boşaltılır" "200 null" "$(cagir "$A" update_expense "$(jq -c '.p_changes.note = null | .p_request_id = "dddddddd-0000-0000-0000-000000000003"' <<<"$gduzenle")") $(alan .expense.note)"
butce=$(govde --arg ev "$EV_A" '{p_household_id: $ev, p_amount: 1000000000, p_request_id: "dddddddd-0000-0000-0000-000000000004"}')
esit "bütçe belirlenir" "200 1000000000" "$(cagir "$A" set_budget "$butce") $(alan .budget)"
esit "tutarsız bütçe isteği reddedilir" 404 "$(cagir "$A" set_budget "$(jq -c 'del(.p_amount)' <<<"$butce")")"
cagir "$A" get_expenses "{\"p_month\":\"$BUGUN\"}" >/dev/null
esit "liste, toplam ve kalan" "1 12550 999987450" "$(alan '"\(.expenses | length) \(.total) \(.remaining)"')"
cagir "$B" get_expenses '{}' >/dev/null
esit "B yalnızca kendi giderlerini alır" "$EV_B 0 null" "$(alan '"\(.household_id) \(.total) \(.budget)"')"
cagir "$B" create_expense "$gider" >/dev/null
esit "B, A'nın ekleme isteğini yineleyemez" '{"ok":false,"error":"not_member"}' "$(jq -c '{ok, error}' "$yanit")"
cagir "$B" update_expense "$gduzenle" >/dev/null
esit "B, A'nın düzenleme isteğini yineleyemez" '{"ok":false,"error":"not_found"}' "$(jq -c '{ok, error}' "$yanit")"
cagir "$B" delete_expense "{\"p_expense_id\":\"$GIDER_A\"}" >/dev/null
esit "B, A'nın giderini silemez" not_found "$(alan .error)"
cagir "$B" set_budget "$butce" >/dev/null
esit "B, A'nın bütçe isteğini yineleyemez" not_member "$(alan .error)"
cagir "$B" remove_budget "$(jq -c 'del(.p_amount)' <<<"$butce")" >/dev/null
esit "B, A'nın bütçesini kaldıramaz" not_member "$(alan .error)"
for tablo in expenses deleted_expenses expense_edits budgets budget_requests; do
  esit "$tablo tablosu API'de yok" 404 "$(istek GET "/rest/v1/$tablo" "$A" '')"
done
esit "oturumsuz gider listesi alınamaz" 401 "$(cagir "$ANON_KEY" get_expenses '{}')"

echo "# Oyunlaştırma ve iş sayısı: API ve yalıtım"
anahtarlar() { jq -r 'keys | join(",")' "$yanit"; }
ORTAK_ALANLAR=current_month,day_ends_at,household_id,month,ok,today,total,view
oyun=$(govde --arg ev "$EV_A" '{p_household_id: $ev, p_enabled: true, p_request_id: "eeeeeeee-0000-0000-0000-000000000001"}')
esit "ayar kapalı başlar" "200 $EV_A false" "$(cagir "$A" get_game_setting '{}') $(alan '"\(.household_id) \(.game_enabled)"')"
esit "ayar açılır" "200 true" "$(cagir "$A" set_game_enabled "$oyun") $(alan .game_enabled)"
esit "değersiz ayar isteği reddedilir" 404 "$(cagir "$A" set_game_enabled "$(jq -c 'del(.p_enabled)' <<<"$oyun")")"
esit "tek üyeli evde ayar açıkken de kişi sayısı yok" "200 $ORTAK_ALANLAR" "$(cagir "$A" get_month_chores '{}') $(anahtarlar)"
esit "A evinin toplamını alır" "shared 1" "$(alan '"\(.view) \(.total)"')"
cagir "$B" get_game_setting '{}' >/dev/null
esit "B yalnızca kendi ayarını alır" "$EV_B false" "$(alan '"\(.household_id) \(.game_enabled)"')"
cagir "$B" get_month_chores '{}' >/dev/null
esit "B yalnızca kendi sayısını alır" "$EV_B 0" "$(alan '"\(.household_id) \(.total)"')"
cagir "$B" set_game_enabled "$oyun" >/dev/null
esit "B, A'nın ayar isteğini yineleyemez" '{"ok":false,"error":"not_member"}' "$(jq -c '{ok, error}' "$yanit")"
esit "ayar tablodan okunamaz" 403 "$(istek GET '/rest/v1/households?select=game_enabled' "$A" '')"
esit "ayar tablodan değiştirilemez" 403 "$(istek PATCH "/rest/v1/households?id=eq.$EV_A" "$A" '{"game_enabled":false}')"
esit "game_setting_requests tablosu API'de yok" 404 "$(istek GET /rest/v1/game_setting_requests "$A" '')"
for fonksiyon in get_game_setting get_month_chores; do
  esit "oturumsuz $fonksiyon reddedilir" 401 "$(cagir "$ANON_KEY" $fonksiyon '{}')"
done
esit "oturumsuz ayar değiştirme reddedilir" 401 "$(cagir "$ANON_KEY" set_game_enabled "$oyun")"

echo "# Evin haftası: API ve yalıtım"
KAPALI_ALANLAR=game_enabled,has_reward,household_id,ok
odul=$(govde --arg ev "$EV_A" '{p_household_id: $ev, p_title: "Film gecesi", p_request_id: "ffffffff-0000-0000-0000-000000000001"}')
esit "A ödül yazar" "200 Film gecesi" "$(cagir "$A" set_reward "$odul") $(alan .reward.title)"
ODUL=$(alan .reward.id)
esit "A haftasını alır; bu hafta hedef yok" "200 $EV_A 5 null true 100" \
  "$(cagir "$A" get_home_week '{}') $(alan '"\(.household_id) \(.points) \(.goal) \(.next_week_has_goal) \(.health.value)"')"
esit "B yalnızca kendi haftasını alır" "200 $KAPALI_ALANLAR $EV_B false" "$(cagir "$B" get_home_week '{}') $(anahtarlar) $(alan '"\(.household_id) \(.has_reward)"')"
esit "B, A'nın ödülünü yazamaz" '200 {"ok":false,"error":"not_member"}' "$(cagir "$B" set_reward "$odul") $(jq -c '{ok, error}' "$yanit")"
esit "B, A'nın ödülünü kaldıramaz" "200 not_member" "$(cagir "$B" remove_reward "$(jq -c 'del(.p_title)' <<<"$odul")") $(alan .error)"
cagir "$B" finish_reward "{\"p_reward_id\":\"$ODUL\"}" >/dev/null
esit "B, A'nın ödülüne dokunamaz" 1 "$(sql "select count(*) from private.rewards where id = '$ODUL'")"
esit "metinsiz ödül isteği reddedilir" 404 "$(cagir "$A" set_reward "$(jq -c 'del(.p_title)' <<<"$odul")")"
esit "açılmamış ödüle Yaptık denmez" "200 reward_not_open" "$(cagir "$A" finish_reward "{\"p_reward_id\":\"$ODUL\"}") $(alan .error)"
for tablo in weeks week_plan rewards reward_requests; do
  esit "$tablo tablosu API'de yok" 404 "$(istek GET "/rest/v1/$tablo" "$A" '')"
done
esit "oturumsuz get_home_week reddedilir" 401 "$(cagir "$ANON_KEY" get_home_week '{}')"
esit "oturumsuz set_reward reddedilir" 401 "$(cagir "$ANON_KEY" set_reward "$odul")"

echo "# Ad değiştirme: API"
esit "ad değişir" '200 {"ok":true,"display_name":"Barış"}' "$(cagir "$B" update_display_name '{"p_display_name":" Barış "}') $(jq -c '{ok, display_name}' "$yanit")"
istek GET '/rest/v1/profiles?select=display_name' "$B" '' >/dev/null
esit "kişi yeni adını okur" '[{"display_name":"Barış"}]' "$(jq -c . "$yanit")"
esit "geçersiz ad normal yanıttır" "200 invalid_input" "$(cagir "$B" update_display_name '{"p_display_name":"  "}') $(alan .error)"
esit "tablo doğrudan değiştirilemez" 403 "$(istek PATCH '/rest/v1/profiles?display_name=eq.Bar%C4%B1%C5%9F' "$B" '{"display_name":"x"}')"
esit "oturumsuz ad değiştirme reddedilir" 401 "$(cagir "$ANON_KEY" update_display_name '{"p_display_name":"x"}')"
cagir "$B" update_display_name '{"p_display_name":"baris"}' >/dev/null

echo "# Deneme sayacı API üzerinden kalıcı"
esit "yanlış kod normal yanıttır" 200 "$(cagir "$C" join_household '{"p_code":"zzzzzz"}' -H 'cf-connecting-ip: 192.0.2.10')"
esit "yanlış kod E3 verir" invalid_code "$(alan .error)"
esit "deneme ve IP kaydedildi" 192.0.2.10 "$(sql 'select host(ip) from private.join_attempts')"
cagir "$C" join_household '{"p_code":"zzzzzz"}' -H 'Prefer: tx=rollback' >/dev/null
esit "tx=rollback denemeyi geri almaz" 2 "$(deneme)"

# İstemci sonucu süzerek yanlış kodu hataya düşürebilseydi hem sonucu öğrenir
# hem de denemeyi geri aldırırdı. Yanlış ve doğru kod aynı yanıtı almalı.
sql 'truncate private.join_attempts'
sizinti() { # açıklama, sorgu, Accept, [beklenen durum], [Prefer]
  local yanlis dogru
  yanlis="$(cagir "$C" "join_household?$2" '{"p_code":"ZZZZZZ"}' -H "Accept: $3" -H "Prefer: ${5:-}") $(cat "$yanit")"
  dogru="$(cagir "$C" "join_household?$2" "{\"p_code\":\"$KOD_A\"}" -H "Accept: $3" -H "Prefer: ${5:-}") $(cat "$yanit")"
  esit "$1: yanıt sonucu ele vermez" "$yanlis" "$dogru"
  esit "$1: durum kodu" "${4:-400}" "${dogru%% *}"
}
TEK='application/vnd.pgrst.object+json'
sizinti "satır süzgeci" 'pgrst_scalar-%3E%3Eok=eq.true' "$TEK"
sizinti "sütun dönüşümü" 'select=pgrst_scalar:pgrst_scalar-%3E%3Eerror::int' application/json
sizinti "yıldızla birlikte dönüşüm" 'select=*,x:pgrst_scalar-%3E%3Eerror::int' application/json
sizinti "sıralama" 'order=pgrst_scalar-%3E%3Eerror' application/json
sizinti "taklit metin" "select=x:pgrst_scalar-%3E%3E%22FROM%20(SELECT%20pgrst_source.*%20FROM%20pgrst_source)%20_postgrest_t%22" application/json
sizinti "etkilenen satır sınırı" '' "$TEK" 400 'handling=strict, max-affected=0'
sizinti "sıfır satır" 'limit=0' application/json 200 # Fonksiyon hiç çalışmaz.
esit "süzgeçli isteklerle eve girilmedi" 1 "$(sql "select count(*) from public.household_members where household_id = '$EV_A'")"
# İstemci kitaplığının ekleyebileceği zararsız biçimler çalışmaya devam eder.
esit "tek nesne isteği çalışır" 200 "$(cagir "$C" join_household '{"p_code":"ZZZZZZ"}' -H "Accept: $TEK")"
esit "select=* çalışır" 200 "$(cagir "$C" 'join_household?select=*' '{"p_code":"ZZZZZZ"}')"
esit "ikisi de sayılır" 2 "$(deneme)"
cagir "$C" 'join_household?offset=1' '{"p_code":"ZZZZZZ"}' >/dev/null
cagir "$C" join_household '{"p_code":"ZZZZZZ"}' -H 'Prefer: count=exact' >/dev/null
esit "satır atlama ve satır sayısı isteği de sayılır" 4 "$(deneme)"
esit "GET ile katılma denenemez" 405 "$(istek GET '/rest/v1/rpc/join_household?p_code=ZZZZZZ' "$C" '')"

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

echo "# Yarış ve ortak görünüm: API'ye doğrudan istek (H23.2)"
esit "açıkken iki üye yarışta" "200 race 1 ayse=1,cem=0" \
  "$(cagir "$C" get_month_chores '{}') $(alan '"\(.view) \(.total) \([.members[] | "\(.display_name)=\(.count)"] | join(","))"')"
esit "katılmadan önceki ayda kişi sayısı yok" "200 $ORTAK_ALANLAR" "$(cagir "$C" get_month_chores '{"p_month":"2026-01-01"}') $(anahtarlar)"
tesekkur=$(govde --arg id "$(jq -r .p_completion_id <<<"$geri")" '{p_completion_id: $id}')
cagir "$C" get_tasks '{}' >/dev/null
esit "C satırda puanı ve teşekkür seçeneğini alır" "true 5 available" \
  "$(alan '"\(.game_enabled) \(.tasks[0].last_completion.game | "\(.points) \(.thanks)")"')"
cagir "$B" thank_completion "$tesekkur" >/dev/null
esit "B, A'nın işine teşekkür edemez" '{"ok":false,"error":"not_found"}' "$(jq -c '{ok, error}' "$yanit")"
esit "oturumsuz teşekkür reddedilir" 401 "$(cagir "$ANON_KEY" thank_completion "$tesekkur")"
esit "A kendi işine teşekkür edemez" "200 not_thankable" "$(cagir "$A" thank_completion "$tesekkur") $(alan .error)"
for kez in ilk yinelenen; do
  esit "$kez teşekkür" "200 7 sent" "$(cagir "$C" thank_completion "$tesekkur") $(alan '.task.last_completion.game | "\(.points) \(.thanks)"')"
done
cagir "$C" get_month_chores '{}' >/dev/null
esit "yarışta puan, sıra ve iş sayısı" "true 1 ayse 7 1,2 cem 0 0" \
  "$(alan '"\(.includes_thanks) \([.members[] | "\(.place) \(.display_name) \(.points) \(.count)"] | join(","))"')"
esit "point_events API'de yok" 404 "$(istek GET /rest/v1/point_events "$C" '')"
esit "C kapatır" "200 false" "$(cagir "$C" set_game_enabled "$(jq -c '.p_enabled = false | .p_request_id = "eeeeeeee-0000-0000-0000-000000000002"' <<<"$oyun")") $(alan .game_enabled)"
esit "kapalıyken kişi sayısı yok" "200 $ORTAK_ALANLAR" "$(cagir "$A" get_month_chores '{}') $(anahtarlar)"
cagir "$A" get_tasks '{}' >/dev/null
esit "kapalıyken listede puan ve teşekkür yok" "false null" "$(alan '"\(.game_enabled) \(.tasks[0].last_completion.game)"')"
esit "kapalıyken teşekkür yinelenemez" game_disabled "$(cagir "$C" thank_completion "$tesekkur" >/dev/null; alan .error)"
esit "kapalıyken haftanın bilgisi yok, yalnızca ödül olduğu döner (H32.5)" "200 $KAPALI_ALANLAR true" "$(cagir "$A" get_home_week '{}') $(anahtarlar) $(alan .has_reward)"

echo "# Görev takası: API ve yalıtım"
cagir "$C" get_my_household '{}' >/dev/null
UYE_C=$(alan '.household.members[] | select(.is_me) | .member_id'); UYE_A=$(alan '.household.members[] | select(.is_me | not) | .member_id')
takaslik() { # başlık, sorumlu, istek kimliği; yarınki değil bugünkü sefer. Çıktı: görev kimliği
  cagir "$A" create_task "$(govde --arg ev "$EV_A" --arg ad "$1" --arg uye "$2" --arg id "$3" \
    '{p_household_id: $ev, p_title: $ad, p_difficulty: "easy", p_repeat: "daily", p_assignee_member_id: $uye, p_request_id: $id}')" >/dev/null
  alan .task.id
}
TAKAS_A=$(takaslik Toz "$UYE_A" cccccccc-0000-0000-0000-000000000011); TAKAS_C=$(takaslik Cam "$UYE_C" cccccccc-0000-0000-0000-000000000012)
takas=$(govde --arg ev "$EV_A" --arg a "$TAKAS_A" --arg c "$TAKAS_C" --arg gun "$(alan .task.turn.day)" \
  '{p_household_id: $ev, p_my_task_id: $a, p_my_day: $gun, p_my_difficulty: "easy",
    p_their_task_id: $c, p_their_day: $gun, p_their_difficulty: "easy", p_request_id: "cccccccc-0000-0000-0000-000000000013"}')
esit "A istek açar" "200 1 Toz Cam" "$(cagir "$A" open_swap "$takas") $(alan '"\(.swaps.remaining) \(.swaps.outgoing[0].give.title) \(.swaps.outgoing[0].take.title)"')"
TAKAS=$(govde --arg id "$(alan '.swaps.outgoing[0].id')" '{p_swap_id: $id}')
esit "günsüz istek reddedilir" 404 "$(cagir "$A" open_swap "$(jq -c 'del(.p_my_day)' <<<"$takas")")"
cagir "$B" get_tasks '{}' >/dev/null
esit "B, A'nın evindeki isteği görmez" '{"closed":[],"incoming":[],"outgoing":[],"remaining":2}' "$(jq -cS .swaps "$yanit")"
cagir "$B" open_swap "$takas" >/dev/null
esit "B, A'nın evinde istek açamaz" '{"ok":false,"error":"not_member"}' "$(jq -c . "$yanit")"
for yanitlama in accept_swap reject_swap withdraw_swap; do
  esit "B $yanitlama yapamaz" '200 {"ok":false,"error":"swap_unavailable"}' "$(cagir "$B" $yanitlama "$TAKAS") $(jq -c . "$yanit")"
  esit "oturumsuz $yanitlama reddedilir" 401 "$(cagir "$ANON_KEY" $yanitlama "$TAKAS")"
done
esit "oturumsuz istek açılamaz" 401 "$(cagir "$ANON_KEY" open_swap "$takas")"
esit "açan kendi isteğini kabul edemez" "200 not_allowed" "$(cagir "$A" accept_swap "$TAKAS") $(alan .error)"
esit "alan geri çekemez" "200 not_allowed" "$(cagir "$C" withdraw_swap "$TAKAS") $(alan .error)"
esit "C kabul eder; kalıcı sorumlu aynı kalır" "200 Cam=ayse/cem/true Toz=cem/ayse/true" "$(cagir "$C" accept_swap "$TAKAS") \
$(alan '[.tasks[] | select(.turn.swapped) | "\(.title)=\(.turn.assignee.display_name)/\(.assignee.display_name)/\(.turn.swapped)"] | sort | join(" ")')"
esit "sonucu kaldırma" '200 {"ok":true}' "$(cagir "$A" dismiss_swap_result "$TAKAS") $(jq -c . "$yanit")"
for tablo in swap_requests swap_turns; do
  esit "$tablo tablosu API'de yok" 404 "$(istek GET "/rest/v1/$tablo" "$A" '')"
done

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

echo "# Görevler: aynı anda işlemler"
oturum hale >/dev/null; oturum ilker >/dev/null
P1=$(kimlik hale); P2=$(kimlik ilker)
gorev() { # tekrar; iki üyeli evde tek görev bırakır
  sifirla
  sql "$(katil "$P2")" >/dev/null
  M2=$(sql "select id from public.household_members where user_id = '$P2'")
  sql "$(kisi "$P1" "create_task('$EV', 'Çöp', 'easy', '$1', '$R1')")" >/dev/null
  GOREV=$(sql 'select id from private.tasks')
  GUN=$(sql "select coalesce(quote_literal(private.pending_due(t, private.household_today('$EV'))), 'null') from private.tasks t")
}
yap() { kisi "$1" "complete_task('$GOREV', $GUN, $2, '$3')"; } # kişi, birlikte, istek kimliği
ata() { kisi "$1" "update_task('$GOREV', 'Çöp', 'easy', 'daily', null, null, '$M2')"; }
gorevsil() { kisi "$1" "delete_task('$GOREV')"; }
gerial() { kisi "$1" "undo_completion((select id from private.task_completions))"; }
uyelik() { sql "select id from public.household_members where user_id = '$1'"; }
ayril() { kisi "$1" "leave_household('$(uyelik "$1")')"; }
yanit() { tail -n 1 "$gecici/$1" | jq -r "$2" 2>/dev/null || tail -n 3 "$gecici/$1"; }
kayitlar() { sql "select count(*) from private.task_completions where undone_at is null"; }
sorumlu() { sql "select coalesce(assignee_member_id::text, 'birlikte') from private.tasks"; }

gorev daily
cakisti "iki kişi aynı görevi tamamlar" "$(yap "$P1" false $R1)" "$(yap "$P2" false $R2)"
esit "ikisi de hata almaz (H11.5)" "ok ok" "$(sonuc ilk) $(sonuc ikinci)"
esit "ikinci kişi ilkinin yaptığını görür" "false true hale" \
  "$(yanit ilk .already_completed) $(yanit ikinci '"\(.already_completed) \(.task.last_completion.people[0].display_name)"')"
esit "tek kayıt oluşur" 1 "$(kayitlar)"

gorev daily
cakisti "ikisi de birlikte yaptık der" "$(yap "$P1" true $R1)" "$(yap "$P2" true $R2)"
esit "deadlock olmaz, tek kayıt oluşur" "ok ok 1" "$(sonuc ilk) $(sonuc ikinci) $(kayitlar)"

gorev as_needed
cakisti "gerektiğinde görevi iki kişi tamamlar" "$(yap "$P1" true $R1)" "$(yap "$P2" true $R2)"
esit "iki kayıt oluşur (H11.6)" "ok ok 2" "$(sonuc ilk) $(sonuc ikinci) $(kayitlar)"

gorev as_needed
cakisti "aynı tamamlama iki kez" "$(yap "$P1" false $R1)" "$(yap "$P1" false $R1)"
esit "yineleme ikinci kayıt açmaz (H11.7)" "ok ok 1" "$(sonuc ilk) $(sonuc ikinci) $(kayitlar)"

gorev daily
ekleme=$(kisi "$P1" "create_task('$EV', 'Cam', 'easy', 'daily', '$R2')")
cakisti "aynı ekleme iki kez" "$ekleme" "$ekleme"
esit "tek görev eklenir (H9.8)" "true 2" "$([ "$(yanit ilk .task.id)" = "$(yanit ikinci .task.id)" ] && echo true) $(sql 'select count(*) from private.tasks')"

gorev daily
cakisti "önce silme, sonra tamamlama" "$(gorevsil "$P1")" "$(yap "$P2" false $R1)"
esit "tamamlayan E12 alır" "ok task_deleted 0" "$(sonuc ilk) $(sonuc ikinci) $(kayitlar)"

gorev daily
cakisti "önce silme, sonra düzenleme" "$(gorevsil "$P1")" "$(ata "$P1")"
esit "düzenleyen E12 alır, görev geri gelmez" "ok task_deleted 0" "$(sonuc ilk) $(sonuc ikinci) $(sql 'select count(*) from private.tasks where deleted_at is null')"

gorev daily
sql "$(yap "$P1" false $R1)" >/dev/null
cakisti "iki kişi aynı kaydı geri alır" "$(gerial "$P1")" "$(gerial "$P2")"
esit "ikisi de hata almaz (H12.4)" "ok ok due" "$(sonuc ilk) $(sonuc ikinci) $(yanit ikinci .task.status)"

gorev daily
sql "$(yap "$P1" false $R1)" >/dev/null
cakisti "önce geri alma, sonra tamamlama" "$(gerial "$P1")" "$(yap "$P2" false $R2)"
esit "iş yeniden tamamlanır" "ok ok 1" "$(sonuc ilk) $(sonuc ikinci) $(kayitlar)"

gorev daily
cakisti "önce ayrılma, sonra ona atama" "$(ayril "$P2")" "$(ata "$P1")"
esit "atayan E14 alır" "member_left birlikte" "$(sonuc ikinci) $(sorumlu)"

gorev daily
cakisti "önce atama, sonra ayrılma" "$(ata "$P1")" "$(ayril "$P2")"
esit "görev Birlikte'ye geçer (H14.4)" "ok birlikte" "$(sonuc ilk) $(sorumlu)"

gorev daily
cakisti "önce ayrılma, sonra birlikte tamamlama" "$(ayril "$P2")" "$(yap "$P1" true $R1)"
esit "tamamlayan E14 alır, kayıt oluşmaz" "member_left 0" "$(sonuc ikinci) $(kayitlar)"

gorev daily
cakisti "önce hesap silme, sonra ona atama" "$(hesapsil "$P2")" "$(ata "$P1")"
esit "atayan E14 alır, deadlock olmaz" "member_left birlikte" "$(sonuc ikinci) $(sorumlu)"
oturum ilker >/dev/null; P2=$(kimlik ilker)

gorev daily
cakisti "önce birlikte tamamlama, sonra hesap silme" "$(ata "$P1"); $(yap "$P1" true $R1)" "$(hesapsil "$P2")"
esit "kayıt kalır, silinenin bağı kalkar" "1 birlikte t" "$(kayitlar) $(sorumlu) $(sql 'select done_with is null and together from private.task_completions')"

echo "# Ayrılma: aynı anda işlemler"
oturum ilker >/dev/null; P2=$(kimlik ilker)

gorev daily
cakisti "iki üye aynı anda ayrılır" "$(ayril "$P1")" "$(ayril "$P2")"
esit "yalnızca ilki ayrılır, diğeri E15 alır (H14.7)" "ok last_member ilker" "$(sonuc ilk) $(sonuc ikinci) $(uyeler)"

gorev daily
ayrilma=$(ayril "$P2")
cakisti "aynı ayrılma iki kez" "$ayrilma" "$ayrilma"
esit "yineleme hata vermez (H14.8)" "ok ok hale" "$(sonuc ilk) $(sonuc ikinci) $(uyeler)"

gorev daily
cakisti "önce ayrılma, sonra kod yenileme" "$(ayril "$P2")" "$(yenile "$P1")"
esit "kalan yeni kod alır" "ok ok active" "$(sonuc ilk) $(sonuc ikinci) $(yanit ikinci .invite.status)"
esit "eski kod değişti" t "$(sql "select code <> '$KOD' from private.household_invites")"

gorev daily
cakisti "önce kod yenileme, sonra ayrılma" "$(yenile "$P1")" "$(ayril "$P2")"
esit "yenileme E11 alır, ayrılma tamamlanır" "household_full ok hale" "$(sonuc ilk) $(sonuc ikinci) $(uyeler)"

gorev daily
cakisti "önce ayrılma, sonra eski kodla katılma" "$(ayril "$P2")" "$(katil "$P3")"
esit "eski kod E3 alır, eve girilmez (H14.3)" "ok invalid_code hale" "$(sonuc ilk) $(sonuc ikinci) $(uyeler)"
sql 'truncate private.join_attempts'

gorev daily
cakisti "önce eski kodla katılma, sonra ayrılma" "$(katil "$P3")" "$(ayril "$P2")"
esit "katılan E5 alır, ayrılma tamamlanır" "household_full ok hale" "$(sonuc ilk) $(sonuc ikinci) $(uyeler)"
sql 'truncate private.join_attempts'

gorev daily
sql "$(ayril "$P2")" >/dev/null
sql "$(yenile "$P1")" >/dev/null
KOD=$(sql 'select code from private.household_invites')
cakisti "önce yeni kodla katılma, sonra son üyenin ayrılması" "$(katil "$P3")" "$(ayril "$P1")"
esit "ikinci kişi geldiği için ayrılır" "ok ok cem" "$(sonuc ilk) $(sonuc ikinci) $(uyeler)"

gorev daily
cakisti "önce ayrılma, sonra ev silme" "$(ayril "$P2")" "$(evsil "$P1")"
esit "kalan evi siler" "ok ok 0" "$(sonuc ilk) $(sonuc ikinci) $(sql 'select count(*) from public.households')"

gorev daily
cakisti "önce ev silme, sonra ayrılma" "$(evsil "$P1")" "$(ayril "$P2")"
esit "ev silinmez (E10), ayrılma tamamlanır (H13.3)" "household_not_empty ok hale" "$(sonuc ilk) $(sonuc ikinci) $(uyeler)"

gorev daily
tamamlama=$(yap "$P2" false $R1)
cakisti "önce ayrılma, sonra ayrılanın tamamlaması" "$(ayril "$P2")" "$tamamlama"
esit "ayrılan kayıt açamaz" "ok not_found 0" "$(sonuc ilk) $(sonuc ikinci) $(kayitlar)"

gorev daily
cakisti "önce tamamlama, sonra ayrılma" "$(yap "$P2" false $R1)" "$(ayril "$P2")"
esit "kayıt kalır" "ok ok 1 hale" "$(sonuc ilk) $(sonuc ikinci) $(kayitlar) $(uyeler)"

gorev daily
cakisti "önce diğerinin hesabı silinir, sonra ayrılma" "$(hesapsil "$P2")" "$(ayril "$P1")"
esit "kalan E15 alır" "last_member hale" "$(sonuc ikinci) $(uyeler)"
oturum ilker >/dev/null; P2=$(kimlik ilker)

gorev daily
cakisti "önce ayrılma, sonra diğerinin hesap silmesi" "$(ayril "$P1")" "$(hesapsil "$P2")"
esit "üyesiz ev kalmaz (H14.6)" "ok 0" "$(sonuc ilk) $(sql 'select count(*) from public.households')"
oturum ilker >/dev/null; P2=$(kimlik ilker)

echo "# Ad değiştirme: aynı anda işlemler"
adla() { kisi "$1" "update_display_name('$2')"; }
adi() { sql "select display_name from public.profiles where id = '$1'"; }

gorev daily
cakisti "aynı kişi iki ad gönderir" "$(adla "$P2" ilk)" "$(adla "$P2" son)"
esit "son kaydedilen geçerli olur" "ok ok son" "$(sonuc ilk) $(sonuc ikinci) $(adi "$P2")"

gorev daily
cakisti "iki üye aynı anda ad değiştirir" "$(adla "$P1" hale)" "$(adla "$P2" ilker)"
esit "ikisi de değişir" "ok ok hale,ilker" "$(sonuc ilk) $(sonuc ikinci) $(uyeler)"

gorev daily
cakisti "önce ad değiştirme, sonra eşin birlikte tamamlaması" "$(adla "$P2" yeni)" "$(yap "$P1" true $R1)"
esit "kayıtta yeni ad görünür" "ok hale,yeni" "$(sonuc ilk) $(yanit ikinci '[.task.last_completion.people[].display_name] | join(",")')"

gorev daily
cakisti "önce birlikte tamamlama, sonra ad değiştirme" "$(yap "$P1" true $R1)" "$(adla "$P2" ilker)"
esit "ikisi de tamamlanır" "ok ok ilker" "$(sonuc ilk) $(sonuc ikinci) $(adi "$P2")"

gorev daily
cakisti "önce ayrılma, sonra ad değiştirme" "$(ayril "$P2")" "$(adla "$P2" yeni)"
esit "ayrılanın adı değişir, evde kalan aynı" "ok ok yeni hale" "$(sonuc ilk) $(sonuc ikinci) $(adi "$P2") $(uyeler)"

gorev daily
cakisti "önce ad değiştirme, sonra ayrılma" "$(adla "$P2" ilker)" "$(ayril "$P2")"
esit "ikisi de tamamlanır" "ok ok ilker hale" "$(sonuc ilk) $(sonuc ikinci) $(adi "$P2") $(uyeler)"

sifirla
cakisti "önce ad değiştirme, sonra eşin katılması" "$(adla "$P1" kuran)" "$(katil "$P2")"
esit "katılan yeni adı görür" "ok kuran,ilker" "$(sonuc ilk) $(yanit ikinci '[.household.members[].display_name] | join(",")')"
sql "$(adla "$P1" hale)" >/dev/null

gorev daily
cakisti "önce ad değiştirme, sonra kendi hesabını silme" "$(adla "$P2" yeni)" "$(hesapsil "$P2")"
esit "hesap silinir" "ok hale" "$(sonuc ilk) $(uyeler)"
oturum ilker >/dev/null; P2=$(kimlik ilker)

gorev daily
cakisti "önce kendi hesabını silme, sonra ad değiştirme" "$(hesapsil "$P2")" "$(adla "$P2" yeni)"
esit "hesapsız istek reddedilir" "1 hale" "$(grep -c 'Hesap bulunamadı' "$gecici/ikinci") $(uyeler)"
oturum ilker >/dev/null; P2=$(kimlik ilker)

gorev daily
cakisti "önce eşin hesap silmesi, sonra ad değiştirme" "$(hesapsil "$P2")" "$(adla "$P1" hale2)"
esit "ad değişir, deadlock olmaz" "ok hale2" "$(sonuc ikinci) $(uyeler)"
oturum ilker >/dev/null; P2=$(kimlik ilker)

echo "# Giderler: aynı anda işlemler"
R3=bbbbbbbb-0000-0000-0000-000000000003
gider() { # iki üyeli evde, P2'nin ödediği 100 kuruşluk tek gider bırakır
  gorev daily
  M1=$(uyelik "$P1")
  sql "$(gekle "$P1" $R1 "$M2")" >/dev/null
  GIDER=$(sql 'select id from private.expenses')
}
gekle() { kisi "$1" "create_expense('$EV', 100, 'other', private.household_today('$EV'), '$3', '$2')"; } # kişi, istek, ödeyen
gduzenle() { kisi "$1" "update_expense('$GIDER', '$2', '$3')"; } # kişi, alanlar, istek
gsil() { kisi "$1" "delete_expense('$GIDER')"; }
butcele() { kisi "$1" "set_budget('$EV', $2, '$3')"; }
butcesil() { kisi "$1" "remove_budget('$EV', '$2')"; }
giderler() { sql "select count(*) || ' ' || coalesce(sum(amount), 0) from private.expenses"; }
butcesi() { sql "select coalesce((select amount from private.budgets), 0)"; }

gorev daily
cakisti "aynı gider isteği iki kez" "$(gekle "$P1" $R1 shared)" "$(gekle "$P1" $R1 shared)"
esit "tek gider oluşur (H15.10)" "false true 1 100" "$(yanit ilk .repeated) $(yanit ikinci .repeated) $(giderler)"

gorev daily
cakisti "iki kişi ayrı gider ekler" "$(gekle "$P1" $R1 shared)" "$(gekle "$P2" $R2 shared)"
esit "ikisi de kaydedilir" "ok ok 2 200" "$(sonuc ilk) $(sonuc ikinci) $(giderler)"

gider
cakisti "iki kişi ayrı alanları düzenler" "$(gduzenle "$P1" '{"amount": 150}' $R1)" "$(gduzenle "$P2" '{"note": "yeni"}' $R2)"
esit "ikisi de kalır (H17.3)" "ok 150 yeni" "$(sonuc ilk) $(yanit ikinci '"\(.expense.amount) \(.expense.note)"')"

gider
cakisti "iki kişi aynı alanı düzenler" "$(gduzenle "$P1" '{"amount": 150}' $R1)" "$(gduzenle "$P2" '{"amount": 160}' $R2)"
esit "son yazan geçerli (H17.4)" "ok ok 1 160" "$(sonuc ilk) $(sonuc ikinci) $(giderler)"

gider
sql "$(gduzenle "$P1" '{"amount": 150}' $R1)" >/dev/null
cakisti "önce eşin düzenlemesi, sonra eski isteğin yinelemesi" "$(gduzenle "$P2" '{"amount": 160}' $R2)" "$(gduzenle "$P1" '{"amount": 150}' $R1)"
esit "yineleme eşin değerini ezmez" "ok 160 1 160" "$(sonuc ilk) $(yanit ikinci .expense.amount) $(giderler)"

gider
cakisti "önce silme, sonra düzenleme" "$(gsil "$P1")" "$(gduzenle "$P2" '{"amount": 150}' $R2)"
esit "düzenleyen E16 alır, gider geri gelmez (H17.6)" "ok expense_deleted 0 0" "$(sonuc ilk) $(sonuc ikinci) $(giderler)"

gider
cakisti "önce düzenleme, sonra silme" "$(gduzenle "$P2" '{"amount": 150}' $R2)" "$(gsil "$P1")"
esit "gider silinir" "ok ok 0 0" "$(sonuc ilk) $(sonuc ikinci) $(giderler)"

gider
cakisti "iki kişi aynı gideri siler" "$(gsil "$P1")" "$(gsil "$P2")"
esit "ikisi de hata almaz" "ok ok 0 0" "$(sonuc ilk) $(sonuc ikinci) $(giderler)"

gider
cakisti "önce silme, sonra eklemenin yinelemesi" "$(gsil "$P2")" "$(gekle "$P1" $R1 "$M2")"
esit "yineleme E16 alır, gider yeniden oluşmaz" "ok expense_deleted 0 0" "$(sonuc ilk) $(sonuc ikinci) $(giderler)"

gider
yeni=$(gekle "$P1" $R2 "$M2")
cakisti "önce ayrılma, sonra ayrılana gider yazma" "$(ayril "$P2")" "$yeni"
esit "yazan E14 alır, eski gider kalır" "ok member_left 1 100" "$(sonuc ilk) $(sonuc ikinci) $(giderler)"

gider
yineleme=$(gekle "$P2" $R1 "$M2")
cakisti "önce ayrılma, sonra ayrılanın yinelemesi" "$(ayril "$P2")" "$yineleme"
esit "ayrılan gideri okuyamaz" "ok not_member null" "$(sonuc ilk) $(sonuc ikinci) $(yanit ikinci .expense)"

gider
cakisti "önce gider yazma, sonra ayrılma" "$(gekle "$P1" $R2 "$M2")" "$(ayril "$P2")"
esit "giderler evde kalır" "ok ok 2 200" "$(sonuc ilk) $(sonuc ikinci) $(giderler)"

# Evden ayrılmış ödeyenin hesabı silinince bağ geri yazılmamalı.
gider
sql "$(ayril "$P2")" >/dev/null
cakisti "ayrılmış ödeyenin hesabı silinirken düzenleme" "$(hesapsil "$P2")" "$(gduzenle "$P1" '{"amount": 150}' $R2)"
esit "düzenleme yazılır, bağ kalkar" "ok 150 left t" "$(sonuc ikinci) $(yanit ikinci '"\(.expense.amount) \(.expense.payer.kind)"') $(sql 'select payer_user_id is null from private.expenses')"
oturum ilker >/dev/null; P2=$(kimlik ilker)

gider
sql "$(ayril "$P2")" >/dev/null
cakisti "düzenlerken ayrılmış ödeyenin hesabı silinir" "$(gduzenle "$P1" '{"amount": 150}' $R2)" "$(hesapsil "$P2")"
esit "ikisi de tamamlanır" "ok 1 150 t" "$(sonuc ilk) $(giderler) $(sql 'select payer_user_id is null from private.expenses')"
oturum ilker >/dev/null; P2=$(kimlik ilker)

gorev daily
cakisti "iki kişi bütçe belirler" "$(butcele "$P1" 500 $R1)" "$(butcele "$P2" 600 $R2)"
esit "son yazan geçerli (H18.7)" "500 600 600" "$(yanit ilk .budget) $(yanit ikinci .budget) $(butcesi)"

cakisti "önce eşin kaldırması, sonra eski isteğin yinelemesi" "$(butcesil "$P2" $R3)" "$(butcele "$P1" 500 $R1)"
esit "yineleme bütçeyi geri getirmez" "ok null 0" "$(sonuc ilk) $(yanit ikinci .budget) $(butcesi)"

gorev daily
cakisti "aynı bütçe isteği iki kez" "$(butcele "$P1" 500 $R1)" "$(butcele "$P1" 500 $R1)"
esit "ikisi de aynı bütçeyi döndürür" "500 500" "$(yanit ilk .budget) $(yanit ikinci .budget)"

gider
sql "$(ayril "$P2")" >/dev/null
cakisti "önce ev silme, sonra gider ekleme" "$(evsil "$P1")" "$(gekle "$P1" $R2 shared)"
esit "ekleyen not_member alır, gider kalmaz" "ok not_member 0 0" "$(sonuc ilk) $(sonuc ikinci) $(giderler)"

echo "# Oyunlaştırma ayarı: aynı anda işlemler"
oyna() { kisi "$1" "set_game_enabled('$EV', $2, '$3')"; } # kişi, açık mı, istek
oyunu() { sql "select coalesce((select game_enabled::text from public.households), 'yok')"; }
istekler() { sql "select count(*) from private.game_setting_requests"; }

gorev daily
cakisti "iki kişi ayarı ters yönde değiştirir" "$(oyna "$P1" true $R1)" "$(oyna "$P2" false $R2)"
esit "son kaydedilen geçerli (H25.7)" "true false false" "$(yanit ilk .game_enabled) $(yanit ikinci .game_enabled) $(oyunu)"

gorev daily
cakisti "aynı ayar isteği iki kez" "$(oyna "$P1" true $R1)" "$(oyna "$P1" true $R1)"
esit "ikisi de aynı değeri döndürür, tek istek kalır" "true true 1" "$(yanit ilk .game_enabled) $(yanit ikinci .game_enabled) $(istekler)"

cakisti "önce eşin kapatması, sonra eski isteğin yinelemesi" "$(oyna "$P2" false $R2)" "$(oyna "$P1" true $R1)"
esit "yineleme eşin seçimini ezmez" "ok false false" "$(sonuc ilk) $(yanit ikinci .game_enabled) $(oyunu)"

gorev daily
cakisti "önce ayrılma, sonra ayrılanın geç ayarı" "$(ayril "$P2")" "$(oyna "$P2" true $R1)"
esit "ayrılan değiştiremez" "ok not_member false" "$(sonuc ilk) $(sonuc ikinci) $(oyunu)"

gorev daily
cakisti "önce ayar, sonra ayrılma" "$(oyna "$P2" true $R1)" "$(ayril "$P2")"
esit "ayar evde kalır" "ok ok true" "$(sonuc ilk) $(sonuc ikinci) $(oyunu)"

cakisti "önce ev silme, sonra ayar" "$(evsil "$P1")" "$(oyna "$P1" false $R2)"
esit "ayar ve istekler kalmaz" "ok not_member yok 0" "$(sonuc ilk) $(sonuc ikinci) $(oyunu) $(istekler)"

gorev daily
cakisti "önce ayar, sonra eşin hesap silmesi" "$(oyna "$P1" true $R1)" "$(hesapsil "$P2")"
esit "ikisi de tamamlanır, deadlock olmaz" "ok true 1" "$(sonuc ilk) $(oyunu) $(sql 'select count(*) from public.household_members')"
oturum ilker >/dev/null; P2=$(kimlik ilker)

echo "# Puan ve teşekkür: aynı anda işlemler"
sagol() { kisi "$1" "thank_completion((select id from private.task_completions order by completed_at limit 1))"; }
puanlar() { sql "select coalesce(string_agg(kim || '=' || puan, ' ' order by kim), 'yok') from (
  select case user_id when '$P1' then 'P1' else 'P2' end as kim, sum(points) as puan from private.point_events group by 1) e"; }
oyunlu() { # tekrar; oyun açık, tek görev
  gorev "$1"
  sql "$(oyna "$P1" true $R1)" >/dev/null
}
yapilmis() { oyunlu daily; sql "$(yap "$P1" false $R1)" >/dev/null; } # P1 kolay bir iş yapmış

yapilmis
cakisti "aynı teşekkür iki kez" "$(sagol "$P2")" "$(sagol "$P2")"
esit "bir kez sayılır (H28.2)" "ok ok P1=7" "$(sonuc ilk) $(sonuc ikinci) $(puanlar)"

yapilmis
cakisti "önce teşekkür, sonra geri alma" "$(sagol "$P2")" "$(gerial "$P1")"
esit "iş ve teşekkür birlikte kalkar (H28.4)" "ok ok yok" "$(sonuc ilk) $(sonuc ikinci) $(puanlar)"

yapilmis
cakisti "önce geri alma, sonra teşekkür" "$(gerial "$P1")" "$(sagol "$P2")"
esit "geri alınmış işe teşekkür edilmez" "ok completion_undone yok" "$(sonuc ilk) $(sonuc ikinci) $(puanlar)"

yapilmis
cakisti "önce oyunu kapatma, sonra teşekkür" "$(oyna "$P1" false $R2)" "$(sagol "$P2")"
esit "kapalıyken teşekkür edilmez" "ok game_disabled P1=5" "$(sonuc ilk) $(sonuc ikinci) $(puanlar)"

yapilmis
cakisti "önce işi yapanın ayrılması, sonra teşekkür" "$(ayril "$P1")" "$(sagol "$P2")"
esit "ayrılana teşekkür edilmez" "ok member_left P1=5" "$(sonuc ilk) $(sonuc ikinci) $(puanlar)"

yapilmis
cakisti "önce görev silme, sonra teşekkür" "$(gorevsil "$P1")" "$(sagol "$P2")"
esit "teşekkür eden E12 alır, puan kalır" "ok task_deleted P1=5" "$(sonuc ilk) $(sonuc ikinci) $(puanlar)"

oyunlu as_needed
sql "$(yap "$P1" false $R1)" >/dev/null
cakisti "gerektiğinde görevin 2. ve 3. kaydı" "$(yap "$P1" false $R2)" "$(yap "$P2" false $R3)"
esit "üç kayıt, iki puan (H26.3)" "ok ok 3 10" "$(sonuc ilk) $(sonuc ikinci) $(kayitlar) $(sql 'select sum(points) from private.point_events')"

yapilmis
cakisti "önce teşekkür, sonra edenin hesap silmesi" "$(sagol "$P2")" "$(hesapsil "$P2")"
esit "teşekkür kalır, bağ kalkar" "ok P1=7 t" "$(sonuc ilk) $(puanlar) $(sql 'select thanked_by is null from private.task_completions')"
oturum ilker >/dev/null; P2=$(kimlik ilker)

# Yalnızca teşekkür etmiş ve ayrılmış kişinin hesabı da önce evi kilitler (#77).
yapilmis
sql "$(sagol "$P2")" >/dev/null
sql "$(ayril "$P2")" >/dev/null
cakisti "ev kilitliyken, teşekkür edip ayrılmış kişinin hesap silmesi" "select 1 from public.households for update" "$(hesapsil "$P2")"
esit "hesap silinir, teşekkür kalır" "0 P1=7" "$(sql "select count(*) from auth.users where id = '$P2'") $(puanlar)"
oturum ilker >/dev/null; P2=$(kimlik ilker)

echo "# Hedef ve ödül: aynı anda işlemler"
odulyaz() { kisi "$1" "set_reward('$EV', '$2', '$3')"; } # kişi, metin, istek
odulkaldir() { kisi "$1" "remove_reward('$EV', '$2')"; }
yaptik() { kisi "$1" "finish_reward('$(sql 'select id from private.rewards')')"; }
oduller() { sql "select coalesce(string_agg(title || case when opened_week is null then ' bekliyor' else ' açık' end, ', '), 'yok') from private.rewards"; }
plan() { sql "select coalesce(sum(points), 0) from private.week_plan"; }
hedefli() { # Görev geçen haftadan kalma, bu haftanın planı daha yazılmamış: günlük kolay iş, plan 35
  gorev daily
  sql "delete from private.weeks; update private.tasks set start_date = start_date - 10;
    update public.households set game_enabled = true; delete from private.weeks"
}
esikte() { # Hedef 4 puan, ödül bekliyor; tek tamamlama hedefi açar
  hedefli
  sql "$(odulyaz "$P1" Film $R3)" >/dev/null
  sql "delete from private.week_plan where day <> private.household_today(household_id)"
}

hedefli
cakisti "haftanın ilk iki işlemi: silme ve tamamlama" "$(gorevsil "$P1")" "$(yap "$P2" false $R1)"
esit "plan bir kez oluşur, geçen günler kalır" "ok task_deleted t 1" "$(sonuc ilk) $(sonuc ikinci) \
$(sql "select coalesce((select sum(points) from private.week_plan), 0) = 5 * (extract(isodow from private.household_today('$EV')) - 1)") $(sql 'select count(*) from private.weeks')"

hedefli
cakisti "haftanın ilk iki işlemi: iki ödül" "$(odulyaz "$P1" Film $R1)" "$(odulyaz "$P2" Gezi $R2)"
esit "son kaydedilen geçerli, plan tek (H30.2)" "ok ok Gezi bekliyor 35" "$(sonuc ilk) $(sonuc ikinci) $(oduller) $(plan)"

hedefli
cakisti "aynı ödül isteği iki kez" "$(odulyaz "$P1" Film $R1)" "$(odulyaz "$P1" Film $R1)"
esit "tek ödül" "ok ok Film bekliyor" "$(sonuc ilk) $(sonuc ikinci) $(oduller)"

cakisti "önce eşin değişikliği, sonra eski isteğin yinelemesi" "$(odulyaz "$P2" Gezi $R2)" "$(odulyaz "$P1" Film $R1)"
esit "yineleme eşin ödülünü ezmez (H32.9)" "ok ok Gezi bekliyor" "$(sonuc ilk) $(sonuc ikinci) $(oduller)"

esikte
cakisti "önce hedefe ulaşma, sonra ödülü değiştirme" "$(yap "$P1" false $R1)" "$(odulyaz "$P2" Gezi $R2)"
esit "açılan ödül değişmez (H30.4)" "ok reward_locked Film açık" "$(sonuc ilk) $(sonuc ikinci) $(oduller)"

esikte
cakisti "önce ödülü değiştirme, sonra hedefe ulaşma" "$(odulyaz "$P2" Gezi $R2)" "$(yap "$P1" false $R1)"
esit "yeni ödül açılır" "ok ok Gezi açık" "$(sonuc ilk) $(sonuc ikinci) $(oduller)"

esikte
sql "$(yap "$P1" false $R1)" >/dev/null
cakisti "iki kişi aynı anda Yaptık der" "$(yaptik "$P1")" "$(yaptik "$P2")"
esit "ikisi de hata almaz" "ok ok yok" "$(sonuc ilk) $(sonuc ikinci) $(oduller)"

esikte
sql "$(yap "$P1" false $R1)" >/dev/null
cakisti "önce geri alma, sonra Yaptık" "$(gerial "$P1")" "$(yaptik "$P2")"
esit "ödül yeniden bekler" "ok reward_not_open Film bekliyor" "$(sonuc ilk) $(sonuc ikinci) $(oduller)"

esikte
cakisti "önce ayrılma, sonra ayrılanın ödülü" "$(ayril "$P2")" "$(odulyaz "$P2" Gezi $R2)"
esit "ödül silinir, ayrılan yazamaz (H32.5)" "ok not_member yok" "$(sonuc ilk) $(sonuc ikinci) $(oduller)"

esikte
cakisti "önce hedefe ulaşma, sonra eşin hesap silmesi" "$(yap "$P1" false $R1)" "$(hesapsil "$P2")"
esit "hedef kalır, ödül silinir" "ok t yok" "$(sonuc ilk) $(sql 'select reached from private.weeks') $(oduller)"
oturum ilker >/dev/null; P2=$(kimlik ilker)

esikte
cakisti "önce oyunu kapatma, sonra hedefe ulaşma" "$(oyna "$P1" false $R2)" "$(yap "$P2" false $R1)"
esit "kapalıyken ödül açılmaz (H32.1)" "ok ok Film bekliyor" "$(sonuc ilk) $(sonuc ikinci) $(oduller)"

echo "# Görev takası: aynı anda işlemler"
takasli() { # P1'in Çöp'ü ve P2'nin Cam'ı, ikisi de günlük; P1'in açtığı istek bekliyor
  gorev daily
  M1=$(uyelik "$P1")
  sql "$(kisi "$P1" "update_task('$GOREV', 'Çöp', 'easy', 'daily', null, null, '$M1')")" >/dev/null
  sql "$(kisi "$P1" "create_task('$EV', 'Cam', 'hard', 'daily', '$R2', null, null, '$M2')")" >/dev/null
  CAM=$(sql "select id from private.tasks where title = 'Cam'")
  sql "$(takas_ac "$P1" "$GOREV" "$CAM" $R1)" >/dev/null
  TAKAS=$(sql 'select id from private.swap_requests')
}
zorluk() { sql "select difficulty from private.tasks where id = '$1'"; }
takas_ac() { kisi "$1" "open_swap('$EV', '$2', $GUN, '$(zorluk "$2")', '$3', $GUN, '$(zorluk "$3")', '$4')"; } # kişi, verdiği, istediği, istek
takas() { kisi "$1" "$2_swap('$TAKAS')"; } # kişi, accept | reject | withdraw
camyap() { kisi "$1" "complete_task('$CAM', $GUN, false, '$2')"; }
# "accepted/2": isteklerin durumu / değişmiş sefer sayısı
takaslar() { sql "select coalesce((select string_agg(status, ',' order by week_start, status) from private.swap_requests), 'yok')
  || '/' || (select count(*) from private.swap_turns where request_id is null)"; }

takasli
cakisti "önce kabul, sonra geri çekme" "$(takas "$P2" accept)" "$(takas "$P1" withdraw)"
esit "ilk ulaşan geçerli, diğeri E18 (H34.6)" "ok swap_unavailable accepted/2" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

takasli
cakisti "önce geri çekme, sonra kabul" "$(takas "$P1" withdraw)" "$(takas "$P2" accept)"
esit "kabul E18 alır, hiçbir görev değişmez" "ok swap_unavailable withdrawn/0" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

takasli
cakisti "alan iki telefonda kabul ve ret" "$(takas "$P2" accept)" "$(takas "$P2" reject)"
esit "ilki geçerli" "ok swap_unavailable accepted/2" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

for is in "$P2 accept accepted/2" "$P2 reject rejected/0" "$P1 withdraw withdrawn/0"; do
  read -r kim ne beklenen <<<"$is"
  takasli
  cakisti "aynı $ne iki kez" "$(takas "$kim" "$ne")" "$(takas "$kim" "$ne")"
  esit "yineleme hata vermez" "ok ok $beklenen" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"
done

takasli
sql 'delete from private.swap_requests' >/dev/null
cakisti "iki kişi aynı görevler için istek açar" "$(takas_ac "$P1" "$GOREV" "$CAM" $R1)" "$(takas_ac "$P2" "$CAM" "$GOREV" $R2)"
esit "ikincisi E18 alır, hakkı azalmaz (H34.7)" "ok swap_unavailable open/0 2 1" "$(sonuc ilk) $(sonuc ikinci) $(takaslar) \
$(sql "$(kisi "$P2" "get_tasks()")" | tail -n 1 | jq -r '"\(.swaps.remaining) \(.swaps.incoming | length)"')"

takasli
sql 'delete from private.swap_requests' >/dev/null
cakisti "aynı istek iki kez" "$(takas_ac "$P1" "$GOREV" "$CAM" $R1)" "$(takas_ac "$P1" "$GOREV" "$CAM" $R1)"
esit "tek istek oluşur" "ok ok open/0" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

takasli
sql "$(takas "$P1" withdraw)" >/dev/null
sql "$(kisi "$P1" "create_task('$EV', 'Toz', 'easy', 'daily', '$R3', null, null, '$M1')")" >/dev/null
sql "$(kisi "$P1" "create_task('$EV', 'Ütü', 'easy', 'daily', '$TAKAS', null, null, '$M2')")" >/dev/null
TOZ=$(sql "select id from private.tasks where title = 'Toz'"); UTU=$(sql "select id from private.tasks where title = 'Ütü'")
cakisti "iki telefondan ikinci ve üçüncü istek" "$(takas_ac "$P1" "$GOREV" "$CAM" $R2)" "$(takas_ac "$P1" "$TOZ" "$UTU" $R3)"
esit "üçüncü istek oluşmaz (H33.5)" "ok swap_limit open,withdrawn/0" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

camzor="$(kisi "$P1" "update_task((select id from private.tasks where title = 'Cam'), 'Cam', 'easy', 'daily', null, null, (select id from public.household_members where user_id = '$P2'))")"
takasli
cakisti "önce zorluk değişikliği, sonra kabul" "$camzor" "$(takas "$P2" accept)"
esit "sunucu güncel hâle bakar (H35.5)" "ok swap_unavailable lapsed/0" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

takasli
cakisti "önce kabul, sonra zorluk değişikliği" "$(takas "$P2" accept)" "$camzor"
esit "takas sürer" "ok ok accepted/2" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

takasli
cakisti "önce silme, sonra kabul" "$(gorevsil "$P1")" "$(takas "$P2" accept)"
esit "hiçbir şey değişmez" "ok swap_unavailable lapsed/0" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

takasli
cakisti "önce kabul, sonra silme" "$(takas "$P2" accept)" "$(gorevsil "$P1")"
esit "öbürü sürer" "ok ok accepted/1" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

takasli
sql "$(takas "$P1" withdraw)" >/dev/null
cakisti "önce zorluk değişikliği, sonra ekrandaki eski zorlukla istek" "$camzor" "$(takas_ac "$P1" "$GOREV" "$CAM" $R2)"
esit "istek oluşmaz, hak gitmez" "ok swap_unavailable withdrawn/0" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

takasli
cakisti "önce tamamlama, sonra kabul" "$(camyap "$P2" $R3)" "$(takas "$P2" accept)"
esit "yapılmış iş takas edilmez" "ok swap_unavailable lapsed/0 1" "$(sonuc ilk) $(sonuc ikinci) $(takaslar) $(kayitlar)"

takasli
cakisti "önce kabul, sonra tamamlama" "$(takas "$P2" accept)" "$(camyap "$P1" $R3)"
esit "ikisi de olur" "ok ok accepted/2 1" "$(sonuc ilk) $(sonuc ikinci) $(takaslar) $(kayitlar)"

takasli
cakisti "önce alanın ayrılması, sonra kabulü" "$(ayril "$P2")" "$(takas "$P2" accept)"
esit "istek düşer" "ok no_household lapsed/0" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

takasli
cakisti "önce kabul, sonra açanın ayrılması" "$(takas "$P2" accept)" "$(ayril "$P1")"
esit "takas kalkar, açanın görevi Birlikte olur" "ok ok lapsed/0 birlikte" "$(sonuc ilk) $(sonuc ikinci) $(takaslar) \
$(sql "select coalesce(assignee_member_id::text, 'birlikte') from private.tasks where id = '$GOREV'")"

takasli
sql 'delete from private.swap_requests' >/dev/null
cakisti "önce eşin ayrılması, sonra istek" "$(ayril "$P2")" "$(takas_ac "$P1" "$GOREV" "$CAM" $R1)"
esit "istek oluşmaz" "ok member_left yok/0" "$(sonuc ilk) $(sonuc ikinci) $(takaslar)"

takasli
cakisti "önce açanın hesap silmesi, sonra kabul" "$(hesapsil "$P1")" "$(takas "$P2" accept)"
esit "istek kalmaz, deadlock olmaz" "swap_unavailable yok/0 ilker" "$(sonuc ikinci) $(takaslar) $(uyeler)"
oturum hale >/dev/null; P1=$(kimlik hale)

takasli
cakisti "önce kabul, sonra alanın hesap silmesi" "$(takas "$P2" accept)" "$(hesapsil "$P2")"
esit "takas kalkar, açanın isteği sayılmayı sürdürür" "ok lapsed/0 hale" "$(sonuc ilk) $(takaslar) $(uyeler)"
oturum ilker >/dev/null; P2=$(kimlik ilker)

# Yalnızca istek açmış ve ayrılmış kişinin hesabı da önce evi kilitler (#77).
takasli
sql "$(ayril "$P1")" >/dev/null
cakisti "ev kilitliyken, istek açıp ayrılmış kişinin hesap silmesi" "select 1 from public.households for update" "$(hesapsil "$P1")"
esit "hesap ve istekleri silinir" "0 yok/0" "$(sql "select count(*) from auth.users where id = '$P1'") $(takaslar)"
oturum hale >/dev/null; P1=$(kimlik hale)

echo "# Puandan önceki kayıtların doldurulması"
# Migration'dan önceki hâle dönüp dosyayı yeniden çalıştırır; sonunda her şey geri alınır.
oyunlu as_needed
for n in 1 2 3; do sql "$(yap "$P1" false "$(sql 'select gen_random_uuid()')")" >/dev/null; done
sql "$(kisi "$P1" "update_task('$GOREV', 'Çöp', 'hard', 'as_needed', null, null, null)")" >/dev/null
sql "$(kisi "$P1" "create_task('$EV', 'Eski', 'medium', 'daily', '$R2')")" >/dev/null
sql "$(kisi "$P2" "complete_task((select id from private.tasks where title = 'Eski'), private.household_today('$EV'), true, '$R2')")" >/dev/null
sql "$(kisi "$P1" "delete_task((select id from private.tasks where title = 'Eski'))")" >/dev/null
dolan=$({
  echo "begin; set client_min_messages = warning;
    drop view private.point_events cascade;
    drop function private.chore_points, private.thanks_points, private.thanks_obstacle, private.thank_completion, public.thank_completion cascade;
    alter table private.task_completions drop column difficulty, drop column backfilled, drop column thanked_at, drop column thanked_by;
    delete from realtime.messages;"
  cat "$(dirname "$0")/../migrations/20270101130000_puan_ve_tesekkur.sql"
  echo "select string_agg(difficulty || private.chore_points(c), ' ' order by completed_at) || ' ' || bool_and(backfilled)
      || ' haber=' || (select count(*) from realtime.messages) from private.task_completions c;
    rollback;"
} | psql "$DB_URL" -v ON_ERROR_STOP=1 -qAtX 2>&1 | tail -n 1)
esit "görevin son zorluğu yazılır, silinmiş görevde de; kimseye haber gitmez (H26.7)" \
  "hard20 hard20 hard0 medium10 true haber=0" "$dolan"

echo "# Ev silme ve ayrılmış kişinin hesap silmesi"
# İkisi de aynı giderlere ve kayıtlara dokunur, ama ters sırada (#77).
hatasiz() { cat "$gecici/ilk" "$gecici/ikinci" | grep ERROR || echo yok; }
kalan() { sql "select (select count(*) from public.households) + (select count(*) from private.expenses)
  + (select count(*) from private.task_completions) + (select count(*) from auth.users where id = '$P2')"; }
ayrilmis() { # P2 bir işi yapmış, bir gideri ödemiş ve evden ayrılmış
  gider
  sql "$(yap "$P2" false $R2)" >/dev/null
  sql "$(ayril "$P2")" >/dev/null
}

ayrilmis
esit "ev silme gideri beklerken hesap silme: gerçekten çakıştı" t \
  "$(arada "select 1 from private.expenses for update" "$(evsil "$P1")" "$(hesapsil "$P2")")"
esit "ikisi de tamamlanır, deadlock olmaz" "yok ok 0" "$(hatasiz) $(sonuc ilk) $(kalan)"
oturum ilker >/dev/null; P2=$(kimlik ilker)

ayrilmis
esit "hesap silme gideri beklerken ev silme: gerçekten çakıştı" t \
  "$(arada "select 1 from private.expenses for update" "$(hesapsil "$P2")" "$(evsil "$P1")")"
esit "ikisi de tamamlanır, deadlock olmaz" "yok ok 0" "$(hatasiz) $(sonuc ikinci) $(kalan)"
oturum ilker >/dev/null; P2=$(kimlik ilker)

# Son üyenin hesabı silinince ev de silinir; aynı sıra orada da geçerli.
ayrilmis
esit "son üyenin hesap silmesi gideri beklerken: gerçekten çakıştı" t \
  "$(arada "select 1 from private.expenses for update" "$(hesapsil "$P1")" "$(hesapsil "$P2")")"
esit "iki hesap ve ev silinir, deadlock olmaz" "yok 0" "$(hatasiz) $(kalan)"
oturum hale >/dev/null; P1=$(kimlik hale); oturum ilker >/dev/null; P2=$(kimlik ilker)

# Gider olmadan: ilk iş birlikte, ikincisi yalnızca P2 tarafından yapılmış.
gorev daily
sql "$(yap "$P1" true $R1)" >/dev/null
sql "$(kisi "$P1" "create_task('$EV', 'Cam', 'easy', 'daily', '$R2')")" >/dev/null
sql "$(kisi "$P2" "complete_task((select id from private.tasks where title = 'Cam'), private.household_today('$EV'), false, '$R2')")" >/dev/null
sql "$(ayril "$P2")" >/dev/null
esit "ev silme kaydı beklerken hesap silme: gerçekten çakıştı" t \
  "$(arada "select 1 from private.task_completions where together for update" "$(evsil "$P1")" "$(hesapsil "$P2")")"
esit "giderler olmadan da deadlock olmaz" "yok ok 0" "$(hatasiz) $(sonuc ilk) $(kalan)"
oturum ilker >/dev/null; P2=$(kimlik ilker)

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
for ((tur = 0; tur < 25; tur++)); do
  oyunlu daily
  surecler=()
  birlikte=$([ $((tur % 2)) = 0 ] && echo true || echo false) # Teşekkür yalnızca tek başına yapılan işe edilir.
  for is in "$(yap "$P1" $birlikte $R1)" "$(yap "$P2" true $R2)" "$(ata "$P1")" "$(ata "$P2")" "$(evsil "$P1")" \
    "$(gerial "$P1")" "$(ayril "$P1")" "$(ayril "$P2")" "$(katil "$P3")" "$(adla "$P1" "a$tur")" "$(adla "$P2" "b$tur")" "$(gorevsil "$P1")" \
    "$(sagol "$P1")" "$(sagol "$P2")" "$(oyna "$P2" false $R2)" "$(odulyaz "$P1" Film $R1)" "$(odulyaz "$P2" Gezi $R2)" \
    "$(odulkaldir "$P1" $R3)" "$(kisi "$P2" "get_home_week()")" "begin; $(hesapsil "$P2"); rollback" "$(yenile "$P2")"; do
    psql "$DB_URL" -qAtX -c "$is" >>"$gecici/yuk" 2>&1 &
    surecler+=($!)
  done
  wait "${surecler[@]}" || true
  bozuk=$(sql "select count(*) from (select 1 from private.task_completions where undone_at is null
    group by task_id, period_start having count(*) > 1) x")
  [ "$bozuk" = 0 ] || { esit "tur $tur: dönem başına en çok bir kayıt" 0 "$bozuk"; break; }
  bozuk=$(sql "select count(*) from public.households h
    where (select count(*) from public.household_members m where m.household_id = h.id) not in (1, 2)")
  [ "$bozuk" = 0 ] || { esit "tur $tur: üyesiz ev kalmaz" 0 "$bozuk"; break; }
done
for ((tur = 0; tur < 25; tur++)); do
  gider
  surecler=()
  for is in "$(gekle "$P1" $R2 "$M2")" "$(gekle "$P2" $R2 "$M1")" "$(gduzenle "$P1" "{\"payer\": \"$M2\"}" $R1)" \
    "$(gduzenle "$P2" '{"amount": 150, "payer": "shared"}' $R2)" "$(gsil "$P1")" "$(gsil "$P2")" "$(butcele "$P1" 500 $R1)" \
    "$(butcele "$P2" 600 $R2)" "$(butcesil "$P1" $R3)" "$(ayril "$P2")" "$(adla "$P1" "c$tur")" "$(evsil "$P1")" \
    "$(yap "$P1" true $R1)" "begin; $(hesapsil "$P2"); rollback" "$(kisi "$P2" "get_expenses()")" \
    "$(oyna "$P1" true $R1)" "$(oyna "$P2" false $R2)" "$(kisi "$P1" "get_month_chores()")"; do
    psql "$DB_URL" -qAtX -c "$is" >>"$gecici/yuk" 2>&1 &
    surecler+=($!)
  done
  wait "${surecler[@]}" || true
  bozuk=$(sql "select count(*) from private.expenses where create_request_id = '$R1'")
  [ "$bozuk" = 0 ] || { esit "tur $tur: silinen gider geri gelmez" 0 "$bozuk"; break; }
  bozuk=$(sql "select greatest(count(*) - 1, 0) from private.expenses")
  [ "$bozuk" = 0 ] || { esit "tur $tur: aynı istek tek gider" 0 "$bozuk"; break; }
done
for ((tur = 0; tur < 25; tur++)); do
  takasli
  surecler=()
  for is in "$(takas "$P2" accept)" "$(takas "$P2" reject)" "$(takas "$P1" withdraw)" "$(takas_ac "$P1" "$GOREV" "$CAM" $R2)" \
    "$(takas_ac "$P2" "$CAM" "$GOREV" $R3)" "$(takas_ac "$P1" "$GOREV" "$CAM" $R3)" "$(yap "$P1" true $R1)" "$(camyap "$P1" $R2)" \
    "$(gorevsil "$P1")" "$(ata "$P2")" "$(kisi "$P1" "dismiss_swap_result('$TAKAS')")" "$(kisi "$P2" "get_tasks()")" "$(ayril "$P2")" \
    "$(evsil "$P1")" "$(katil "$P3")" "$(oyna "$P1" true $R1)" "$(adla "$P2" "d$tur")" "begin; $(hesapsil "$P2"); rollback"; do
    psql "$DB_URL" -qAtX -c "$is" >>"$gecici/yuk" 2>&1 &
    surecler+=($!)
  done
  wait "${surecler[@]}" || true
  bozuk=$(sql "select count(*) from private.swap_requests r
    where (select count(*) from private.swap_turns s where s.request_id = r.id) <> case when r.status = 'open' then 2 else 0 end")
  [ "$bozuk" = 0 ] || { esit "tur $tur: bekleyen istekte iki sefer, kapananda hiç" 0 "$bozuk"; break; }
  bozuk=$(sql "select count(*) from (select 1 from private.swap_requests group by requester_user_id having count(*) > 2) x")
  [ "$bozuk" = 0 ] || { esit "tur $tur: haftada en çok iki istek" 0 "$bozuk"; break; }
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
