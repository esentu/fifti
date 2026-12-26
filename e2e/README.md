# Simülatörde dokunmalı deneme (Maestro)

Uygulamayı iOS simülatöründe, Expo Go içinde açıp ekrana dokunarak dener. Her şey bu
bilgisayarda çalışır: Maestro hesabı, bulut hizmeti ve CI yok. Sunucu olarak **yerel
Supabase** kullanılır; akış hesap açtığı için `.env` içindeki bulut projesiyle çalıştırılmaz.

| Dosya | Ne yapar |
| --- | --- |
| `ev-akisi.yaml` | Hesap aç, ev kur, üç sekmede gezin, kodu yenile, çık, gir, evi sil (Türkçe) |
| `calistir.sh` | Sürücüyü açar, yeni bir deneme hesabı üretir, akışı çalıştırır |

## Kurulum (bir kez)

Gerekenler: Apple işlemcili Mac, Xcode ve iOS simülatörü, Node 24, Docker Desktop.
Aşağıdakiler yalnızca `~/.fifti-qa` klasörüne iner; `sudo` gerekmez, kabuk profili değişmez.
Maestro'nun kendi kurulum betiği `~/.zshrc` ve `~/.bash_profile` dosyalarını değiştirdiği
için kullanılmaz.

```bash
(
set -e
A="$HOME/.fifti-qa"; I="$(mktemp -d)"
mkdir -p "$A/jre" "$A/supabase" "$A/ios-surucu"

curl -fL -o "$I/maestro.zip" https://github.com/mobile-dev-inc/maestro/releases/download/cli-2.14.0/maestro.zip
curl -fL -o "$I/jre.tgz" https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1%2B2/OpenJDK17U-jre_aarch64_mac_hotspot_17.0.21.1_2.tar.gz
curl -fL -o "$I/supabase.tgz" https://github.com/supabase/cli/releases/download/v3.8.0/supabase_darwin_arm64.tar.gz

# Sağlama toplamı tutmazsa burada durur.
shasum -a 256 -c <<EOF
8ec4d45b57d8fe1cabac5063fba93fe8badd1b0768a01918be2c192b28b96500  $I/maestro.zip
398046289ca1acef2d3800d74c55a31f08b2fee32a17ee7c1c4e4ad7489f8311  $I/jre.tgz
47258dedf2e2d59ad8ae4ba6854fd841362b8d942c41289a88998aeb431d0d79  $I/supabase.tgz
EOF

unzip -qo "$I/maestro.zip" -d "$A"
tar xzf "$I/jre.tgz" -C "$A/jre" --strip-components=1
tar xzf "$I/supabase.tgz" -C "$A/supabase"
unzip -qo "$A/maestro/lib/maestro-ios-driver.jar" 'driver-iPhoneSimulator/*' -d "$A/ios-surucu"
cd "$A/ios-surucu/driver-iPhoneSimulator/Debug-iphonesimulator"
unzip -qo maestro-driver-iosUITests-Runner.zip

"$A/supabase/supabase" telemetry disable
xcrun simctl create fifti-qa "iPhone 15 Pro"
)
```

Akış Expo Go'nun verisini sildiği için yalnızca `fifti-qa` adlı simülatörde çalışır.

## Çalıştırma

Depo kökünde, Docker Desktop açıkken. Veritabanı kendi adı ve portlarıyla (`fifti-qa`,
56321) açılır; aynı bilgisayardaki başka yerel Supabase örnekleriyle çakışmaz.

```bash
npm ci
export PATH="/Applications/Docker.app/Contents/Resources/bin:$PATH"
YEREL="$HOME/.fifti-qa/yerel"
sb() { "$HOME/.fifti-qa/supabase/supabase" --workdir "$YEREL" "$@"; }

# Migration'lar değişince bu adım yinelenir; önce "sb stop --no-backup".
rm -rf "$YEREL" && mkdir -p "$YEREL" && cp -R supabase "$YEREL/"
perl -pi -e 's/^project_id = .*/project_id = "fifti-qa"/; s/^\[api\]$/[api]\nport = 56321/;
  s/^\[db\]$/[db]\nport = 56322\nshadow_port = 56320/' "$YEREL/supabase/config.toml"
sb start > /dev/null 2>&1        # çıktı yerel anahtarları yazar, gizlenir

xcrun simctl boot fifti-qa; open -a Simulator

# .env okunmaz; yerel adres ve anahtar yalnızca bu komuta verilir.
eval "$(sb status -o env 2>/dev/null | grep -E '^(API_URL|PUBLISHABLE_KEY)=')"
EXPO_NO_DOTENV=1 EXPO_NO_TELEMETRY=1 \
  EXPO_PUBLIC_SUPABASE_URL="$API_URL" EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$PUBLISHABLE_KEY" \
  npx expo start --go --localhost --port 8090
```

İlk seferde Expo'nun terminalinde `shift + i` ile `fifti-qa` seçilir; Expo Go kurulur.
Sonra ikinci bir terminalde:

```bash
e2e/calistir.sh                        # ev akışı
e2e/calistir.sh baska-akis.yaml        # başka bir akış
xcrun simctl ui fifti-qa appearance dark   # koyu görünüm (açık: light)
```

Geçerse çıkış kodu 0, bir adım tutmazsa 1, ön koşul eksikse 2. Ekran görüntüleri ve
kayıtlar geçici bir klasöre yazılır, yolu ilk satırdadır; depoya eklenmez. E-posta ve şifre
her çalıştırmada yeniden üretilir. İstenirse `EPOSTA`, `SIFRE`, `ADRES`, `CIHAZ_ADI` ve
`CIKTI` ortam değişkenleriyle verilir. İngilizce için akışta `AppleLanguages: '(en)'` yazılır
ve metinler İngilizceye çevrilir.

Bitince Expo `ctrl + c` ile, Supabase `sb stop --no-backup` ile (deneme verisi silinir),
simülatör `xcrun simctl shutdown fifti-qa` ile kapatılır.

## Bilinen durumlar

- Maestro sürücüsünü normalde `xcodebuild` başlatır. Xcode 15.4 ile macOS 27.2'de bu
  açılmıyor ("failed to bless service hub"); `calistir.sh` aynı sürücüyü `simctl launch` ile
  başlatır.
- Maestro'nun kullanım verisi `calistir.sh` içinde kapalıdır. Maestro doğrudan
  çalıştırılırsa `MAESTRO_CLI_NO_ANALYTICS=true` ayrıca verilmelidir.
- Aynı anda tek akış çalışır (sürücü 22087 portunu kullanır). Akış sürerken `fifti-qa`
  simülatörüne dokunulmaz ve uygulama orada yeniden açılmaz.
- Şifre alanı gizliyken iOS güçlü şifre önerir ve Maestro'nun yazdığını yutar; kayıtta önce
  "Göster"e basılır.

## Simülatörde denenemeyenler

Gerçek telefonda bakılır:

- VoiceOver ve TalkBack ile kullanım
- Android (bu kurulum yalnızca iOS)
- Uçak modu, zayıf bağlantı ve bağlantısız çıkış
- İki telefonun aynı anda kullanımı, kodun gerçek bir mesajlaşma uygulamasıyla paylaşılması
- Bildirimler, gerçek hız ve pil, mağaza derlemesi (deneme Expo Go'da yapılır)
- Bulut tarafı: fifti-dev ayarları ve IP başına deneme sınırı

## Kaldırma

```bash
xcrun simctl delete fifti-qa
rm -rf ~/.fifti-qa ~/.maestro ~/.supabase
```

`~/.maestro` Maestro'nun kayıtları, `~/.supabase` Supabase CLI'ın ayarlarıdır. Supabase'in
Docker imajları `docker image ls` ile görülüp silinir. Docker Desktop bu kurulumun parçası değildir.
