#!/usr/bin/env bash
# Maestro, Java, Supabase CLI ve Expo Go'yu ~/.fifti-qa içine indirir, simülatörü oluşturur.
# sudo gerekmez, kabuk profili değişmez. Yeniden çalıştırılabilir. Ayrıntı: e2e/README.md
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/ortak.sh"

[[ "$(uname -sm)" == 'Darwin arm64' ]] || dur 'Apple işlemcili Mac gerekiyor.'
xcrun simctl help >/dev/null 2>&1 || dur 'Xcode ve iOS simülatörü gerekiyor.'

INDIRME="$(mktemp -d)"
trap 'rm -rf "$INDIRME"' EXIT

indir() { # ad, sağlama toplamı, adres
  echo "İndiriliyor: $1"
  curl -fsSL -o "$INDIRME/$1" "$3"
  echo "$2  $INDIRME/$1" | shasum -a 256 -c - >/dev/null || dur "$1 beklenen dosya değil."
}
indir maestro.zip 8ec4d45b57d8fe1cabac5063fba93fe8badd1b0768a01918be2c192b28b96500 \
  https://github.com/mobile-dev-inc/maestro/releases/download/cli-2.14.0/maestro.zip
indir jre.tgz 398046289ca1acef2d3800d74c55a31f08b2fee32a17ee7c1c4e4ad7489f8311 \
  https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1%2B2/OpenJDK17U-jre_aarch64_mac_hotspot_17.0.21.1_2.tar.gz
indir supabase.tgz 47258dedf2e2d59ad8ae4ba6854fd841362b8d942c41289a88998aeb431d0d79 \
  https://github.com/supabase/cli/releases/download/v3.8.0/supabase_darwin_arm64.tar.gz
indir expo-go.tgz e3771d2c77a66582058b527ff8a2378b6b35e85ccd4912e543858daa9aa8bed7 \
  https://github.com/expo/expo-go-releases/releases/download/Expo-Go-58.0.9/Expo-Go-58.0.9.tar.gz

mkdir -p "$ARACLAR"/{jre,supabase,ios-surucu} "$EXPO_GO"
unzip -qo "$INDIRME/maestro.zip" -d "$ARACLAR"
tar xzf "$INDIRME/jre.tgz" -C "$ARACLAR/jre" --strip-components=1
tar xzf "$INDIRME/supabase.tgz" -C "$ARACLAR/supabase"
tar xzf "$INDIRME/expo-go.tgz" -C "$EXPO_GO"
unzip -qo "$ARACLAR/maestro/lib/maestro-ios-driver.jar" 'driver-iPhoneSimulator/*' -d "$ARACLAR/ios-surucu"
unzip -qo "$SURUCU/maestro-driver-iosUITests-Runner.zip" -d "$SURUCU"

[[ -n "$(cihaz_no)" ]] || xcrun simctl create "$CIHAZ_ADI" 'iPhone 15 Pro' >/dev/null 2>&1 ||
  dur 'iPhone 15 Pro simülatörü oluşturulamadı; Xcode içinde bir iOS sürümü kurulu olmalı.'
echo "Kuruldu: $ARACLAR, simülatör: $CIHAZ_ADI"
