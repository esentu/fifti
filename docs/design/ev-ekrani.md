# Ev ekranı

Alt menünün "Ev" sekmesi (`alt-menu.md`). Hikâyeler: H3, H4.3, H5, H6.1, H6.4, H7, H8.4.

## Yerleşim
1. Üst satır: solda 32px logo, sağda `common.signOut`
2. Mesaj kutusu yeri
3. Ev rozeti (72px), altında ev adı (`title`, başlık rolü) ve ev tipi (`textMuted`), ortalı. 30 karakterlik ad iki satıra geçebilir, kesilmez.
4. Kart **Evdekiler** (`home.members`): üye satırları, en az 44px. Üye işareti, ad ve kendi satırında `home.you`. Evi kuran üsttedir. Uzun ad boşluksuz da olsa kendi hücresinde alt satıra geçer; hücre daralır, kart taşmaz ve `home.you` hep tam görünür.
5. Kart **Davet kodu** (yalnızca tek üyeliyken)
6. `homeDelete.action` (yalnızca tek üyeliyken), davet kartından `xl` boşlukla ayrı

## Tek üye, geçerli kod
- İkinci satır: kesikli yarım daire ve `home.waiting` (`textMuted`).
- Davet kartı: başlık `home.invite.title`, `home.invite.help`, kod (`code` stili, ortalı, seçilebilir), `home.invite.validUntil`, ana düğme `home.invite.share`, ikincil düğme `home.invite.renew`, altında `home.invite.renewHint`.
- Kod **boşluksuz** gösterilir (`K7M4PX`); ortasına boşluk konursa karşıdaki kişi de boşlukla yazar ve kod reddedilir. Aralık yalnızca harf aralığıyla verilir.
- `%{date}` telefonun saat dilimine çevrilir: TR "2 Ocak Cumartesi 14:30", EN "Saturday, January 2 at 2:30 PM". Telefonun 12/24 saat ayarına uyulur.
- **Paylaş:** Telefonun paylaşım menüsü `home.invite.shareMessage` ile açılır. Metinde ev adı yoktur (H6.8). Menü kapatılırsa mesaj gösterilmez.
- **Yenile:** Onay sormaz; sonucu düğmenin altındaki metin söyler. Yüklenirken etiketi `home.invite.renewing` olur, paylaşma da kapanır. Bitince yeni kod ve tarih gelir, kartta bilgi kutusu `home.invite.renewed` görünür. E8, E9 kartın içinde hata kutusunda; ardından "Kodun belirsiz kaldığı an" geçerlidir.

### Kodun belirsiz kaldığı an
Yenileme ya da silme E8 veya E9 ile biterse istek sunucuda tamamlanmış, ekrandaki kod geçersizleşmiş olabilir (H5.4, H7.4).

- `home.invite.share` kapalı görünür ve çalışmaz. Kod `textMuted` renginde ve seçilemez. `home.invite.renew` ve `homeDelete.action` açık kalır.
- Uygulama ev bilgisini bir kez kendiliğinden ister. Bu istek de başarısızsa ikinci bir hata kutusu çıkmaz; aşağı çekme, ekranın yeniden açılması ya da başarılı bir yenileme bilgiyi günceller.
- Güncel kod sunucudan gelince kod ve paylaşma normale döner:
  - Kod aynıysa hata kutusu, kişi yeni bir işlem yapana ya da ekranı yenileyene kadar kalır; böylece mesaj okunmadan kaybolmaz.
  - Yenilemeden sonra kod değişmişse yenileme tamamlanmıştır: yeni kod ve tarih görünür, hata kutusunun yerine `home.invite.renewed` gelir.

## Tek üye, süresi dolmuş kod
- Kodun üstünde `danger` renginde `home.invite.expired`; kod `textMuted` renginde, seçilemez. Üstü çizilmez.
- `home.invite.expiredHelp`; ana düğme `home.invite.renew`. Paylaşma, tarih ve `renewHint` görünmez.
- Sürenin dolduğuna sunucu karar verir; ekran telefonun saatine göre bu hâle geçmez.

## İki üye
- Rozet tamamlanır. Üyelerin altında bilgi kutusu `home.complete`.
- Davet kartı ve `homeDelete.action` hiç görünmez.

## Ev silme
1. `homeDelete.action` telefonun kendi uyarı penceresini açar: başlık `confirmTitle`, metin `confirmBody`, düğmeler `cancel` (iptal türü) ve `confirm` (silme türü).
2. Onaylanınca `homeDelete.action` yükleniyor hâline geçer (`homeDelete.deleting`); paylaşma ve yenileme kapanır.
3. Başarılıysa ev seçimi açılır, bilgi kutusunda `homeDelete.done`.
4. E8, E9 düğmenin üstünde hata kutusunda; ekrandaki bilgiler kalır, ama ev sunucuda silinmiş olabilir. "Kodun belirsiz kaldığı an" geçerlidir.
5. **Yinelenen istek (H7.7):** İstek hep ekranda görünen evi hedefler.
   - O ev zaten silinmişse hata gösterilmez; ev seçimi, 3. adımdaki gibi açılır.
   - Kişi bu arada başka bir eve geçtiyse o ev silinmez; hata gösterilmeden o evin ekranı görünür.

## Diğer durumlar
- **İlk yükleme ve bağlantı yok:** `acilis.md`.
- **Yenileme:** Aşağı çekme hareketi (sistem göstergesi). Mevcut bilgiler ekranda kalır. Ekran yeniden açılınca ve uygulama arka plandan öne gelince de bilgi kendiliğinden yenilenir (H6.4); süresi bu arada dolan kod da böylece doğru görünür (H5.5).
- **Yenileyince ev bulunamazsa:** Hata gösterilmez, ev seçimi bilgi kutusu olmadan açılır.
- **Yenileme başarısız (E8, E9):** Üstteki mesaj kutusunda hata, düğmesi `common.retry`; son bilinen bilgiler ekranda kalır.
- **Bu sırada ikinci kişi katıldıysa:** Yenile ya da sil isteği sunucuda reddedilir. Ekran iki üyeli hâle geçer, üstteki mesaj kutusunda `error.renewHomeFull` (E11, bilgi) ya da `error.deleteHomeFull` (E10, hata) görünür.
- **Boş durum:** Yoktur; evde her zaman en az bir üye vardır.
- **Çıkış:** Onay sormaz, bağlantı olmasa da çalışır.

## Klavye açıkken
Metin alanı yoktur.

## Ekran okuyucu
- Rozet ve üye işaretleri gizlenir. Kendi satırın `home.youLabel` olarak okunur.
- Kod `home.invite.codeLabel` ile harf harf okunur (`K 7 M 4 P X`).
- Yenilenen kod, silme sonucu ve yenileme hatası görününce okunur.
- Aşağı çekme hareketi ekran okuyucunun kendi kaydırma hareketiyle çalışmalıdır (sistemin `RefreshControl` bileşeni).
