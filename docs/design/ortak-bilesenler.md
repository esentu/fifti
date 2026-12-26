# Ortak bileşenler

Ekran tarifleri bu dosyadaki bileşenlere adıyla başvurur. Metin anahtarları: `metinler.md`. Renk ve ölçüler: `tema.md`.

## Ekran
- Zemin `background`. Kenar boşluğu `spacing.lg`, güvenli alanların içinde. İçerik en çok `size.contentMaxWidth` genişlikte ve ortalı.
- İçerik her zaman kaydırılabilir. Metin kesilmez, alt satıra geçer.
- **Üst satır:** en az 44px yüksek. Solda geri düğmesi ya da logo, sağda `common.signOut` (varsa).
- **Geri düğmesi:** "‹" işareti ve `common.back`, metin düğmesi. İşaret ekran okuyucudan gizlenir.
- **Ana ekranlar:** "Bugün" ve "Görevler"de üst satırın yerinde başlık durur; altta alt menü vardır (`alt-menu.md`).
- Ekran başlığı `title` stilinde, `accessibilityRole="header"`. Yeni ekran açılınca ekran okuyucu odağı başlığa gelir.

## Klavye açıkken (bütün formlar)
- Odaktaki alan, altındaki yardım ya da hata metniyle birlikte klavyenin üstünde görünür; ekran gerekirse kayar.
- Gönderme düğmesi formun devamındadır, klavyenin üstüne yapışmaz; kaydırarak ulaşılır.
- Klavye açıkken düğmeye ilk dokunuş çalışır (`keyboardShouldPersistTaps="handled"`).
- Klavyenin "ileri" tuşu sonraki alana geçer, son alandaki "git" tuşu formu gönderir.
- Boş yere dokununca ya da kaydırınca klavye kapanır.

## Düğmeler
Hepsi en az 44px yüksek ve geniş; `label` yazı stili, `accessibilityRole="button"`.

| Tür | Görünüm | Kullanım |
| --- | --- | --- |
| Ana | Zemin `primary`, yazı `onPrimary`, `radius.pill`, tam genişlik, `minHeight` 52. Basılıyken `primaryPressed` | Ekrandaki asıl iş; ekran başına en çok bir |
| İkincil | Zemin `surface`, kenarlık `outline`, yazı `text`, ölçüler aynı | İkinci seçenek |
| Metin | Zeminsiz, yazı `link` | Geri, çıkış, ekranlar arası geçiş |
| Silme | Zeminsiz, yazı `danger` | Yalnızca `homeDelete.action` |

**Yükleniyor:** Yazının yerine aynı renkte dönen gösterge gelir, düğmenin ölçüsü değişmez, ikinci basış çalışmaz. `accessibilityState={{ busy: true, disabled: true }}`, etiket ilgili "submitting" metni olur. Formdaki alanlar da düzenlemeye kapanır; geri ve çıkış açık kalır.

**Kapalı:** Zemin `background`, kenarlık `outline`, yazı `textMuted`, ölçüler aynı. `accessibilityState={{ disabled: true }}`. Yalnızca ev ekranında; başka bir istek sürerken ya da kod belirsizken (`ev-ekrani.md`).

**Eksik form:** Düğme soluklaştırılmaz. Basılınca istek gönderilmez, eksik alanlar gösterilir.

## Metin alanı
- Sıra: etiket (`label`), alan, altında yardım metni (`caption`, `textMuted`).
- Alan: zemin `surface`, kenarlık `outline` 1px, `radius.md`, `minHeight` 52, yazı `body`. Örnek metin (placeholder) kullanılmaz.
- **Odakta:** kenarlık `link` 2px. **Hatalı:** kenarlık `danger` 2px ve yardım metninin yerinde `danger` renginde hata metni. Kenarlık kalınlaşınca içerik kaymaz.
- Hata düğmeye basınca görünür, yazarken değil. Hatalı alan düzenlenmeye başlayınca hatası kalkar ve yardım metni geri gelir.
- Birden çok alan hatalıysa hepsi gösterilir, odak ilkine gider.
- Ekran okuyucu: `accessibilityLabel` alan etiketi, `accessibilityHint` o anda görünen yardım ya da hata metni.
- Alan hatası ayrıca mesaj kutusu gibi duyurulur (aşağıdaki "Görününce okunur" kuralı); ipucu kapalıyken ya da odak alandan ayrılmamışken de duyulur. Birden çok alan hatalıysa yalnızca ilkinin hatası duyurulur.
- Alanda sınırı aşan ad sessizce kesilmez; `tooLong` hatası gösterilir. Uzunluk, baştaki ve sondaki boşluklar atıldıktan sonra sayılır.

**Şifre alanı:** Sağ içte `field.password.show` / `field.password.hide` metin düğmesi (en az 44x44). Ekran okuyucu etiketi `showLabel` / `hideLabel`. Şifre gizli başlar. Şifrede boşluklar atılmaz.

## Seçenek listesi (ev tipi)
- Alt alta üç satır; her satırın tamamı dokunulur, `minHeight` 52, `surface` zemin, `outline` kenarlık, `radius.md`, aralarında `spacing.sm`.
- Solda daire işareti. Seçiliyken kenarlık `link` 2px ve dairenin içi `link` renginde dolu; seçim yalnızca renkle anlatılmaz.
- Başta hiçbiri seçili değildir.
- Kapsayıcı `accessibilityRole="radiogroup"`, etiketi soru metni. Satırlar `radio`, `accessibilityState={{ checked }}`.

## Boş durum kartı
`surface` zemin, `divider` kenarlık, `radius.lg`, iç boşluk `lg`, içerik ortalı: 56px logo (süs), `heading` başlık, `textMuted` açıklama, varsa ana düğme. Aralar `md`, başlık ile açıklama arası `sm`.

## Mesaj kutusu
- `radius.md`, iç boşluk `md`, metin `body` ve `text` renginde. Altında gerekirse bir metin düğmesi (en az 44px).
- **Hata:** zemin `dangerSurface`, solda `danger` renginde 4px şerit. Formlarda gönderme düğmesinin hemen üstünde durur.
- **Bilgi:** zemin `highlightSurface`, solda `brand.yellow` 4px şerit.
- Görününce okunur: `accessibilityLiveRegion="polite"` (Android) ve `AccessibilityInfo.announceForAccessibility` (iOS).
- Yeni istek başlayınca hata kutusu kalkar. Kendiliğinden zamanla kaybolmaz.

## Hata nerede görünür

| Hata | Yer | Düğme |
| --- | --- | --- |
| Alan kuralları, E3, E4 | Alanın altında | - |
| E1 | Mesaj kutusu | `signUp.goToSignIn` |
| E2, E7 | Mesaj kutusu | - |
| E5 | Mesaj kutusu | `homeJoin.createInstead` |
| E6 | Mesaj kutusu | `common.goHome` |
| E10, E11 | Ev ekranının üstündeki mesaj kutusu | - |
| E8, E9 (kod yenileme, ev silme) | İlgili düğmenin kartında ya da üstünde mesaj kutusu | Yok; aynı düğmeyle yeniden denenir |
| E8, E9 (ev ekranını yenileme) | Ev ekranının üstündeki mesaj kutusu | `common.retry` |
| E8, E9 (formda) | Mesaj kutusu | Yok; formun kendi düğmesiyle yeniden denenir |
| E8, E9 (ekran açılırken) | Açılış ekranı | `common.retry` |

Hiçbir hatada formdaki bilgiler silinmez; şifre de alanda kalır.

## Logo ve ev rozeti
- **Logo:** Yan yana, düz kenarları birbirine bakan iki yarım daire; aralarında çapın %4'ü kadar boşluk. Sol mercan, sağ mavi. Yanında ya da altında `start.title`.
- **Ev rozeti:** Aynı işaretin üyelikle değişen hâli. Tek üyede sol yarım dolu, sağ yarım kesikli `outline` çizgi. İki üyede iki yarım da dolu.
- **Üye işareti:** Üye satırında 24px'lik tek yarım daire: evi kuran mercan, sonradan katılan mavi. Renkler iki telefonda da aynıdır.
- Hepsi süstür ve ekran okuyucudan gizlenir. Görüntü dosyası gerekmez, köşe yuvarlama ile çizilir.

## Hareket
Ekran geçişleri dışında animasyon yoktur. Dönen gösterge sistem bileşenidir.
