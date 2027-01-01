# Durum: yeni sohbet buradan devam eder

Son güncelleme: 2027-01-01. CTO, sohbeti kapatmadan önce bu dosyayı günceller; biten satır silinir, geçmiş birikmez. Ayrıntı panoda ve PR'larda durur.

## Neredeyiz
- **Sprint 1 ve 2'nin özellikleri `main`'de:** hesap, ev, görevler, Bugün, canlı eşitleme, evden ayrılma, ad değiştirme.
- **Sprint 3'ün (ortak giderler) özellikleri `main`'de:** gider ekranları, aylık bütçe, canlı görünme. qa'nın uçtan uca denemesi geçti (#70). Kurallar (`docs/specs/giderler.md`) ve sunucu (`docs/api/gider-fonksiyonlari.md`) da `main`'de.
- **Sprint 4'ün (ayın özeti) özellikleri `main`'de:** kategori toplamları, biten işler (yarış ya da ortak), oyunlaştırma ayarı (kapalı başlar). qa'nın uçtan uca denemesi geçti (#100). Kurallar: `docs/specs/katki-ve-butce.md`, sunucu: `docs/api/ozet-fonksiyonlari.md`.

- **Sprint 5 (puanlı oyun, sonra görev takası) başladı.** Kurallar onaylandı: `docs/specs/puanli-oyun.md`, `docs/specs/gorev-takasi.md`.

## Sıradaki işler
1. #110 oyun ekranlarının tasarımı. Kurucu onaylamadan ekran kodu başlamaz.
2. Sonra sırayla #111 ve #112 (sunucu; migration içerir, kurucu merge eder), #113 ve #114 (ekranlar), #115 (qa).
3. #107 görev takası: #115 bitince. İş taslakları takas spec'inin sonunda. Yetişmezse Sprint 6'nın ilk işi olur.
4. Ev arkadaşı bölüşümü ayrı bir sprintte yapılacak; sırası kurucularla seçilir.
5. Küçük hata: #105, özetin nadir durumlarda geç yenilenmesi.

Haftalık kullanım sınırlı: aynı anda az ajan çalışır.

## Kuruculardan beklenen
- Sprint 2 deneme listesi: #33'teki 10 adımlık yorum. Sonuç gelince #33 kapanır.
- Sprint 3 deneme listesi: #70'teki 10 adımlık yorum. Sonuç gelince #70 kapanır.
- Sprint 4 deneme listesi: #100'deki 10 adımlık yorum. Farklı çıkan adım oraya yazılır.
- Oyun tasarımının onayı: #110 bitince.

## Yayından önce
- #40 Android, bağlantısız kullanım, ekran okuyucu. #45 hesap silme (önce #80).
- "Şifremi unuttum" için e-posta servisi: maliyeti kuruculara sorulacak. `docs/launch-checklist.md`.

## Çalışırken bilinmesi gerekenler
- **Telefonda deneme:** ana klasörde `npx expo start --go --port 8081`. Merge'den sonra `git pull --ff-only` yeter; paket değiştiyse `npm install` da gerekir.
- **Veritabanı:** `main`'e giren migration fifti-dev'e kendiliğinden uygulanır ve bir daha değiştirilmez; düzeltme yeni dosyayla gelir.
- **Yerel denemeler:** ajanlar kendi worktree'lerinde, kendi adları ve portlarıyla yerel Supabase ve simülatör açar. Ana klasöre, 8081'e, `.env`'ye ve buluta dokunmazlar. Simülatör akışları: `e2e/README.md`.
- **Üst üste PR:** bir dal başka bir açık PR'ın üstündeyse sırayla merge edilir; alttaki girince üsttekine `main` alınır ve CI yeniden beklenir.
- **Makine yoğunken** jest sahte zaman aşımı verebilir; önce tek başına yeniden çalıştırılır.
