#!/usr/bin/env bash
# iOS simülatöründe bir Maestro akışı çalıştırır. Kurulum ve ön koşullar: e2e/README.md
# Kullanım: e2e/calistir.sh [akış.yaml] [ek maestro test seçenekleri]
set -euo pipefail

KLASOR="$(cd "$(dirname "$0")" && pwd)"
ARACLAR="${FIFTI_QA:-$HOME/.fifti-qa}"
ADRES="${ADRES:-exp://127.0.0.1:8090}"
SURUCU="$ARACLAR/ios-surucu/driver-iPhoneSimulator/Debug-iphonesimulator"
SURUCU_ADI=dev.mobile.maestro-driver-iosUITests.xctrunner
SURUCU_PORTU=22087

AKIS="$KLASOR/ev-akisi.yaml"
if [[ $# -gt 0 && "$1" != -* ]]; then
  AKIS="$1"
  shift
fi

dur() {
  echo "HATA: $1" >&2
  exit 2
}

[[ -x "$ARACLAR/maestro/bin/maestro" && -d "$SURUCU/maestro-driver-iosUITests-Runner.app" ]] ||
  dur "Maestro kurulu değil ($ARACLAR). e2e/README.md > Kurulum"
curl -sf -m 5 "http://${ADRES#exp://}/status" >/dev/null ||
  dur "Expo sunucusu yanıt vermiyor ($ADRES). e2e/README.md > Çalıştırma"

# Yalnızca bu adlı simülatör kullanılır: akış Expo Go'nun verisini siler, başkasının
# açık simülatörüne dokunmamalı.
CIHAZ_ADI="${CIHAZ_ADI:-fifti-qa}"
CIHAZ="$(xcrun simctl list devices booted | grep -F " $CIHAZ_ADI (" | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}' | head -1 || true)"
[[ -n "$CIHAZ" ]] || dur "\"$CIHAZ_ADI\" adlı açık simülatör yok. e2e/README.md > Çalıştırma"
xcrun simctl listapps "$CIHAZ" | grep host.exp.Exponent >/dev/null ||
  dur 'Simülatörde Expo Go yok. e2e/README.md > Çalıştırma'

export JAVA_HOME="$ARACLAR/jre/Contents/Home"
# Kullanım verisi gönderilmez, sürüm denetimi ve bulut tanıtımı kapalı.
export MAESTRO_CLI_NO_ANALYTICS=true
export MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
export MAESTRO_DISABLE_UPDATE_CHECK=true

# Maestro sürücüyü xcodebuild ile başlatır; Xcode 15.4 bunu macOS 27'de yapamıyor
# ("failed to bless service hub"). Aynı sürücü burada simctl ile başlatılır.
export USE_XCODE_TEST_RUNNER=1
surucu_hazir() { curl -sf -m 2 "http://127.0.0.1:$SURUCU_PORTU/status" >/dev/null; }
surucu_hazir && dur "$SURUCU_PORTU portunda başka bir Maestro sürücüsü çalışıyor."
xcrun simctl install "$CIHAZ" "$SURUCU/maestro-driver-iosUITests-Runner.app"
SIMCTL_CHILD_PORT=$SURUCU_PORTU xcrun simctl launch --terminate-running-process \
  "$CIHAZ" "$SURUCU_ADI" >/dev/null
trap 'xcrun simctl terminate "$CIHAZ" "$SURUCU_ADI" >/dev/null 2>&1 || true' EXIT
for _ in $(seq 1 60); do
  surucu_hazir && break
  sleep 1
done
surucu_hazir || dur 'Maestro sürücüsü 60 saniyede açılmadı.'

# Her çalıştırmada yeni hesap; bilgiler depoya yazılmaz.
EPOSTA="${EPOSTA:-qa-$(date +%s)@example.com}"
SIFRE="${SIFRE:-$(uuidgen)}"
CIKTI="${CIKTI:-$(mktemp -d)}"
echo "Ekran görüntüleri ve kayıtlar: $CIKTI"

"$ARACLAR/maestro/bin/maestro" --device "$CIHAZ" test \
  --driver-host-port "$SURUCU_PORTU" --test-output-dir "$CIKTI" \
  -e ADRES="$ADRES" -e EPOSTA="$EPOSTA" -e SIFRE="$SIFRE" "$@" "$AKIS"
