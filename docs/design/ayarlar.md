# Fifti ayarları

Hikâye: #37. "Ev" sekmesinin üst satırındaki `settings.title` düğmesinden açılır; alt menüsü yoktur.

Adı her yerde "Fifti ayarları"dır, yalnızca "Ayarlar" yazılmaz: telefon denemesinde telefonun ayarlarıyla karıştı.

## Yerleşim
1. Üst satır: geri
2. Başlık `settings.title`, altında `settings.subtitle` (`textMuted`)
3. Seçenek listesi `settings.appearance.label`: `settings.sameAsPhone`, `settings.appearance.light`, `settings.appearance.dark`
4. Seçenek listesi `settings.language.label`: `settings.sameAsPhone`, `settings.language.tr`, `settings.language.en`

Dil adları çevrilmez; yanlış dilde kalan kişi kendi dilini tanır. İki listenin de ilk seçeneği varsayılandır.

## Davranış
- Seçim hemen uygulanır; kaydet düğmesi ve onay mesajı yoktur. Kaydırma yeri ve ekran değişmez.
- "Telefonla aynı" seçiliyken telefonun ayarı değişirse Fifti de değişir. Telefonun dilleri desteklenmiyorsa Fifti İngilizcedir.
- Seçim uygulamanın tamamına uygulanır: uyarı pencereleri, klavye, durum çubuğu, tarihler ve paylaşılan davet metni dahil.
- Bu telefonda saklanır; çıkış, ev silme ve evden ayrılma silmez, diğer telefonu etkilemez.
- Açılışta seçim okunmadan ekran çizilmez; sistem açılış görüntüsü o ana kadar kalır. Yanlış renk ya da dil bir an görünmez.

## Durumlar
- **Boş, yükleniyor, bağlantı yok:** Yoktur; ekran bağlantısız çalışır.
- **Saklanan seçim okunamıyor ya da tanınmıyor:** "Telefonla aynı" geçerlidir, hata gösterilmez.
- **Seçim saklanamıyor:** O açılışta uygulanır, hata gösterilmez.

## Ekran okuyucu
Listeler `radiogroup`, seçenekler `radio`; seçili olan söylenir. Dil adları kendi dilinde okunur (`accessibilityLanguage`). Dil değişince odak seçilen satırda kalır.
