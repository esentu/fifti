# Durum: yeni sohbet buradan devam eder

Son güncelleme: 2026-12-27. CTO, sohbeti kapatmadan önce bu dosyayı günceller; biten satır silinir, geçmiş birikmez. Ayrıntı panoda ve PR'larda durur.

## Neredeyiz
- **Sprint 1 ve 2'nin özellikleri `main`'de:** hesap, ev, görevler, Bugün, canlı eşitleme, evden ayrılma, ad değiştirme.
- **Sprint 3 (ortak giderler) sürüyor.** Kurallar (`docs/specs/giderler.md`) ve sunucu (`docs/api/gider-fonksiyonlari.md`) `main`'de. Tasarımı Tuğçe 2026-12-26'da onayladı (`docs/design/giderler.md`, `gider-formu.md`, `butce.md`). Gider ekranları (#67, PR #82) `main`'de.

## Sıradaki işler
1. **#69** Bütçe ve canlı görünme. Yorumlarında ek kriterler var. Dal: `feat/69-butce-ve-canli`.
2. **#70** Sprint 3 uçtan uca denemesi, ardından kuruculara demo özeti.
3. **#83, #84** Küçük ekran hataları: liste aşağıdayken görünmeyen sonuç mesajı, silme hatasında düğmenin çubuğun arkasında kalması.

## Kuruculardan beklenen
- Sprint 2 deneme listesi: #33'teki 10 adımlık yorum. Sonuç gelince #33 kapanır.
- Giderler telefonda: ekleme, düzenleme, silme; formdan kenardan geri kaydırarak çıkma (simülatörde denenemedi).

## Yayından önce
- #40 Android, bağlantısız kullanım, ekran okuyucu. #45 hesap silme. #9'da yalnızca bulut tarafı denetimleri kaldı.
- "Şifremi unuttum" için e-posta servisi: maliyeti kuruculara sorulacak. `docs/launch-checklist.md`.

## Çalışırken bilinmesi gerekenler
- **Telefonda deneme:** ana klasörde `npx expo start --go --port 8081`. Merge'den sonra `git pull --ff-only` yeter; paket değiştiyse `npm install` da gerekir.
- **Veritabanı:** `main`'e giren migration fifti-dev'e kendiliğinden uygulanır ve bir daha değiştirilmez; düzeltme yeni dosyayla gelir.
- **Yerel denemeler:** ajanlar kendi worktree'lerinde, kendi adları ve portlarıyla yerel Supabase ve simülatör açar. Ana klasöre, 8081'e, `.env`'ye ve buluta dokunmazlar. Simülatör akışları: `e2e/README.md`.
- **Üst üste PR:** bir dal başka bir açık PR'ın üstündeyse sırayla merge edilir; alttaki girince üsttekine `main` alınır ve CI yeniden beklenir.
- **Makine yoğunken** jest sahte zaman aşımı verebilir; önce tek başına yeniden çalıştırılır.
