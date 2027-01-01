# Ev ekranı

Alt menünün "Ev" sekmesi (`alt-menu.md`). Evin yönetildiği tek yer: işlemler kişi sayısına göre kaybolmaz, kapanır ve nedenini yazar. Hikâyeler: H3, H4.3, H5, H6.1, H6.4, H7, H8.4, H13, H14. Kullanan işler: #25 (menü), #26 (yönetim), #37 (ayarlar düğmesi).

## Yerleşim
1. Üst satır: solda metin düğmesi `settings.title` (`ayarlar.md`), sağda `common.signOut`. Sığmazsa ikincisi alt satıra iner.
2. Mesaj kutusu yeri
3. Ev rozeti (72px), altında ev adı (`title`, başlık rolü) ve ev tipi (`textMuted`), ortalı. 30 karakterlik ad iki satıra geçebilir, kesilmez. Büyük yazıda kelime bölünmez (`tema.md`, "Yazı").
4. Kart **Evdekiler** (`home.members`): üye satırları, en az 44px. Üye işareti, ad ve kendi satırında `home.you`. Evi kuran üsttedir. Uzun ad boşluksuz da olsa kendi hücresinde alt satıra geçer; hücre daralır, kart taşmaz ve `home.you` hep tam görünür.
5. Kart **Davet kodu**
6. Kart **Evi yönet** (`home.manage`): "Evden ayrıl" ve "Evi sil", arada 1px `divider`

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
- Rozet tamamlanır.
- Davet kartında kod ve düğme yoktur; başlığın altında `home.invite.full` (`textMuted`).

## Evi yönet
Her işlem: sola yaslı silme düğmesi (en az 44px), altında bir satır açıklama (`caption`, `textMuted`). Kapalıyken yazı `textMuted` olur ve açıklamanın yerini neden alır.

| İşlem | Tek üye | İki üye |
| --- | --- | --- |
| `homeLeave.action` | Kapalı, `homeLeave.closed` | Açık, `homeLeave.hint` |
| `homeDelete.action` | Açık, `homeDelete.hint` | Kapalı, `homeDelete.closed` |

- Bir istek sürerken öbür işlem, paylaşma ve yenileme de kapanır; açıklamalar değişmez.
- Hata kutusu, ilgili işlemin düğmesinin üstünde görünür; görünen kısmın dışındaysa ekran ona kayar.
- Büyük yazıda düğme iki satıra inerse açıklaması gibi sola yaslanır.

## Evden ayrılma
1. `homeLeave.action` telefonun uyarı penceresini açar: `homeLeave.confirmTitle`, `homeLeave.confirmBody`, düğmeler `common.cancel` (iptal türü) ve `homeLeave.action` (silme türü). Evde bekleyen ya da açılmış ödül varsa metnin sonuna bir boşlukla `homeLeave.confirmReward` eklenir; oyunlaştırma kapalıyken de, çünkü ödül yine silinir (H32.5). Ödül olup olmadığı okunamadıysa onaydan önce yeniden okunur: düğme `common.loading` hâlindedir; yine okunamazsa onay açılmaz, E8 ya da E9 düğmenin üstünde görünür.
2. Onaylanınca düğme yükleniyor hâline geçer (`homeLeave.leaving`).
3. Başarılıysa ev seçimi açılır, bilgi kutusunda `homeLeave.done`. Yinelenen istekte de sonuç aynıdır; kişi bu arada başka bir eve geçtiyse o evden ayrılmaz, hata gösterilmeden o evin ekranı görünür (H14.8).
4. **E8, E9:** Düğmenin üstünde; ekrandaki bilgiler kalır. İstek sunucuda tamamlanmış olabilir: ev bilgisi bir kez kendiliğinden istenir, kişinin evi kalmamışsa 3. adım uygulanır.
5. **E15:** Düğmenin üstünde; ekran tek üyeli hâle geçer, düğme kapanır. Davet kartı uzadığı için ekran mesajı gösterecek kadar kayar. Mesaj, kişi yeni bir işlem yapana, ekranı yenileyene ya da eve biri katılana kadar durur.
6. **Kalan kişi:** Ekranı tek üyeli hâle geçer, `home.waiting` görünür. Eski kod "Tek üye, süresi dolmuş kod" hâlindedir; yeni kod `home.invite.renew` ile alınır (H14.3). Ayrıca mesaj gösterilmez.

## Ev silme
1. `homeDelete.action` telefonun kendi uyarı penceresini açar: başlık `confirmTitle`, metin `confirmBody`, düğmeler `cancel` (iptal türü) ve `confirm` (silme türü). Metin görevlerin de silineceğini söyler (H13.4).
2. Onaylanınca `homeDelete.action` yükleniyor hâline geçer (`homeDelete.deleting`); paylaşma ve yenileme kapanır.
3. Başarılıysa ev seçimi açılır, bilgi kutusunda `homeDelete.done`. Silmeden hemen önce kişinin hâlâ bu evde olduğuna bakılır: başka telefonundan ayrılmışsa ev durur, istek gitmez ve ev seçimi bilgi kutusu olmadan açılır.
4. E8, E9 düğmenin üstünde hata kutusunda; ekrandaki bilgiler kalır, ama ev sunucuda silinmiş olabilir. "Kodun belirsiz kaldığı an" geçerlidir.
5. **Yinelenen istek (H7.7):** İstek hep ekranda görünen evi hedefler.
   - O ev zaten silinmişse hata gösterilmez; ev seçimi, 3. adımdaki gibi açılır.
   - Kişi bu arada başka bir eve geçtiyse o ev silinmez; hata gösterilmeden o evin ekranı görünür.

## Diğer durumlar
- **İlk yükleme ve bağlantı yok:** `acilis.md`.
- **Yenileme:** Aşağı çekme hareketi (sistem göstergesi). Mevcut bilgiler ekranda kalır. Ekran yeniden açılınca ve uygulama arka plandan öne gelince de bilgi kendiliğinden yenilenir (H6.4); süresi bu arada dolan kod da böylece doğru görünür (H5.5).
- **Yenileyince ev bulunamazsa:** Hata gösterilmez, ev seçimi bilgi kutusu olmadan açılır.
- **Yenileme başarısız (E8, E9):** Üstteki mesaj kutusunda hata, düğmesi `common.retry`; son bilinen bilgiler ekranda kalır.
- **Canlı eşitleme (H12.5, #32):** Üye katılınca ya da ayrılınca ekran kendiliğinden güncellenir. Bununla birlikte `home.invite.help` metni de değişir (`metinler.md`).
- **Bu sırada ikinci kişi katıldıysa:** Yenile ya da sil isteği sunucuda reddedilir. Ekran iki üyeli hâle geçer. `error.renewHomeFull` (E11, bilgi) "Davet kodu" kartında, `error.deleteHomeFull` (E10, hata) "Evi sil" düğmesinin üstünde görünür ve ekran mesajı gösterecek kadar kayar. Mesaj, kişi yeni bir işlem yapana, ekranı yenileyene ya da ev yeniden tek kişilik olana kadar durur.
- **Boş durum:** Yoktur; evde her zaman en az bir üye vardır.
- **Çıkış:** Onay sormaz, bağlantı olmasa da çalışır.

## Klavye açıkken
Metin alanı yoktur.

## Ekran okuyucu
- Kapalı işlem `disabled` olarak okunur; nedeni hemen ardından düz metin olarak gelir.
- Rozet ve üye işaretleri gizlenir. Kendi satırın `home.youLabel` olarak okunur.
- Kod `home.invite.codeLabel` ile harf harf okunur (`K 7 M 4 P X`).
- Yenilenen kod, silme sonucu ve yenileme hatası görününce okunur.
- Aşağı çekme hareketi ekran okuyucunun kendi kaydırma hareketiyle çalışmalıdır (sistemin `RefreshControl` bileşeni).
