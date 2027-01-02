# Hazır görevler

Paketlerden görev seçme ve sorumlularını belirleme: iki ekran. Ev kurulunca kurulumun 1. ve 2. adımı olarak (`kurulum.md`), sonra "Görevler"den ya da boş listeden açılır. Hikâyeler: H37, H38, H40. Tasarım: #146, kullanan işler: #148, #149.

Alt menüsü yoktur. Paketler ve görevler spec'teki sırayla gelir; adları `pack.*.title` ve `pack.task.*`.

## İki açılış

| | Kurulumda | "Görevler"den ya da boş listeden |
| --- | --- | --- |
| Başlığın üstünde | `setup.step` (`caption`, `textMuted`) | Yok |
| Üst satır, seçme | Solda geri, sağda `setup.skip` | Solda `common.cancel` |
| Üst satır, kim yapacak | Solda geri, sağda `setup.skip` | Solda geri, sağda `common.cancel` |
| Ekleyince | 3. adım | Açıldığı sekme; sonuç üstteki mesaj kutusunda |

Geri, seçme ekranına döner; seçim ve sorumlular durur. Çıkarılıp yeniden seçilen görev "Birlikte" ile gelir. Vazgeçmek ve atlamak onay sormaz.

## Görevleri seç

### Yerleşim
1. Üst satır
2. Başlık `pack.title`, altında `pack.subtitle` (`textMuted`)
3. Dört paket, her biri bir kart (`Card`); dördü de açık durur, katlanmaz
4. Alt çubuk (`gorev-formu.md`): ana düğme `pack.continue.one` ya da `pack.continue.other`

**Paket başlığı:** Solda paketin adı (`heading`, başlık rolü), sağda metin düğmesi. Pakette seçilebilen görevlerin hepsi seçiliyse `pack.clearAll`, değilse `pack.selectAll`. Düğmenin yeri iki yazının uzun olanı kadar ayrılır; yazı değişince ad satır atlamaz. Paketteki bütün görevler listedeyse düğmenin yerinde `pack.allListed` (`caption`, `textMuted`) yazar.

**Satır:** Tamamı dokunulur, en az 44px; satırlar arası 1px `divider`. Ölçüler "Bugün"deki görev satırıyla aynıdır.

| Hâl | Sol | Orta |
| --- | --- | --- |
| Seçili değil | Boş daire (`CheckCircle`) | Ad (`label`), altında `pack.task.detail` (`caption`, `textMuted`) |
| Seçili | Dolu daire ve onay işareti | Aynı |
| Listede | Dairesiz "✓" (`textMuted`) | Ad `textMuted`, yanında `pack.listed` (`captionStrong`), altında aynı ayrıntı. Dokunulmaz |

- Ayrıntı: "Haftada bir, çarşamba · Orta". Oyunlaştırma açıkken zorluğun yerinde `swap.difficulty`: "Orta, 10 puan". Kapalıyken puan hiçbir yerde geçmez.
- **Satır uzamaz:** Yükseklik baştan `pack.listed` varkenki hâline göre ayrılır, içerik ortalanır. Diğer kişi görevi eklerse `pack.listed` belirir, alttaki satırlar kaymaz.

### Seçim
- Evde görev yoksa `pack.basics.title` paketi seçili gelir, varsa hiçbir şey seçili gelmez (H37.3). Bu, liste ilk okunduğunda bir kez belirlenir.
- Ev tipi "aile" ise `pack.kids.title` ikinci sıradadır. Sıra ekran açıkken değişmez.
- **Seçim 0:** Düğme kapalı, yazısı `pack.continue.none`; altında `pack.noneSelected`, seçilebilecek görev kalmadıysa `pack.nothingLeft` (`caption`, `textMuted`, ortalı).
- Neden yazısı çıkınca alt çubuk uzar. Listenin altındaki boşluk aynı anda o kadar azalır, yazı kalkınca geri gelir; böylece listenin sonundaki satır da parmağın altından kaymaz.
- **Diğer kişi aynı görevi eklerse (H37.6):** Satır yerinde "listede" olur, seçimi kalkar, sayı düşer. Mesaj çıkmaz. Görev sonra silinirse satır seçilmemiş hâle döner.

### Durumlar
- **Yükleniyor:** Başlığın altında dönen gösterge (`common.loading`); paketler ve alt çubuk görünmez. Seçim bir an bile yanlış görünmez.
- **E8, E9:** Paketlerin yerinde mesaj kutusu ve `common.retry`; alt çubuk yoktur. Atlama ve vazgeçme çalışır.
- **Liste ekrandayken yenileme başarısız:** Ekran değişmez; denetimi ekleme sırasında sunucu yapar.
- **Boş:** Yoktur, paketler uygulamadadır.

## Kim yapacak?

### Yerleşim
1. Üst satır
2. Başlık `field.assignee.label`, altında `assign.subtitle`; tek üyeliyken ardından `assign.later` (`textMuted`)
3. Tek kart; seçilen her görev için bir satır, seçme ekranındaki sırayla
4. Alt çubuk: mesaj kutusu yeri, ana düğme `assign.add.one` ya da `assign.add.other`

**Satır:** Görevin adı (`label`), altında seçenek kutuları (`OptionGrid`, küçük yazılı hâli: `ortak-bilesenler.md`). Üst ve alt iç boşluk `spacing.sm` + `spacing.xs`, arada 1px `divider`.

| Sütun | Kutu |
| --- | --- |
| 1 | `task.assignee.together`, ön seçim |
| 2 | `task.assignee.me` |
| 3 | Diğer kişinin adı; tek üyeli evde boş yer |

- **Üç sütunun yeri hep ayrılır**, tek üyeli evde de. İkinci kişi ekran açıkken katılınca adı üçüncü sütuna gelir; öbür kutular yerinden oynamaz, seçimler değişmez (H38.3). İki sütuna yayılsaydı "Ben"e dokunan kişi yanlış kutuya basabilirdi.
- Ad iki satıra inebilir; kutu yine 44px kalır. Boşluksuz çok uzun ad dar telefonda üçüncü satıra geçer ve kutu uzar (bilinen sınır, yalnızca ad o an gelirse satır kaydırır).
- Kişi katılınca `assign.later` kalkar ama yeri korunur; kişi ayrılınca ekran yeniden açılana kadar geri gelmez.
- **Diğer kişi aynı görevi eklerse:** Satır yerinde kalır, adı `textMuted` olur, kutuların yerinde aynı yükseklikte `assign.listed` (`caption`) yazar. Sayı düşer. Kalmazsa düğme kapalı, yazısı `assign.add.none`, altında `assign.nothingLeft`. Alt çubuktaki boşluk kuralı burada da geçerlidir.

### Ekleme
Düğmeye basılınca görevler ve sorumlular donar: gelen haber satırları, seçimi ve sayıyı değiştirmez (H38.9).

| Hâl | Ekranda |
| --- | --- |
| Gönderiliyor | Düğmede dönen gösterge (`assign.adding`). Kutular seçimleriyle durur ama dokunulmaz. Geri, `setup.skip` ve `common.cancel` kapalı (`textMuted`); istek en geç 15 saniyede biter. Bu sırada Android geri tuşu da çalışmaz |
| Başarılı | Kurulumda 3. adım, öbür açılışta sekme; sonuç aşağıda |
| E14 | Hiçbir görev eklenmedi, donma kalkar. Aşağıdaki "Kişi ayrıldıysa" |
| E8, E9 | Alt çubukta mesaj kutusu: hata, ardından `assign.safeRetry`. Düğmenin yazısı `common.retry`. Satırlar donmuş hâliyle durur, görev sunucuya yazılmış olsa da "listede" görünmez; geri, atlama ve kutular yeniden açılır |

- **E8 ya da E9'dan sonra:** `common.retry` aynı içeriği aynı kimlikle gönderir. Kişi seçimi ya da sorumluyu değiştirirse düğme `assign.add.*` yazısına döner ve yeni istek gider (H38.13); kutu yeni istek başlayınca kalkar. Geri dönülen seçme ekranında da donma sürer, sonuç öğrenilene kadar satırlar yalnızca kişinin dokunuşuyla değişir.
- **Kişi ayrıldıysa (E14, H38.3):** Ad kutusu kalkar, yeri boş kalır. Ona verilmiş görevlerde seçim boşalır ve o boş yerde `assign.pickAgain` (`caption`, `danger`) yazar; öbür seçimler durur. Alt çubukta `error.memberLeft`. Ayrıldığı basmadan öğrenilirse de hemen böyle olur. Seçim eksikken basılırsa istek gitmez: ekran ilk eksik satıra kayar ve E14 yeniden okunur. Son eksik seçilince kutu kalkar. Ayrılan kişiye verilmiş görev yoksa hata çıkmaz, yalnızca ad kalkar.
- **Kişi evden çıktıysa ya da ev silindiyse:** Ekran kapanır, ev seçimi açılır.

### Sonuç (H38.10)
Bilgi kutusu; iki cümle arasında bir boşluk.

| Eklenen | Atlanan | Metin |
| --- | --- | --- |
| 1 ve üstü | 0 | `pack.added.*` |
| 1 ve üstü | 1 ve üstü | `pack.added.*` ve `pack.skipped.*` |
| 0 | 1 ve üstü | `pack.noneAdded.*` |

Kutu, "Bugün" ve "Görevler"de `task.added` gibi davranır: ekrandan çıkınca kalkar.

## Dar ekran ve büyük yazı
- 320 genişlikte üç sütun korunur. Uzun paket adı iki satıra iner, düğme yanında kalır.
- Yazı `LARGE_TEXT`ten büyükse paket düğmesi adın altına, sorumlu kutuları tek sütuna iner; boş üçüncü yer ayrılmaz. Bu boyda ekran açıkken biri katılırsa satırlar uzar: ekranın üstündeki satır yerinde tutulur ve yerleşim değiştikten sonra yarım saniye dokunuş sayılmaz.
- Büyük yazıda alt çubuk ekranı kaplamasın diye mesaj kutusu çubukta değil, kartın altında durur ve ekran ona kayar; çubukta yalnızca düğme ve varsa nedeni kalır.

## Ekran okuyucu
- Ekran açılınca odak başlıktadır. Kurulumda başlığın etiketi `setup.stepLabel`; adım yazısı ayrıca okunmaz.
- Seçme satırı `checkbox`, `accessibilityState={{ checked, disabled }}`. Etiket ad, tekrar ve zorluk, virgülle: "Çamaşır, Haftada bir, çarşamba, Orta"; "·" okunmaz. Listedeki satırda sona `pack.listed` eklenir, satır kapalıdır. Daire ve "✓" gizlenir.
- Paket düğmesinin etiketi `pack.groupLabel`; basınca `pack.selected.*` duyurulur.
- Kapalı düğmenin nedeni düğmeden hemen sonra düz metin olarak okunur.
- Sorumlu kutuları `radiogroup`, etiketi `assign.groupLabel`; kutular `radio`. Boş üçüncü yer okunmaz, `assign.pickAgain` okunur.
- Gönderirken düğme `assign.adding`, `busy`. Hata ve sonuç kutusu görününce okunur. Diğer telefondan gelen değişiklik duyurulmaz.

## Gizlilik
Seçilen paket ve görevler hata takibine, analitiğe ya da günlüğe yazılmaz (G.15).
