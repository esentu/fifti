# Durum: yeni sohbet buradan devam eder

Son güncelleme: 2027-01-02. CTO, sohbeti kapatmadan önce bu dosyayı günceller; biten satır silinir, geçmiş birikmez. Ayrıntı panoda ve PR'larda durur.

## Neredeyiz
- **Sprint 1 ve 2'nin özellikleri `main`'de:** hesap, ev, görevler, Bugün, canlı eşitleme, evden ayrılma, ad değiştirme.
- **Sprint 3'ün (ortak giderler) özellikleri `main`'de:** gider ekranları, aylık bütçe, canlı görünme. qa'nın uçtan uca denemesi geçti (#70). Kurallar (`docs/specs/giderler.md`) ve sunucu (`docs/api/gider-fonksiyonlari.md`) da `main`'de.
- **Sprint 4'ün (ayın özeti) özellikleri `main`'de:** kategori toplamları, biten işler (yarış ya da ortak), oyunlaştırma ayarı (kapalı başlar). qa'nın uçtan uca denemesi geçti (#100). Kurallar: `docs/specs/katki-ve-butce.md`, sunucu: `docs/api/ozet-fonksiyonlari.md`.
- **Sprint 5'in oyun bölümü `main`'de:** puan, puanlı yarış, teşekkür, haftalık hedef, ödül, ev sağlığı. qa'nın uçtan uca denemesi geçti (#115). Kurallar: `docs/specs/puanli-oyun.md`, sunucu: `docs/api/gorev-fonksiyonlari.md` ve `docs/api/hafta-fonksiyonlari.md`. fifti-dev'de ilk hedef 4 Ocak 2027 Pazartesi başlar.
- **Sprint 5'in görev takası `main`'de:** sunucu, ekranlar. qa'nın uçtan uca denemesi geçti (#129). Kurallar: `docs/specs/gorev-takasi.md`, sunucu: `docs/api/takas-fonksiyonlari.md`.

## Sıradaki işler
1. Sprint 6 (hazır paketler ve hızlı kurulum) sürüyor. Kapsam onaylandı: `docs/specs/hazir-paketler-ve-kurulum.md`. Sıra: #146 tasarım, #147 sunucu (migration), #148 ve #149 ekranlar, #150 qa. Tasarımı kurucu onaylamadan kod başlamaz; kurucuların telefon denemeleri bu sırada sürer, kullanımı bozan hata öne geçer.
2. Küçük düzeltme: #143 (ara yazı boyunda 3 px kayma, önceliği düşük).
3. Ev arkadaşı bölüşümü ayrı bir sprintte yapılacak; sırası kurucularla seçilir.

Haftalık kullanım sınırlı: aynı anda az ajan çalışır.

## Kuruculardan beklenen
- Sprint 2 deneme listesi: #33'teki 10 adımlık yorum. Sonuç gelince #33 kapanır.
- Sprint 3 deneme listesi: #70'teki 10 adımlık yorum. Sonuç gelince #70 kapanır.
- Sprint 4 deneme listesi: #100'deki 10 adımlık yorum. Farklı çıkan adım oraya yazılır.
- Sprint 5 oyununun deneme listesi: #115'teki 10 adımlık yorum. #115 kapalı; farklı çıkan adım oraya yazılır.
- Takasın deneme listesi: #129'daki 10 adımlık yorum. Sonuç gelince #107 kapanır.

## Yayından önce
- #40 Android, bağlantısız kullanım, ekran okuyucu. #45 hesap silme (önce #80).
- "Şifremi unuttum" için e-posta servisi: maliyeti kuruculara sorulacak. `docs/launch-checklist.md`.

## Çalışırken bilinmesi gerekenler
- **Telefonda deneme:** ana klasörde `npx expo start --go --port 8081`. Merge'den sonra `git pull --ff-only` yeter; paket değiştiyse `npm install` da gerekir.
- **Veritabanı:** `main`'e giren migration fifti-dev'e kendiliğinden uygulanır ve bir daha değiştirilmez; düzeltme yeni dosyayla gelir.
- **Görevlere yazan yeni yollar** önce evi kilitlemeli; haftanın planını tablo tetikleyicileri yazar (`docs/akislar.md`).
- **Yerel denemeler:** ajanlar kendi worktree'lerinde, kendi adları ve portlarıyla yerel Supabase ve simülatör açar. Ana klasöre, 8081'e, `.env`'ye ve buluta dokunmazlar. Simülatör akışları: `e2e/README.md`.
- **Üst üste PR:** bir dal başka bir açık PR'ın üstündeyse sırayla merge edilir; alttaki girince üsttekine `main` alınır ve CI yeniden beklenir.
- **Makine yoğunken** jest sahte zaman aşımı verebilir; önce tek başına yeniden çalıştırılır.
