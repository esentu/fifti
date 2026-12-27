# Yayın öncesi kontrol listesi

Bu listedeki her ücretli ya da hukuki adım kurucuların onayıyla yapılır.

## Hukuk ve gizlilik
- [ ] KVKK aydınlatma metni
- [ ] Gizlilik politikası (web'de erişilebilir bir sayfa)
- [ ] İki metinde de yazıyor: yanlış davet kodu denemelerini sınırlamak için IP adresi en fazla yaklaşık 1 gün saklanır; canlıda silindiği kontrol edildi (`purge-join-attempts` işi `cron.job` içinde etkin, `cron.job_run_details` içinde başarılı)
- [ ] Kullanım koşulları
- [ ] Uygulama içinden hesap ve veri silme (App Store ve Google Play şartı)
- [ ] App Store gizlilik etiketleri ve Google Play veri güvenliği formu

## Hesaplar ve marka
- [ ] Apple Developer hesabı (yıllık ücretli)
- [ ] Google Play geliştirici hesabı (tek seferlik ücretli)
- [ ] Alan adı, destek sayfası ve destek e-postası
- [ ] "Fifti" marka başvurusu (9 ve 42. sınıflar)
- [ ] Premium satışı başlamadan önce mağaza ödemelerini alacak şirket yapısı

## Mağaza
- [ ] Türkçe ve İngilizce mağaza metinleri ve ekran görüntüleri
- [ ] Uygulama simgesi ve açılış ekranı
- [ ] TestFlight ve Google Play iç test sürümleri
- [ ] Yaş sınırı ve içerik derecelendirmesi formları

## Teknik
- [ ] Canlı Supabase projesi, RLS politikaları gözden geçirildi
- [ ] Yedekleme planı
- [ ] Hata takibi ve analitik canlıda çalışıyor
- [ ] Kodla katılma canlı projede denendi. Supabase ya da PostgREST sürümü her yükseldiğinde CI'daki `POSTGREST_SURUMU` (`.github/workflows/veritabani.yml`) buluttakiyle eşitlenir ve katılma yeniden denenir: `join_household` 400 verirse `private.require_plain_join_request` yeni sorgu biçimine uydurulur. Geri dönüş yolu: katılma isteği sonuç vermez, sonuç ikinci bir istekle okunur (`docs/api/ev-fonksiyonlari.md`)
