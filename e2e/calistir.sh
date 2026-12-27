#!/usr/bin/env bash
# iOS simülatöründe bir Maestro akışı çalıştırır. Yerel veritabanını, simülatörü ve Expo'yu
# kendisi açar, sonunda Expo'yu kapatır. Kurulum: e2e/kur.sh, ayrıntı: e2e/README.md
# Kullanım: e2e/calistir.sh [akış.yaml] [ek maestro test seçenekleri]
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/ortak.sh"
PORT=8090
SURUCU_ADI=dev.mobile.maestro-driver-iosUITests.xctrunner
SURUCU_PORTU=22091

AKIS="$KLASOR/ev-akisi.yaml"
if [[ $# -gt 0 && "$1" != -* ]]; then
  AKIS="$1"
  shift
fi
[[ -f "$AKIS" ]] || dur "Akış dosyası yok: $AKIS"
[[ -x "$ARACLAR/maestro/bin/maestro" && -d "$EXPO_GO" && -d "$SURUCU/maestro-driver-iosUITests-Runner.app" ]] ||
  dur 'Araçlar kurulu değil. Önce e2e/kur.sh çalıştır.'
[[ -x "$DEPO/node_modules/.bin/expo" ]] || dur "Bağımlılıklar kurulu değil. $DEPO içinde npm ci çalıştır."
docker info >/dev/null 2>&1 || dur 'Docker çalışmıyor. Docker Desktop uygulamasını aç.'
port_dolu() { lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; }
# Başkasının sunucusu denenmez ve kapatılmaz.
port_dolu $PORT && dur "$PORT portu dolu. Expo'yu betik kendisi açar; o porttakini kapat."
port_dolu $SURUCU_PORTU && dur "$SURUCU_PORTU portu dolu; başka bir Maestro denemesi sürüyor olabilir."

CIKTI="${CIKTI:-$(mktemp -d)}"
mkdir -p "$CIKTI"
DURUM=''
[[ -z "$(git -C "$DEPO" status --porcelain 2>/dev/null)" ]] || DURUM=' + kaydedilmemiş değişiklikler'
echo "Denenen klasör: $DEPO"
echo "Denenen commit: $(git -C "$DEPO" rev-parse --short HEAD)$DURUM"
echo "Ekran görüntüleri ve kayıtlar: $CIKTI"

# Yerel veritabanı: supabase/ klasörü değiştiyse ya da kapalıysa sıfırdan açılır.
YENI="$(mktemp -d)"
EXPO_PID='' CIHAZ=''
temizle() {
  [[ -z "$EXPO_PID" ]] || kill "$EXPO_PID" 2>/dev/null || true
  [[ -z "$CIHAZ" ]] || xcrun simctl terminate "$CIHAZ" "$SURUCU_ADI" >/dev/null 2>&1 || true
  rm -rf "$YENI"
}
trap temizle EXIT
cp -R "$DEPO/supabase" "$YENI/"
API_PORTU=$API_PORTU perl -pi -e 'BEGIN { $p = $ENV{API_PORTU}; $d = $p + 1; $g = $p - 1 }
  s/^project_id = .*/project_id = "fifti-qa"/; s/^\[api\]$/[api]\nport = $p/;
  s/^\[db\]$/[db]\nport = $d\nshadow_port = $g/' "$YENI/supabase/config.toml"
if ! diff -rq -x .temp -x .branches "$YENI/supabase" "$YEREL/supabase" >/dev/null 2>&1 ||
  [[ -z "$(docker ps -q --filter 'name=^supabase_kong_fifti-qa$' --filter "publish=$API_PORTU")" ]] ||
  ! curl -sf -m 5 "$API_ADRESI/auth/v1/health" >/dev/null; then
  echo 'Yerel Supabase açılıyor (ilk seferde birkaç dakika sürer)...'
  if [[ -d "$YEREL" ]]; then sb stop --no-backup >/dev/null 2>&1 || true; fi
  rm -rf "$YEREL"
  mkdir -p "$YEREL"
  cp -R "$YENI/supabase" "$YEREL/"
  for P in $((API_PORTU - 1)) "$API_PORTU" $((API_PORTU + 1)); do
    port_dolu "$P" && dur "$P portu dolu (başka bir yerel örnek olabilir). Yerel Supabase $((API_PORTU - 1))-$((API_PORTU + 1)) portlarını kullanır; API_PORTU ile başka port ver."
  done
  sb start >"$CIKTI/supabase.log" 2>&1 || dur "Yerel Supabase açılmadı: $CIKTI/supabase.log"
fi
ANAHTAR="$(sb status -o env 2>/dev/null | sed -n 's/^PUBLISHABLE_KEY="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p')"
[[ -n "$ANAHTAR" ]] || dur 'Yerel Supabase anahtarı okunamadı.'

CIHAZ="$(cihaz_no)"
[[ -n "$CIHAZ" ]] || dur "\"$CIHAZ_ADI\" simülatörü yok. Önce e2e/kur.sh çalıştır."
xcrun simctl boot "$CIHAZ" 2>/dev/null || true
xcrun simctl bootstatus "$CIHAZ" >/dev/null
xcrun simctl install "$CIHAZ" "$EXPO_GO"

# Expo hep bu yerel adresle açılır. .env dosyaları okunmaz, kabuktaki değerler ezilir.
cd "$DEPO"
CI=1 EXPO_NO_DOTENV=1 EXPO_NO_TELEMETRY=1 \
  EXPO_PUBLIC_SUPABASE_URL="$API_ADRESI" EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$ANAHTAR" \
  node_modules/.bin/expo start --go --localhost --port $PORT </dev/null >"$CIKTI/expo.log" 2>&1 &
EXPO_PID=$!
cd - >/dev/null
for _ in $(seq 1 60); do
  curl -sf -m 2 "http://127.0.0.1:$PORT/status" >/dev/null && break
  kill -0 "$EXPO_PID" 2>/dev/null || dur "Expo açılmadı: $CIKTI/expo.log"
  sleep 1
done

[[ "$(lsof -tnP -iTCP:$PORT -sTCP:LISTEN 2>/dev/null)" == "$EXPO_PID" ]] ||
  dur "$PORT portunda betiğin açtığı Expo değil, başka bir sunucu var. Kayıt: $CIKTI/expo.log"

# Son emniyet: simülatöre gidecek paketin içindeki adres de yerel olmalı.
PAKET="$(curl -sf -m 60 -H 'expo-platform: ios' -H 'accept: application/json' "http://127.0.0.1:$PORT/" |
  node -p 'JSON.parse(require("fs").readFileSync(0, "utf8")).launchAsset.url')" ||
  dur "Expo paketi alınamadı: $CIKTI/expo.log"
ADRESLER="$(curl -sf -m 300 "$PAKET" | grep -oE '"EXPO_PUBLIC_SUPABASE_URL": *\{[^}]*\}' |
  sed -E 's/.*value: *"([^"]*)".*/\1/' | sort -u || true)"
[[ "$ADRESLER" == "$API_ADRESI" ]] ||
  dur "Uygulama yerel Supabase'e bağlı değil (${ADRESLER:-adres bulunamadı}). Akış başlatılmadı."
echo "Uygulamanın sunucusu: $ADRESLER"

export JAVA_HOME="$ARACLAR/jre/Contents/Home"
export MAESTRO_CLI_NO_ANALYTICS=true
export MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
export MAESTRO_DISABLE_UPDATE_CHECK=true

# Maestro sürücüyü xcodebuild ile başlatır; Xcode 15.4 bunu macOS 27'de yapamıyor
# ("failed to bless service hub"). Aynı sürücü burada simctl ile başlatılır.
export USE_XCODE_TEST_RUNNER=1
surucu_hazir() { curl -sf -m 2 "http://127.0.0.1:$SURUCU_PORTU/status" >/dev/null; }
xcrun simctl install "$CIHAZ" "$SURUCU/maestro-driver-iosUITests-Runner.app"
SIMCTL_CHILD_PORT=$SURUCU_PORTU xcrun simctl launch --terminate-running-process \
  "$CIHAZ" "$SURUCU_ADI" >/dev/null
for _ in $(seq 1 60); do
  surucu_hazir && break
  sleep 1
done
surucu_hazir || dur 'Maestro sürücüsü 60 saniyede açılmadı.'

# Her çalıştırmada yeni hesap; bilgiler depoya yazılmaz.
"$ARACLAR/maestro/bin/maestro" --device "$CIHAZ" test \
  --driver-host-port "$SURUCU_PORTU" --test-output-dir "$CIKTI" "$@" \
  -e ADRES="exp://127.0.0.1:$PORT" -e EPOSTA="qa-$(date +%s)@example.com" -e SIFRE="$(uuidgen)" \
  -e SUNUCU="$API_ADRESI" -e ANAHTAR="$ANAHTAR" \
  "$AKIS"
