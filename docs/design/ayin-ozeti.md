# Ayın özeti

"Giderler"den açılır: evin bir aydaki harcaması kategorilere göre ve evde tamamlanan işler. Hikâyeler: H21-H25 (`docs/specs/katki-ve-butce.md`). Tasarım işi: #97; yarışın puana geçmesi H27, #110. Kullanan işler: #99, #100.

Ekran iki soruya cevap verir: para nereye gitti, evde ne kadar iş bitti? Kimin ödediğine hiçbir durumda cevap vermez. Kimin kaç puan topladığı ve kaç iş yaptığı yalnızca evin oyunlaştırma ayarı açıkken, iş kartında yarış olarak görünür. Aradaki fark, yüzde, uyarı rengi ve öğüt hiçbir durumda yoktur.

**Ad:** TR "Ayın özeti", EN "Month summary".

## Giriş: "Giderler"
Özet kartının hemen altında, liste ya da boş durum kartının üstünde ayrı bir **giriş satırı** durur.

- Tek satırlık kart: zemin `surface`, kenarlık `outline`, `radius.lg`, iç boşluk `md`, `minHeight` 52. Solda `summary.title` (`label`), sağda "›" (`heading`, `textMuted`). Tamamı dokunulur.
- Bütçe düğmesiyle karışmasın diye özet kartının içine konmaz.
- Geçmiş ayda ve hiç gider yokken de görünür (H21.3).
- Bugünün tarihi sunucudan ilk kez gelene kadar görünmez (`expense.add` ile aynı kural). Tarih geldiyse, bakılan ay okunamasa da mesaj kutusunun altında görünür; iş sayısı yine açılabilir. Ay yüklenirken gizlenir, içerikle birlikte gelir.
- Bakılan ayla açılır. Dönünce "Giderler" özette en son bakılan aydadır (H21.2).

Oyunlaştırma açıkken "Evin haftası"nın altındaki aynı giriş satırından da, içinde bulunulan ayla açılır (`evin-haftasi.md`); "Geri" açıldığı ekrana döner.

## Yerleşim
Yığın ekranıdır: alt menüsü yoktur, geri düğmesi ve geri hareketi çalışır.

1. Üst satır: geri düğmesi
2. Başlık `summary.title` (`title`)
3. **Ay satırı** ve geçmiş ayda `expenses.backToThisMonth`; "Giderler"dekiyle aynı bileşen ve aynı sınırlar
4. Mesaj kutusu yeri
5. **Para kartı**
6. **İş kartı**

2-5 arası `lg`, iki kart arası `md`. Kartlar: `surface`, `divider` kenarlık, `radius.lg`, iç boşluk `md`.

### Para kartı
1. `expenses.total` (`caption`, `textMuted`), altında toplam (`title`)
2. `md` boşlukla kategori satırları, aralarında `md`:
   - Solda `expense.category.*` (`body`), sağda tutar (`label`, bölünmez)
   - `xs` boşlukla altında **çubuk**
3. Ev arkadaşı evinde kartın en altında, her ayda ve bir kez: `expenses.notSplit` (`caption`, `textMuted`). Gider yokken de yazar; yüklenirken ve hata varken yazmaz.

- **Çubuk:** "Giderler"deki bütçe çubuğuyla aynı: 8px, `radius.pill`, zemin `divider`, dolu kısım `primary`. Dolu kısım kategori tutarı / ayın toplamı; en az 8px genişlikte çizilir ki küçük tutar da görünsün. Bütün kategorilerde aynı renktir.
- **Sıra:** Büyük tutardan küçüğe; eşitse formdaki kategori sırası (H22.3). Gideri olmayan kategori yazılmaz.
- Satırlar dokunulmaz; "›" yoktur.

### İş kartı
İki görünümü vardır. Hangisinin çıkacağı H23.1'dedir:

| Durum | Görünüm |
| --- | --- |
| Oyunlaştırma kapalı | Ortak |
| Açık, iki üye | Yarış |
| Açık, tek üye | Ortak; davet ya da ikinci kişi sözü yok |
| Açık, bakılan ay iki üyeden birinin katıldığı aydan önce | Ortak, açıklamasız |

Ayar "Fifti ayarları"ndadır (`ayarlar.md`); bu ekranda ayara giden düğme yoktur.

**Ortak görünüm**
1. `summary.chores` (`caption`, `textMuted`)
2. `summary.choresCount` (`title`): "22 iş" / "22 chores". Toplam 0 ise yerinde `summary.noChores` (`body`)

Metinde "bu ay" geçmez; geçmiş ayda da doğru okunur.

**Yarış görünümü**, sırayla, aralarında `md`:
1. `summary.race.title` (`caption`, `textMuted`), `xs` altında **durum şeridi**: zemin `highlightSurface`, `radius.md`, iç boşluk yatay `md` dikey `sm`, yazı `label` ve `text`
2. İki **kulvar**. Üst satır: solda ad (`label`), kendi adında yanında `home.you` (`textMuted`); sağda puanı `points.count.*` (`heading`). Altında `summary.choresCount` (`caption`, `textMuted`). `xs` altında **pist**
3. 1px `divider`, altında tek satır: solda `summary.chores` (`caption`, `textMuted`), sağda evin toplamı (`label`)
4. Gerekiyorsa `summary.race.together`, `summary.race.thanks`, `summary.race.former` (`caption`, `textMuted`), aralarında `xs`

- **Pist:** 24px yüksek yer; ortasında 8px, `radius.pill`, `divider` renginde yol. Kişinin puanı kadarı kendi renginde dolar, ucunda 24px üye işareti (yarım daire) durur. Büyük puan pistin sonuna varır, öbürü ona oranla (puan / büyük puan) ilerler; puan 0 ise işaret başta durur, ikisi de 0 ise ikisi de baştadır. İşaret pistin dışına taşmaz.
- **Renk:** Evi kuran `brand.coral`, sonradan katılan `brand.blue`; "Ev" ekranındakiyle ve iki telefonda aynı. Süstür: kim olduğu adla, sayısı yazıyla anlatılır. Önde olmak rengi değiştirmez.
- **Eşit davranış:** İki kulvar aynı boyda ve aynı stildedir; ikinci sıradaki soluklaşmaz. Aradaki fark, "geride", "az", "kaybetti", kırmızı, rozet, kupa ve öğüt yoktur.
- **Sıra:** Büyük puan üstte; iş sayısı sırayı etkilemez. İş sayıları farklı, puanlar eşitse berabere yazar (H27.2). Eşitlikte evi kuran üstte; evi kuran ayrıldıysa önce katılan. Kendi telefonunda da kişi kendini üste almaz.

Durum şeridi:

| | İçinde bulunulan ay | Bitmiş ay |
| --- | --- | --- |
| Biri önde | `summary.race.leading` | `summary.race.finishedAhead` |
| Eşit | `summary.race.tied` | `summary.race.finishedTied` |

Ad iki telefonda da aynı yazar ("Deniz önde"); "sen" yalnızca kulvarda görünür. Ayın bitip bitmediğini sunucunun ayı belirler.

**Yarışın özel hâlleri**

| Durum | Görünen |
| --- | --- |
| Birinin puanı 0, öbürünün değil | Olağan yarış; "0 puan" ve iş sayısı yazar, işareti baştadır |
| İkisinin de puanı 0, ama işi var (günlük sınırı aşan işler) | Olağan yarış, berabere |
| Birinin o ay teşekkürü var | `summary.race.thanks`; kimin aldığı, kaç tane olduğu yazmaz. Yoksa cümle de yok |
| İkisinin de iş sayısı 0, evin toplamı 0 | Ortak görünümdeki `summary.noChores` |
| İkisinin de iş sayısı 0, toplam 0 değil (işleri ayrılan kişi yapmış) | Ortak görünüm, altında `summary.race.former`. Şerit ve kulvar yok |
| Şu anki iki üyenin birlikte yaptığı iş var | `summary.race.together` |
| Toplamda, şu anki üyelerden hiçbirinin yapmadığı iş var (iki eski üyenin birlikte yaptığı da) | `summary.race.former`; ad, sayı ve kulvar yok |
| Üye ayrıldı | Ev tek üyelidir: ortak görünüm |

## Durumlar
İki kart birbirini beklemez; her birinin durumu ayrıdır (H24.3).

| Durum | Görünen |
| --- | --- |
| Dolu | İki kart; iş kartı ortak ya da yarış |
| O ay gider yok | Para kartında `expenses.total`, altında `expenses.emptyMonth.title` (`body`). 0,00 TL ve kategori satırı yok |
| O ay iş yok | İş kartında `summary.noChores` |
| İkisi de yok | İki kart, ikisinde de kendi cümlesi. Logo, düğme ve çağrı yok |
| Yükleniyor | Kartların adı görünür (`expenses.total`, `summary.chores`), altında ortalı dönen gösterge. Yarış açıkken de ad budur; görünüm bilgiyle birlikte gelir |
| Bir bölüm okunamadı | O kartta ad, altında E8 ya da E9 kutusu ve `common.retry`. Öbür kart olağan görünür; düğme yalnızca bu bölümü okur |
| İkisi de okunamadı | Kart yok; mesaj kutusu yerinde tek kutu (biri E8 ise E8) ve `common.retry`, ikisini de okur. Ay satırı çalışır |
| Yenilenemedi, bilgi ekranda | Kartlar kalır; mesaj kutusu yerinde `summary.notUpdated` ve `common.retry`. E8 ve E9'da aynı metin |
| Tek üyeli ev | Aynı ekran, iş kartı ortak; davet ya da ikinci kişiden söz edilmez |
| Oyunlaştırma ekran açıkken değişti | Kart kendiliğinden öbür görünüme geçer, mesaj çıkmaz. Kapatılınca kişi puanları ve sayıları hemen kalkar, eldeki eski bilgiden de gösterilmez (H25.5) |
| Ev arkadaşı evi | Aynı ekran, para kartında `expenses.notSplit` |

- Yüklenirken ya da hata varken 0, 0,00 TL ve boş ay cümleleri bir an bile görünmez (H24.4).
- **Yenileme:** Aşağı çekme. Diğer telefondaki değişiklik kendiliğinden gelir; gösterge ve mesaj çıkmaz, animasyon yoktur.

## Ay değiştirme
- Yeni ayın adı hemen yazar. Eldeki ay hemen görünür ve arkada yenilenir; ilk kez açılan ayda kartlar "yükleniyor" olur. Önceki ayın sayıları yeni ayın adı altında kalmaz.
- Geç gelen yanıt yalnızca kendi ayına yazılır (H24.5). Ay değişince mesaj kutusu kalkar.
- Ay dönerse içinde bulunulan aya bakan ekran yeni aya geçer, geçmiş aya bakan yerinde kalır (H21.4).

## Büyük yazı ve küçük telefon
Kurallar "Giderler"deki gibidir (`giderler.md`, `fit-words.ts`):

- Kategori adı ve tutar yan yana sığmıyorsa o satırda tutar adın altına, sola yaslı iner; çubuk en altta kalır. Her satır kendi içeriğine göre karar verir.
- Tutar bölünmez. Toplam normal boyda sığmazsa `heading` stiline iner.
- "22 iş" boşluktan alt satıra geçebilir, sayı bölünmez. Binlik ayırıcı tutarlardaki gibidir: "1.250 iş" / "1,250 chores".
- **Kulvar:** Ad ve puan yan yana sığmıyorsa puan adın altına iner, iş sayısı onun altında kalır, pist en altta kalır. İki kulvardan biri inerse öbürü de iner ki eşit görünsünler. 20 karakterlik boşluksuz ad kendi hücresinde alt satıra geçer; `home.you` tam görünür. Durum şeridi satır atlayarak büyür. Pist ve işaret yazıyla büyümez.
- Sınanacaklar: 320 genişlik; yazı 1, 1,235, 2 ve 3,1 kat; toplamda 22.000.000,00 TL; "Ev ihtiyaçları", "Household items"; dokuz kategorinin hepsi; yarışta 20 karakterlik ad ve dört haneli puan.

## Ekran okuyucu
- Giriş satırı tek düğmedir, etiketi `summary.title`. "›" gizlenir.
- Açılınca odak başlığa gelir. Sıra yerleşimle aynıdır.
- Para kartında ad ve toplam tek öğedir: "Evin toplamı, 4.800,00 TL". Her kategori satırı tek öğedir: "Market, 1.245,50 TL". Çubuk gizlenir.
- Ortak iş kartı tek öğedir: "Evde tamamlanan işler, 22 iş".
- Yarışta sıra: ad ve durum tek öğe ("Puan yarışı, Deniz önde"), her kulvar tek öğe ("Deniz, 70 puan, 4 iş"; kendi satırında `home.youLabel` ile "Ada, sen, 64 puan, 11 iş"), evin toplamı tek öğe, sonra cümleler. Pist ve işaret gizlenir.
- Ay düğmeleri `expenses.previousMonth`, `expenses.nextMonth`. Ay değişince yeni ay, bilgiler gelince toplam ve evin iş sayısı (yarışta durum şeridi) bir kez duyurulur; odak düğmede kalır.
- Dönen göstergenin etiketi `common.loading`; iki kart birlikte yüklenirken bir kez duyurulur. Mesaj kutusu görününce okunur.
- Diğer telefondan gelen değişiklik duyurulmaz.

## Açık ve koyu tema
Yalnızca var olan tokenlar kullanılır, yeni token yoktur. Metinler `text` ve `textMuted`, ikisi de `surface` üstünde 4,5'in üzerindedir (`tema.md`). Durum şeridindeki `text`, `highlightSurface` üstünde iki temada da 4,5'in üzerindedir. Çubuk ve pist süstür; aynı bilgi yazıyla da vardır. Mercan ve mavi koyu temada değişmez.
