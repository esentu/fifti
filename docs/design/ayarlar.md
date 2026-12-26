# Fifti ayarları

Hikâyeler: #37 (görünüm, dil), #51 (ad), #57 (evi olmayan kişi). "Ev" sekmesinin ya da ev seçiminin (`ev-secimi.md`) üst satırındaki `settings.title` düğmesinden açılır, geri dönünce açıldığı ekrana gelinir; alt menüsü yoktur.

Adı her yerde "Fifti ayarları"dır, yalnızca "Ayarlar" yazılmaz: telefon denemesinde telefonun ayarlarıyla karıştı.

## Yerleşim
1. Üst satır: geri
2. Başlık `settings.title`
3. **Ad:** `field.memberName.label` alanı, yardım `field.memberName.hint`; mesaj kutusu yeri; ana düğme `settings.name.save`
4. **Bu telefon:** Bölüm başlığı `settings.phone` (`heading`, başlık rolü), altında `settings.subtitle` (`textMuted`). Üstünde 1px `divider`. Bu açıklama ad için geçerli değildir; ad her yerde değişir.
5. Seçenek listesi `settings.appearance.label`: `settings.sameAsPhone`, `settings.appearance.light`, `settings.appearance.dark`
6. Seçenek listesi `settings.language.label`: `settings.sameAsPhone`, `settings.language.tr`, `settings.language.en`

Dil adları çevrilmez; yanlış dilde kalan kişi kendi dilini tanır. İki listenin de ilk seçeneği varsayılandır.

## Ad
- Alan şu anki adla dolu açılır. Kayıttaki kural, klavye ve otomatik doldurma geçerlidir (`kayit.md`); klavyenin düğmesi "bitti"dir ve kaydeder.
- Yalnızca `settings.name.save` kaydeder. Kaydetmeden geri dönülürse yazılan sorulmadan bırakılır.
- **Alan hatası:** `field.memberName.required`, `field.memberName.tooLong`; istek gitmez.
- **Yükleniyor:** Alan kapanır, düğmenin etiketi `settings.name.saving` olur. Görünüm ve dil açık kalır.
- **Başarılı:** Ekran değişmez; alanda sunucunun sakladığı ad, mesaj kutusunda `settings.name.saved` (bilgi) görünür. Kişi yazmaya başlayınca kalkar. "Bugün", "Görevler" ve "Ev" hemen, eşin açık telefonu canlı haberle yenilenir.
- **E8, E9:** Mesaj kutusunda, düğmesi `common.retry`. Yazılan alanda kalır, öbür ekranlarda eski ad durur. İstek sunucuda tamamlanmış olabilir: ev bilgisi bir kez kendiliğinden okunur, yeni ad gelirse hata yerine `settings.name.saved` görünür.
- Ad başka telefondan değişirse, kişi yazmıyorsa alan da değişir.
- **Evi olmayan kişi:** Ad profilden okunur. Okunana kadar alan kapalı, düğme yükleniyor hâlindedir (`common.loading`). Okunamazsa alan ve düğme kapalı kalır, mesaj kutusunda E8 ya da E9 ve `common.retry` görünür; görünüm ve dil çalışır. Hesap silinmişse oturum kapanır ve giriş ekranı açılır.
- Ekran açıkken kişi başka telefonundan bir eve katılırsa "Bugün", evden ayrılırsa ev seçimi kendiliğinden açılır; kaydedilmemiş ad bırakılır.

## Görünüm ve dil
- Seçim hemen uygulanır; kaydet düğmesi ve onay mesajı yoktur. Kaydırma yeri ve ekran değişmez.
- "Telefonla aynı" seçiliyken telefonun ayarı değişirse Fifti de değişir. Telefonun dilleri desteklenmiyorsa Fifti İngilizcedir.
- Seçim uygulamanın tamamına uygulanır: uyarı pencereleri, klavye, durum çubuğu, tarihler ve paylaşılan davet metni dahil.
- Bu telefonda saklanır; çıkış, ev silme ve evden ayrılma silmez, diğer telefonu etkilemez.
- Açılışta seçim okunmadan ekran çizilmez; sistem açılış görüntüsü o ana kadar kalır. Yanlış renk ya da dil bir an görünmez.

## Görünüm ve dilin durumları
- **Boş, yükleniyor, bağlantı yok:** Yoktur; görünüm ve dil bağlantısız çalışır. Ad için yukarıya bak.
- **Saklanan seçim okunamıyor ya da tanınmıyor:** "Telefonla aynı" geçerlidir, hata gösterilmez.
- **Seçim saklanamıyor:** O açılışta uygulanır, hata gösterilmez.

## Ekran okuyucu
Adın hatası, kaydedildiği ve bağlantı hatası görününce okunur. Listeler `radiogroup`, seçenekler `radio`; seçili olan söylenir. Dil adları kendi dilinde okunur (`accessibilityLanguage`). Dil değişince odak seçilen satırda kalır.
