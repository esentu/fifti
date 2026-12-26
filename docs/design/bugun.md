# Bugün

Alt menünün ilk sekmesi ve ana ekran. Hikâyeler: H8.1, H11, H12.

## Boş hâl (#25)
Evde hiç görev yokken:

1. Başlık `tab.today` (`title`), solda. Üst satır, logo ve çıkış düğmesi yoktur; çıkış "Ev" sekmesindedir (H8.4).
2. Davet kartı, yalnızca tek üyeliyken: `LinkCard`, başlık `today.invite.title`, açıklama `today.invite.body`. Dokununca "Ev" sekmesi açılır; kod oradaki davet kartındadır (H8.1).
3. Boş durum kartı: ortalı 56px tamamlanmış logo (süs), altında `today.empty.title` (`heading`) ve `today.empty.body` (`textMuted`).

**#25 için sınır:** Ekranda görev ekleme düğmesi ve tarih yoktur. Çalışmayan düğme konmaz (#25); günü sunucu belirlediği için tarih telefondan alınmaz. İkisi görev verisiyle birlikte gelir (#31, #32).

**Yenileme (#32'ye kadar):** Aşağı çekince, uygulama öne gelince ve sekme açılınca ev bilgisi yenilenir; ikinci kişi katılınca davet kartı kalkar. Hata başlığın altındaki mesaj kutusunda, düğmesi `common.retry`.

## Ekran okuyucu
Sıra: başlık, varsa mesaj kutusu, davet kartı, boş durum başlığı ve açıklaması. Davet kartı tek düğme olarak okunur. Logo gizlenir.
