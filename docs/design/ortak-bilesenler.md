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
- Gönderme düğmesi formun devamındadır, klavyenin üstüne yapışmaz; kaydırarak ulaşılır. İstisna görev, gider, bütçe ve ödül formları, hazır görevler ve kurulum: düğme ekranın altında sabit çubuktadır, klavye açılınca onun üstüne çıkar (`gorev-formu.md`).
- Klavye açıkken düğmeye ilk dokunuş çalışır (`keyboardShouldPersistTaps="handled"`).
- Klavyenin "ileri" tuşu sonraki alana geçer, son alandaki "git" tuşu formu gönderir.
- Boş yere dokununca ya da kaydırınca klavye kapanır.

## Düğmeler
Hepsi en az 44px yüksek ve geniş; `label` yazı stili, `accessibilityRole="button"`.

| Tür | Görünüm | Kullanım |
| --- | --- | --- |
| Ana | Zemin `primary`, yazı `onPrimary`, köşe sabit 26px (`size.control / 2`; büyük yazıda satırlar köşeden taşmasın diye artmaz), tam genişlik, `minHeight` 52. Basılıyken `primaryPressed` | Ekrandaki asıl iş; ekran başına en çok bir |
| İkincil | Zemin `surface`, kenarlık `outline`, yazı `text`, ölçüler aynı | İkinci seçenek |
| Metin | Zeminsiz, yazı `link` | Geri, çıkış, ekranlar arası geçiş |
| Silme | Zeminsiz, yazı `danger` | `homeDelete.action`, `homeLeave.action`, `taskDelete.action`, `expenseDelete.action` |

**Yükleniyor:** Yazının yerine aynı renkte dönen gösterge gelir, düğmenin ölçüsü değişmez, ikinci basış çalışmaz. `accessibilityState={{ busy: true, disabled: true }}`, etiket ilgili "submitting" metni olur. Formdaki alanlar da düzenlemeye kapanır; geri ve çıkış açık kalır.

**Kapalı:** Zemin `background`, kenarlık `outline`, yazı `textMuted`, ölçüler aynı. `accessibilityState={{ disabled: true }}`. Zeminsiz düğmede yalnızca yazı `textMuted` olur. Başka bir istek sürerken, kod belirsizken (`ev-ekrani.md`) ya da işlem o an yapılamıyorken kullanılır. Son durumda nedeni hemen altında yazar (G.8); kullanılamayan işlem gizlenmez.

**Eksik form:** Düğme soluklaştırılmaz. Basılınca istek gönderilmez, eksik alanlar gösterilir.

## Metin alanı
- Sıra: etiket (`label`), alan, altında yardım metni (`caption`, `textMuted`).
- Alan: zemin `surface`, kenarlık `outline` 1px, `radius.md`, `minHeight` 52, yazı `body`. Örnek metin (placeholder) kullanılmaz.
- **Odakta:** kenarlık `link` 2px. **Hatalı:** kenarlık `danger` 2px ve yardım metninin yerinde `danger` renginde hata metni. Kenarlık kalınlaşınca içerik kaymaz.
- **Kalıcı yardım:** Yardım metni kişinin her an bilmesi gereken bir şeyi söylüyorsa (gider notunu kimin gördüğü) hata onun yerine geçmez: önce hata, altında yardım yazar. İpucu ikisini bu sırayla okur.
- Hata düğmeye basınca görünür, yazarken değil. Hatalı alan düzenlenmeye başlayınca hatası kalkar ve yardım metni geri gelir.
- Birden çok alan hatalıysa hepsi gösterilir, odak ilkine gider.
- Ekran okuyucu: `accessibilityLabel` alan etiketi, `accessibilityHint` o anda görünen yardım ya da hata metni.
- Alan hatası ayrıca mesaj kutusu gibi duyurulur (aşağıdaki "Görününce okunur" kuralı); ipucu kapalıyken ya da odak alandan ayrılmamışken de duyulur. Birden çok alan hatalıysa yalnızca ilkinin hatası duyurulur.
- Alanda sınırı aşan ad sessizce kesilmez; `tooLong` hatası gösterilir. Uzunluk, baştaki ve sondaki boşluklar atıldıktan sonra sayılır.

**Şifre alanı:** Sağ içte `field.password.show` / `field.password.hide` metin düğmesi (en az 44x44). Ekran okuyucu etiketi `showLabel` / `hideLabel`. Şifre gizli başlar. Şifrede boşluklar atılmaz.

## Seçenek listesi (ev tipi, sorumlu, ayarlar)
- Alt alta satırlar; her satırın tamamı dokunulur, `minHeight` 52, `surface` zemin, `outline` kenarlık, `radius.md`, aralarında `spacing.sm`.
- Solda daire işareti. Seçiliyken kenarlık `link` 2px ve dairenin içi `link` renginde dolu; seçim yalnızca renkle anlatılmaz.
- Ev tipinde başta hiçbiri seçili değildir; öbürlerinde ön seçim vardır.
- Satırda gerekirse metnin altında `caption` açıklama durur.
- Kapsayıcı `accessibilityRole="radiogroup"`, etiketi soru metni. Satırlar `radio`, `accessibilityState={{ checked }}`.

## Seçenek kutuları (tekrar, gün, zorluk, kategori, tarih, ödül önerisi)
Kısa seçenekler için yan yana tek seçim.
- Üstte etiket (`label`). Kutular eşit genişlikte, aralarında `spacing.sm`; en az 44x44, `radius.md`, metin ortalı `body`.
- Kategoride ön seçim yoktur; seçilmeden basılırsa hata kutuların altında yazar. Kutuların kenarlığı değişmez; dokuz kırmızı kutu suçlar gibi durur.
- Seçili değil: zemin `surface`, kenarlık `outline`. Seçili: zemin `primary`, yazı `onPrimary` ve `label` stili.
- Ayın günlerinde sütun sayısı genişliğe göre: kutu 44px'in altına inmeyecek en çok sütun, en fazla 7 (320 genişlikte 5, 375'te 6). Son satır sola yaslıdır.
- Kategori ve tarihte sabit yazı katı yoktur: seçeneklerden birinin en uzun kelimesi kutuya sığmıyorsa bütün grup tek sütuna iner. Telefonun yazısı büyütülmemişse sütunlar 320 genişlikte de korunur; orada hepsi sığar.
- Görev formunda yazı 1.3 kattan fazla büyükse metinli kutular tek sütuna iner, hafta günleri 2 sütuna. Ayın günlerinde sütun sayısı kutu en az 44px çarpı yazı katı olacak biçimde azalır.
- Kapsayıcı `radiogroup`, kutular `radio`, `accessibilityState={{ checked }}`.
- **Küçük yazılı hâl** (#146, yalnızca `hazir-gorevler.md`, "Kim yapacak?"): Kutuda yazı `caption`, seçilide `captionStrong`; dikey iç boşluk yok, `minHeight` 44; böylece iki satırlık ad (40px) 44px'e sığar. Yeni bileşen değil, `OptionGrid`in seçeneğidir: aynı ekranda en çok 23 görev alt alta durur ve kişinin adı gelince satır uzamamalıdır. Etiket yazmaz, ekran okuyucu okur.

## İşaretli satır (hazır görev, kurulumda oyunlaştırma)
Birden çok seçim ya da tek aç-kapa için. Yeni çizim yoktur: "Bugün"deki `CheckCircle` ve satır ölçüsü.
- Satırın tamamı dokunulur, `checkbox`. Seçim, dolu daire ve onay işaretiyle görünür; yalnızca renkle anlatılmaz.
- "Seçenek listesi"nden ayrı durur, çünkü orada tek seçenek seçilir ve dairenin içinde nokta vardır.

## Ay satırı
"Giderler"de, "Ayın özeti"nde ve gider formunun "Başka gün" bölümünde aylar arasında gezdirir.
- Solda "‹", ortada ay adı (`heading`, ortalı): "Aralık 2026" / "December 2026", sağda "›". Düğmeler 44x44, `link` renginde.
- Gidilecek ay yoksa düğme yerinde kalır, `textMuted` olur ve kapanır.
- Ay adı düğmelerin arasında iki satıra inebilir, kelime bölünmez.
- Ekran okuyucu: `expenses.previousMonth`, `expenses.nextMonth`; ay değişince yeni ay duyurulur, odak düğmede kalır.

## Alttan açılan panel
Bir görevle ne yapılacağını seçmek için ("Bugün"). `Modal` ile yapılır, ek paket gerekmez.
- Arkada `overlay`; panel altta, `surface` zemin, üst köşeler `radius.lg`, iç boşluk `lg`, altına güvenli alan eklenir. En çok `size.contentMaxWidth` genişlikte. Sığmazsa içi kayar.
- Karartılan yere dokununca, Android geri tuşuyla ve `common.cancel` ile kapanır.
- Ekran okuyucu: `accessibilityViewIsModal`; odak panel başlığına gelir, kapanınca açan satıra döner.

## Boş durum kartı
`surface` zemin, `divider` kenarlık, `radius.lg`, iç boşluk `lg`, içerik ortalı: 56px logo (süs), `heading` başlık, `textMuted` açıklama, varsa ana düğme ve altında ikincil düğme (hiç görev yokken, #146). Aralar `md`, başlık ile açıklama arası `sm`.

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
| E10 | "Evi yönet" kartında, "Evi sil" düğmesinin üstünde | - |
| E11 | "Davet kodu" kartında | - |
| E8, E9 (kod yenileme, ev silme) | İlgili düğmenin kartında ya da üstünde mesaj kutusu | Yok; aynı düğmeyle yeniden denenir |
| E8, E9 (ev ekranını yenileme) | Ev ekranının üstündeki mesaj kutusu | `common.retry` |
| E8, E9 (evden ayrılma) | "Evi yönet" kartında, düğmenin üstünde | Yok; aynı düğmeyle yeniden denenir |
| E15 | "Evi yönet" kartında, "Evden ayrıl" düğmesinin üstünde | - |
| E8, E9, E13 (tamamlama, geri alma) | Görevin satırında (`bugun.md`) | `common.retry`; E13'te yok |
| E12 | "Bugün" ya da "Görevler"in üstündeki mesaj kutusu | - |
| E14 | "Bugün"ün üstünde; görev formunda sorumlu listesinin altında | - |
| E8, E9 (formda) | Mesaj kutusu | Yok; formun kendi düğmesiyle yeniden denenir |
| E16 | "Giderler"in üstündeki mesaj kutusu | - |
| E14 (gider) | Gider formunda ödeyen listesinin altında | - |
| Tarih sınırı (gider) | Gider formunda tarih bölümünün altında | - |
| E8, E9 (gider ve bütçe) | Formun alt çubuğunda; silmede silme düğmesinin üstünde | Yok; aynı düğmeyle yeniden denenir |
| E8, E9 (teşekkür) | Görevin satırında; formda "Son tamamlama" kartında | `common.retry` |
| E8, E9 ("Yaptık") | O ödülün kutusunda, düğmenin üstünde | Yok; aynı düğmeyle yeniden denenir |
| E8, E9 (ödül formu) | Formun alt çubuğunda | Yok; aynı düğmeyle yeniden denenir |
| E8, E9 ("Evin haftası") | Üstteki mesaj kutusu; "Bugün"deki şeritte yalnızca `week.unavailable` | `common.retry` |
| E8, E9 (oyunlaştırma ayarı) | "Fifti ayarları"nda listenin altında | `common.retry` |
| E8, E9 (takas isteği gönderme), E17 | Özet panelinde, düğmenin üstünde | Yok; aynı düğmeyle yeniden denenir |
| E8, E9 (takasa yanıt) | Karşılama kartının yazı alanında | Yok; aynı düğmeyle yeniden denenir |
| E8, E9 (takası geri çekme) | Bekleyen istek kartında, düğmenin üstünde | Yok; aynı düğmeyle yeniden denenir |
| E18 | Yanıtlarken ve geri çekerken kartın içinde, gönderirken ekranın üstünde (`gorev-takasi.md`) | - |
| E8, E9 (hazır görevler açılırken) | Paketlerin yerinde mesaj kutusu (`hazir-gorevler.md`) | `common.retry` |
| E8, E9 (toplu ekleme) | Alt çubukta; büyük yazıda kartın altında | Ana düğmenin yazısı `common.retry` olur |
| E14 (toplu ekleme) | Aynı yerde; boşalan satırlarda `assign.pickAgain` | - |
| E8, E9 (kurulumda oyunlaştırma) | Oyunlaştırma kartının içinde | `common.retry` |
| E8, E9 (ekran açılırken) | Açılış ekranı | `common.retry` |

Hiçbir hatada formdaki bilgiler silinmez; şifre de alanda kalır.

## Logo ve ev rozeti
- **Logo:** Yan yana, düz kenarları birbirine bakan iki yarım daire; aralarında çapın %4'ü kadar boşluk. Sol mercan, sağ mavi. Yanında ya da altında `start.title`.
- **Ev rozeti:** Aynı işaretin üyelikle değişen hâli. Tek üyede sol yarım dolu, sağ yarım kesikli `outline` çizgi. İki üyede iki yarım da dolu.
- **Üye işareti:** Üye satırında 24px'lik tek yarım daire: evi kuran mercan, sonradan katılan mavi. Renkler iki telefonda da aynıdır. "Ayın özeti"ndeki yarışta pistin ucunda da durur (`ayin-ozeti.md`).
- Hepsi süstür ve ekran okuyucudan gizlenir. Görüntü dosyası gerekmez, köşe yuvarlama ile çizilir.

## Hareket
Ekran geçişleri dışında animasyon yoktur; hedefe ulaşınca, ödül açılınca ve teşekkürde de yoktur, çubuk yeni yerine doğrudan geçer. Bu yüzden "Hareketi azalt" ayarı için ayrı bir hâl gerekmez. Dönen gösterge sistem bileşenidir.
