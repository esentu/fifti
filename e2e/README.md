# Simülatörde dokunmalı deneme (Maestro)

Uygulamayı iOS simülatöründe, Expo Go içinde açıp ekrana dokunarak dener. Her şey bu
bilgisayarda çalışır: Maestro hesabı, bulut hizmeti ve CI yok. Akış hesap açtığı için
yalnızca **yerel Supabase** ile çalışır; `.env` okunmaz.

| Dosya | Ne yapar |
| --- | --- |
| `ev-akisi.yaml` | Hesap aç, ev kur, üç sekmede gezin, kodu yenile, çık, gir, evi sil (Türkçe) |
| `gorev-akisi.yaml` | Görev ekle, tamamla, geri al, "Gerektiğinde" görevi iki kez tamamla, düzenle, sil (Türkçe) |
| `gider-akisi.yaml` | Gider ekle, geçmiş aya ekle, aylar arasında gez, düzenle, sil (Türkçe) |
| `butce-akisi.yaml` | Bütçe belirle, kaldır; eşin eklediği gider ve değiştirdiği bütçe 5 saniyede kendiliğinden görünür (Türkçe). Eş ekrana dokunmaz, yerel API'yi kullanır |
| `ayrilma-akisi.yaml` | İkinci kişi kodla katılır, görev alır, vazgeçer, ayrılır; eski kod reddedilir, görev "Birlikte" kalır (Türkçe) |
| `ev-arkadasi-akisi.yaml` | Ev arkadaşı evinde eş gider ve bütçe yazar, ayrılır, yeni kodla döner; ev silinince giderler de gider (Türkçe). Eş yerel API'yi kullanır |
| `ozet-akisi.yaml` | Ayın özeti: kategori toplamları ve sıraları, ortak iş sayısı, puan yarışı, geçmiş ay; oyunlaştırma iki kişiden de değişir, eş ayrılır (Türkçe). Eş yerel API'yi kullanır |
| `puan-akisi.yaml` | Puan ve teşekkür: tamamlanan satır, sonradan gelen iş, günlük sınır, görev formu, oyunun kapanması (Türkçe). Eş yerel API'yi kullanır |
| `hafta-akisi.yaml` | Evin haftası: şerit, hedefsiz ilk hafta, ödül yazma, değiştirme, kaldırma, "Ayın özeti"ne geçiş, oyunun kapanması, ayrılma onayı (Türkçe). Hedefe ulaşma yoktur: yeni evde hedef pazartesi başlar. Eş yerel API'yi kullanır |
| `takas-akisi.yaml` | Görev takası: öner, eş reddetsin (sonuç bir kez çıkar), geri çek, hak bitince kapanma; gelen isteği çubuktan açıp kabul et, "(takas)" işareti, formda kalıcı sorumlu (Türkçe). Eş yerel API'yi kullanır |
| `takas-kabul-akisi.yaml` | Eş isteği kabul eder: "Takas tamam" çubuğu bir kez çıkar, işler yer değiştirir (Türkçe). Eş yerel API'yi kullanır |
| `parcalar/` | Akışların ortak adımları; tek başına çalıştırılmaz |
| `kur.sh` | Araçları indirir, `fifti-qa` simülatörünü oluşturur (bir kez) |
| `calistir.sh` | Yerel Supabase, simülatör ve Expo'yu açar, akışı çalıştırır, Expo'yu kapatır |
| `kapat.sh` | Yerel Supabase'i (deneme verisiyle) ve simülatörü kapatır |

## Kurulum (bir kez)

Gerekenler: Apple işlemcili Mac, Xcode ve iOS simülatörü, Node 24, Docker Desktop. Komutlar
depo kökünde çalıştırılır.

```bash
npm ci
e2e/kur.sh
```

Maestro, Java, Supabase CLI ve Expo Go resmi kaynaklardan sabit sürümle iner, sağlama
toplamı denetlenir ve yalnızca `~/.fifti-qa` klasörüne kurulur. `sudo` gerekmez, kabuk profili
değişmez. Maestro'nun kendi kurulum betiği profil dosyalarını değiştirdiği için kullanılmaz.

## Çalıştırma

Docker Desktop açıkken:

```bash
e2e/calistir.sh
```

Başka bir akış, bulunulan klasöre göre yoluyla verilir:

```bash
e2e/calistir.sh e2e/gorev-akisi.yaml
```

Koyu görünüm (açığa dönmek için `light`):

```bash
xcrun simctl ui fifti-qa appearance dark
```

İş bitince:

```bash
e2e/kapat.sh
```

Çıkış kodu geçerse 0, bir adım tutmazsa 1, ön koşul eksikse 2'dir. Başta denenen klasör,
commit, ekran görüntülerinin yolu ve uygulamanın bağlandığı sunucu yazılır. Görüntüler
geçici klasördedir, depoya eklenmez; yeri `CIKTI` ile değiştirilebilir. E-posta ve şifre her
çalıştırmada yeniden üretilir. İngilizce için akışta `AppleLanguages: '(en)'` yazılır ve
metinler İngilizceye çevrilir.

**Buluta bağlanmaması için:** Expo'yu her zaman betik açar ve yerel adresi verir.
Akıştan önce simülatöre gidecek paketin içindeki adres de denetlenir; yerel değilse akış
başlamaz. 8090 portunda başka bir Expo varsa betik ona dokunmadan durur.

Veritabanı kendi adıyla (`fifti-qa`) ve 56321 portunda açılır. Bu portta, bir altında ya da
bir üstünde başka bir şey çalışıyorsa betik ona dokunmadan durur ve dolu portu yazar; başka port
`API_PORTU=57321 e2e/calistir.sh` ile verilir (56320-56322 yerine 57320-57322 kullanılır).
Akıştan sonra açık kalır; `supabase/` klasörü değişince kendiliğinden yenilenir.

## Bilinen durumlar

- Maestro sürücüsünü normalde `xcodebuild` başlatır. Xcode 15.4 ile macOS 27.2'de bu
  açılmıyor ("failed to bless service hub"); `calistir.sh` aynı sürücüyü `simctl launch` ile
  başlatır.
- Maestro ve Supabase CLI'ın kullanım verisi betiklerde kapalıdır. Maestro doğrudan
  çalıştırılırsa `MAESTRO_CLI_NO_ANALYTICS=true` ayrıca verilmelidir.
- Aynı anda tek akış çalışır (sürücü 22091 portunu kullanır). Akış sürerken `fifti-qa`
  simülatörüne dokunulmaz ve uygulama orada yeniden açılmaz.
- Şifre alanı gizliyken iOS güçlü şifre önerir ve Maestro'nun yazdığını yutar; kayıtta önce
  "Göster"e basılır.

## Simülatörde denenemeyenler

Gerçek telefonda bakılır:

- VoiceOver ve TalkBack ile kullanım
- Android (bu kurulum yalnızca iOS)
- Uçak modu, zayıf bağlantı ve bağlantısız çıkış
- İki telefonun aynı anda kullanımı (akışlar iki kişiyi tek cihazda sırayla dener ya da eşin yerine API'yi çağırır), kodun gerçek bir mesajlaşma uygulamasıyla paylaşılması
- Bildirimler, gerçek hız ve pil, mağaza derlemesi (deneme Expo Go'da yapılır)
- Bulut tarafı: fifti-dev ayarları ve IP başına deneme sınırı

## Kaldırma

```bash
e2e/kapat.sh
xcrun simctl delete fifti-qa
rm -rf ~/.fifti-qa
```

Maestro kayıtlarını `~/.maestro` klasörüne yazar; Maestro'yu başka işte kullanmıyorsan onu da
silebilirsin. Supabase'in Docker imajlarını başka projeler de kullanıyor olabilir, bu yüzden
listede yoktur.
