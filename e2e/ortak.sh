# Öbür betikler bunu okur; tek başına çalıştırılmaz.
KLASOR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPO="$(dirname "$KLASOR")"
ARACLAR="${FIFTI_QA:-$HOME/.fifti-qa}"
SURUCU="$ARACLAR/ios-surucu/driver-iPhoneSimulator/Debug-iphonesimulator"
EXPO_GO="$ARACLAR/expo-go/Expo-Go.app"
YEREL="$ARACLAR/yerel"
# Başka bir yerel örnek bu portu kullanıyorsa değiştirilir (bir altı ve bir üstü de gerekir).
API_PORTU="${API_PORTU:-56321}"
API_ADRESI="http://127.0.0.1:$API_PORTU"

# Akış Expo Go'nun verisini siler; bu yüzden yalnızca bu işe ayrılmış simülatörler kullanılır.
CIHAZ_ADI="${CIHAZ_ADI:-fifti-qa}"

export PATH="/Applications/Docker.app/Contents/Resources/bin:$PATH"
# Kullanım verisi gönderilmez; Supabase CLI'ın ayarları ~/.supabase yerine buraya yazılır.
export SUPABASE_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1
export SUPABASE_HOME="$ARACLAR/supabase-ayar"
# Kabuktaki değer config.toml'daki adı ezer; başka bir yerel örnek hedeflenmesin.
export SUPABASE_PROJECT_ID=fifti-qa

dur() {
  echo "HATA: $1" >&2
  exit 2
}

[[ "$CIHAZ_ADI" == fifti-qa || "$CIHAZ_ADI" == fifti-qa-* ]] ||
  dur "CIHAZ_ADI \"fifti-qa\" ile başlamalı; akış o simülatördeki Expo Go verisini siler."

# Yalnızca "fifti-qa" adlı yerel örneği yönetir.
sb() { "$ARACLAR/supabase/supabase" --workdir "$YEREL" "$@"; }

cihaz_no() {
  xcrun simctl list devices available | grep -F " $CIHAZ_ADI (" |
    grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}' | head -1 || true
}
