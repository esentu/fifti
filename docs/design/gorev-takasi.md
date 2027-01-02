# Görev takası

Bir işi bu sefer yapamayacak kişi, onu diğer kişinin bir işiyle değiştirmeyi önerir. Hikâyeler: H33-H35 (`docs/specs/gorev-takasi.md`). Tasarım işi: #126.

Yeni sekme ve yeni token yoktur. Takas sayısı, ret, neden ve "kim kaç kez istedi" hiçbir yerde yazmaz.

| Parça | Yeri |
| --- | --- |
| Takası açma | "Bugün"deki görev paneli, görev formundaki "Takas" kartı |
| Karşı işi seçme, özet, gönderme | "Takas öner" ekranı ve üstünde açılan özet paneli |
| Gelen istek ve yanıt | "Bugün"ün üstünde karşılama kartı |
| Başka sekmedeyken | "Bugün" sekmesinde nokta (`alt-menu.md`) |
| Gönderenin isteği, geri çekme | "Bugün"ün altında bekleyen istek kartı |
| Takas edilmiş iş | "Bugün" ve "Görevler" satırında "Sen (takas)", formda açıklama |
| Sonuç | "Bugün"de bir kez |

## Takas ikilisi
Özette ve iki kartta aynı parça: yan yana iki kutu, arada `sm`. Kutu: `background` zemin, `divider` kenarlık, `radius.md`, iç boşluk 12px (`sm` + `xs`).

1. `swap.you` ya da `swap.other` (`caption`, `textMuted`)
2. Görevin adı (`label`)
3. Gün: "Bugün", "Yarın" ya da "31 Aralık Perşembe" (`caption`)
4. Zorluk (`caption`); oyunlaştırma açıkken `swap.difficulty`: "Zor, 20 puan"

- Kutular takastan **sonrasını** söyler. Solda hep ekrana bakan kişi durur: "Sen yapacaksın". Kimse hangi işin kimde kalacağını hesaplamaz.
- Zorluk farkı yorumlanmaz. Oyunlaştırma kapalıyken puan yazmaz; ayarı öğrenilmediyse de yazmaz.
- Yazı `LARGE_TEXT`ten büyükse ya da bir kelime kutuya sığmıyorsa iki kutu alt alta durur; "Sen yapacaksın" üsttedir.

## Takası açma
**"Bugün"deki panel:** `task.edit` üstünde metin düğmesi `swap.action`. Diğer kişinin işinde yoktur.

**Görev formu, düzenleme:** "Son tamamlama"dan sonra "Takas" kartı. Bugün düşmeyen işler buradan açılır ("Görevler" → görev).

| Görev | Kart |
| --- | --- |
| Kendi işi, uygun | `swap.form.body` (`body`, `textMuted`), ikincil düğme `swap.action` |
| Kendi işi ya da "Birlikte", uygun değil | Düğme kapalı, altında neden (`caption`, `textMuted`) |
| Bekleyen takasta (iki kişide de) | Aynı; neden `swap.reason.pending`, altında `swap.form.pendingHint` |
| Bu seferi takas edilmiş (iki kişide de) | Düğme yok: `swap.form.mine` ya da `swap.form.theirs`, altında `swap.form.returns` |
| Diğer kişinin işi, takasta değil | Kart yok; takası işin sahibi açar |

**Kapalıyken neden.** Birden çoksa ilki yazar; panelde ve formda aynıdır:

| Sıra | Durum | Metin |
| --- | --- | --- |
| 1 | Tek üyeli ev | `swap.reason.single` |
| 2 | Sorumlusu "Birlikte" | `swap.reason.together` |
| 3 | "Gerektiğinde" | `swap.reason.asNeeded` |
| 4 | Seferi takas edilmiş (panelde) | `swap.reason.swapped` |
| 5 | Bekleyen takasta | `swap.reason.pending` |
| 6 | Gecikmiş | `swap.reason.overdue` |
| 7 | Haftalık hak bitti | E17 metni, `textMuted` |
| 8 | Takas bilgisi alınamadı | `swap.reason.unknown`; bilgi gelince açılır |
| 9 | Formda kaydedilmemiş tekrar, gün, sorumlu ya da zorluk var | `swap.reason.unsaved` |

Formdaki "Kim yapacak?" hep kalıcı sorumluyu gösterir; takas onu değiştirmez.

## "Takas öner" ekranı
Yığın ekranıdır, alt menüsü yoktur.

1. Üst satır: `common.cancel`
2. Başlık `swap.title`, altında `swap.subtitle` (`textMuted`)
3. Mesaj kutusu yeri
4. Kart `swap.yours` (`caption`, `textMuted`): açılan işin adı (`heading`), günü ve zorluğu. Değiştirilmez; başka iş için geri dönülür
5. `swap.pick` (`heading`), altında tek kart içinde diğer kişinin seçilebilen işleri: adı (`label`), günü ve zorluğu (`caption`, `textMuted`), sağda "›". Satırın tamamı dokunulur, en az 52px. Sıra: güne, sonra başlığa göre

Satıra dokununca **özet paneli** açılır (`ortak-bilesenler.md`, "Alttan açılan panel"):

1. `swap.summary` (`heading`)
2. Takas ikilisi
3. `swap.once` (`body`)
4. `swap.seen`, `swap.lastDay` ve `swap.lastDayHint` (`body`): iki günden önce geleni; "bugün", "yarın" ya da tarih
5. `swap.left.*` (`label`), altında `swap.leftHint` (`caption`, `textMuted`)
6. Mesaj kutusu yeri, ana düğme `swap.send`, metin düğmesi `common.cancel` (panel kapanır, liste kalır)

Ön seçim yoktur, çünkü gönderilen istek haktan düşer; özet görünmeden istek gitmez.

**Gönderildi:** Panel ve ekran kapanır. "Bugün"den açıldıysa üstte, formdan açıldıysa "Takas" kartında `swap.sent` (bilgi). Formdaki yazılanlar kalır. İstek kapanınca (kabul, ret, düşme, geri çekme) bu kutu kalkar, sonuçla çelişmez; "Bugün"de yeri liste yeniden kurulana kadar boş durur, satırlar kaymaz (#136). Yazı `LARGE_TEXT`ten büyükse boş yer ekranı kaplayabilir; kutu görünüyorsa yeri bırakılır, kişi kutuyu geçip aşağı kaydırmışsa durur (#142).

| Durum | Görünen |
| --- | --- |
| Yükleniyor | 4. sıradaki kart görünür, listenin yerinde dönen gösterge. Boş cümle görünmez |
| Liste alınamadı (E8, E9) | Liste yerine mesaj kutusu ve `common.retry` |
| Diğer kişinin uygun işi yok | Boş durum kartı: `swap.empty.title`, `swap.empty.body`; düğmesiz |
| Gönderiliyor | Ana düğme yükleniyor (`swap.sending`); panel bu sırada kapanmaz |
| E8, E9 | Panelde, düğmenin üstünde; aynı düğme aynı istek kimliğiyle yineler, ikinci hak gitmez |
| E17 (diğer telefondan açılmış) | Panelde; `swap.send` kapanır, hak satırı kalkar |
| E18, seçilen karşı iş değişmiş | Panel kapanır, liste yenilenir, hata ekranın üstünde |
| E18, açılan iş artık uygun değil | Ekran kapanır, hata açıldığı yerde. Diğer kişi aynı anda istediyse (H34.7) isteği "Bugün"de bekler |
| E14 (diğer kişi ayrılmış) | Ekran kapanır, hata "Bugün"ün üstünde |
| İşlerden biri ekran açıkken değişti | Liste yerinde yenilenir; özet açıksa gönderirken E18 gelir |

## Karşılama kartı ("Bugün")
Kart: `surface`, kenarlık `outline`, `radius.lg`, iç boşluk `md`, aralar 12px.

1. `swap.request` (`heading`)
2. Takas ikilisi
3. Yazı alanı (`caption`, `textMuted`): `swap.onceShort`, alt satırda `swap.lastDay`. Yüksekliği, hata metni de sığacak kadar baştan ayrılır
4. Ana düğme `swap.accept`, `sm` altında ikincil düğme `swap.decline`. Hep alt alta durur, yerleri hiç değişmez

Başka ekran açılmaz, onay ve gerekçe sorulmaz.

| Hâl | Kartta |
| --- | --- |
| Yanıt gönderiliyor | Basılan düğme yükleniyor, öbürü kapalı |
| Kabul edildi | İkili kalır; yazı alanının ve düğmelerin yerinde `swap.accepted`. Görev satırlarının sorumlusu yerinde değişir |
| "Bu sefer olmasın" | İkilinin, yazı alanının ve düğmelerin yerinde `swap.declined` |
| Geri çekildi, düştü, işlerden biri değişti ya da gönderen evden ayrıldı | Aynı yerde `swap.closed` |
| Yanıtlarken E18 | Aynı yerde E18 |
| E8, E9 | 3. sıradaki yazı alanında, onun yerine `danger` renginde; aynı düğme yineler |
| İşin yalnızca adı değişti | Yeni ad yerinde görünür; kartı uzatacaksa liste yeniden kurulunca |

- **Kapanan istekte metin, nasıl kapandığına göre seçilir:** Kişi kabul ettiyse `swap.accepted`, reddettiyse `swap.declined`, yalnızca öbür durumlarda `swap.closed`. Yanıtı kaybolup E8 ya da E9 görmüş olsa da, öbür telefonundan yanıtlamış olsa da böyledir.
- **Kişinin isteği sürerken** gelen canlı haber kartı değiştirmez; isteğin yanıtı beklenir. Gönderenin geri çekmesinde de böyledir.
- **Açık kart da büyümez ya da küçülmez:** İş adı uzarsa ya da oyunlaştırma açılıp puan eklenirse, kartı uzatan yazı liste yeniden kurulunca gelir. Yazı kısalırsa kartın yüksekliği korunur.
- **Kapanan kart küçülmez ve kalkmaz:** yüksekliği, düğmeler varkenki hâlinde kilitlenir. Kart, liste yeniden kurulunca kalkar. Böylece düğmeye iki kez dokunan kişi alttaki işi tamamlamaz.
- **Birden çok istek:** Her biri kendi kartında, son günü yakın olan üstte. Ana düğme her kartta aynıdır; "ekran başına bir ana düğme" kuralının istisnasıdır.

## "Bugün"de sıra
1. Başlık, gün, kalan iş
2. Mesaj kutusu yeri
3. Tek üyede davet kartı **ya da** karşılama kartı **ya da** hafta şeridi
4. Durum kartı ya da bölümler
5. Bekleyen istek kartı
6. Üstte yer bulamayan hafta şeridi

- Davet kartı tek üyeyi, takas iki üyeyi gerektirir; ikisi birlikte görünmez. Diğer kişi ekran açıkken ayrılırsa kapanan istek kartı yerinde kalır, davet kartı liste yeniden kurulunca onun yerine gelir. İkinci kişi ekran açıkken katılırsa davet kartı bugünkü gibi davranır, istek çubukla haber verilir.
- Karşılama kartı varken şerit listenin altına iner: davet kartındaki kural. Yer değiştirme yalnızca liste yeniden kurulunca olur.

**İşler parmağın altından kaymaz.** Kart ekran açıkken işlerin üstüne girmez. Liste yeniden kurulunca gelir (`bugun.md`, "Tamamlama"); kişi ekrana henüz dokunmadıysa ilk güncel veriyle de gelir. Öbür durumda **haber çubuğu** çıkar.

### Haber çubuğu
Alt menünün `sm` üstünde sabit çubuk: `surface`, kenarlık `outline`, `radius.md`, iç boşluk yatay `md`, dikey `sm` (tek satırda yükseklik yine 52px'tir), en az 52px, ekran kenarından `md` içeride. İçeriğin üstünde durur, hiçbir şeyi itmez; son satır altında kalmasın diye listenin dibine çubuk kadar boşluk eklenir. Çubuk kalksa da bu boşluk liste yeniden kurulana kadar kalır: içerik kısalırsa dipteki kişinin satırları parmağının altından kayar.

| Ne oldu | Metin | Düğme |
| --- | --- | --- |
| Gelen istek | `swap.arrived` | `swap.show`: liste yeniden kurulur, ekran başa kayar, kart görünür. |
| Gönderdiği istek kabul edildi | `swap.accepted` | `swap.ok` |
| Kabul edilmedi ya da düştü | `swap.failed` | `swap.ok` |

Aynı anda bir çubuk vardır; gelen istek öndedir. Kendiliğinden kaybolmaz, liste yeniden kurulunca ya da istek kapanınca kalkar. Yalnızca düğmesi dokunulur (en az 44x44). Çubuğun geri kalanına dokunmak bir şey yapmaz ve alttaki satıra da geçmez; art arda iş tamamlayan kişinin listesi kendiliğinden yeniden dizilmez. Çubuk yalnızca "Bugün"dedir.

## Gönderen
**Bekleyen istek kartı:** Karşılama kartıyla aynı görünüm, işlerin **altında**: `swap.pending` (`heading`), takas ikilisi, `swap.lastDay` ve `swap.lastDayHint` (`caption`, `textMuted`), ikincil düğme `swap.withdraw`. İki istek varsa iki kart.

- **Geri çekme:** Onay sorulmaz. Düğme yükleniyor (`swap.withdrawing`), sonra sonuç kartın içinde yazar. E8, E9 düğmenin üstünde.
- **Kapanan kart kalkmaz:** Karşılama kartı gibi yüksekliğini korur, sonucu kendi içinde yazar ve liste yeniden kurulunca kalkar. Başlığı `swap.form.title` olur, çünkü artık yanıt beklemez. Kart işlerin altındadır ama liste dipteyken içerik kısalırsa satırlar yine kayar. Hata kutusu kartı uzattıysa, kutu kalkınca da kart kısalmaz.

| Nasıl kapandı | Kartta |
| --- | --- |
| Geri çekti (yanıtı kaybolsa ya da öbür telefonundan çekse de) | İkilinin, son günün ve düğmenin yerinde `swap.withdrawn` |
| Kabul edildi | İkili kalır; son günün ve düğmenin yerinde `swap.accepted` |
| Reddedildi, düştü ya da işlerden biri değişti | İkilinin, son günün ve düğmenin yerinde `swap.failed` |
| Diğer kişi evden ayrıldı | Aynı yerde `swap.closed`; çubuk çıkmaz |
| Geri çekerken E18 | Aynı yerde E18; görev satırları güncellenir, kabul edildiyse çubukta `swap.accepted` |

**Sonuç, bir kez:** "Bugün" açıksa çubukta (kart ekranın dışında kalmış olabilir; kartta da yazması ikinci kez sayılmaz), değilse "Bugün" ilk açıldığında üstteki mesaj kutusunda (bilgi). Eldeki liste hemen görünür, sonuç sunucudan sonra gelir; kişi bu arada ekrana dokunduysa kutu değil çubuk çıkar. Metin: kabulde `swap.accepted`, ret ve düşmede `swap.failed`. Ret ile düşme ayırt edilmez; ad ve neden yazmaz. Gösterilince görüldü sayılır, öbür telefonda ya da sonraki açılışta yinelenmez. Kutuda başka mesaj varsa sonuç sıradaki açılışı bekler. Birden çok aynı sonuç tek cümledir.

## Takas edilmiş iş
- **Satır ("Bugün", "Görevler"):** Sorumlu adının yerinde `task.assignee.swapped`: "Sen (takas)". İşaret yeni sorumlununkidir. Ayrı satır, renk ya da simge eklenmez, bu yüzden satır uzamaz. Ekran açıkken uzun ad yüzünden alt satıra taşacaksa o an yalnızca ad değişir, "(takas)" liste yeniden kurulunca gelir. 320 genişlikte 20 karakterlik boşluksuz ad tek başına da taşabilir ("Sen" yerine gelince); bu, #121 ile aynı sorundur ve oradaki çözüm bu satırda da kullanılır: ekran açıkken satır uzamaz.
- **Tamamlama:** Dairenin ön seçimi her zamanki gibi `task.choose.me`. Tamamlanınca satırda kimin yaptığı yazar, "(takas)" kalkar; satırın yüksekliği, puanın ve "Geri al"ın yeri `bugun.md`deki gibidir. Geri alınınca "(takas)" döner.
- Gecikirse de yeni sorumlusunda ve işaretiyle kalır. Görevin yeni dönemi gelince işaret kalkar, mesaj çıkmaz.
- Görev silinir ya da yeniden düzenlenirse o işin işareti kalkar, öbürününki kalır; ayrıca haber verilmez.

## Öbür durumlar
- **Takas bilgisi alınamadı:** İş listesi onu beklemez ve hatasından etkilenmez. Kart, nokta ve çubuk çıkmaz, hata yazmaz; sonraki yenilemede yeniden istenir.
- **Çevrimdışı:** Ekrandaki kartlar ve düğmeler kalır; istek başarısızsa E8 kendi yerinde. Yanıt sonraya saklanmaz.
- **Gün değişti:** Liste yeniden kurulur; düşen istek kalkar, gönderen `swap.failed` görür.
- **Oyunlaştırma değişti:** Takas sürer; yalnızca puan yazısı gelir ya da gider. Kartın yüksekliği değişmez ("Karşılama kartı").
- **Diğer kişi evden ayrıldı:** İki kişinin istek kartlarında da `swap.closed` yazar, işaretler kalkar; çubuk ya da mesaj kutusu çıkmaz. Kartların yerini liste yeniden kurulunca davet kartı alır.

## Büyük yazı ve dar telefon
- İkili alt alta iner, düğme yazıları alt satıra geçer, panelin içi kayar. Hiçbir metin kesilmez.
- Yazı `LARGE_TEXT`ten büyükse çubukta düğme alta iner. Çubuk, saatin altından alt menüye kadarki yerin en çok yarısını kaplar; sığmayan metin çubuğun içinde kayar, düğme hep görünür. Metin kısaltılmaz, ekran okuyucu tümünü okur.
- Takas kartlarında kabul cümlesinin yeri kart açıkken ayrılır: en büyük yazıda düğmelerden uzun olsa da kabulden sonra kart uzamaz.
- Kart düğmesinde en uzun kelime sığmıyorsa yazı o kadar az büyür; kelime bölünmez.
- Sınanacaklar: 320 genişlik; yazı 1, 1,235, 2 ve 3,1 kat; 50 karakterlik iş adı; 20 karakterlik kişi adı; "Not this time".

## Ekran okuyucu
- İkilinin her kutusu tek öğe: "Sen yapacaksın: Yerleri sil, bugün, zor, 20 puan".
- Karşılama kartının başlığı başlık rolündedir. Düğmeler `swap.buttonLabel` ile okunur: "Kabul et: Yerleri sil, Çamaşırları yıka" (önce kendi yapacağı). Yanıttan ve geri çekmeden sonra sonuç bir kez duyurulur, odak kartın başlığına gelir. Aynı sonuç hem kartta hem çubuktaysa bir kez duyurulur.
- Çubuk çıkınca metni bir kez duyurulur, odak yerinden oynamaz; ekranın dibinde sabit durduğu için sırada içeriğin sonundadır. `swap.show` odağı kartın başlığına taşır. "Diğer telefondaki değişiklik duyurulmaz" kuralının istisnasıdır.
- Kapalı `swap.action`: etiketi düğme, ipucu neden.
- Özet açılınca odak başlığında, kapanınca açan satırdadır. Liste satırı: ad, gün, zorluk.
- Yükleme etiketleri: `swap.sending`, `swap.accepting`, `swap.declining`, `swap.withdrawing`.

## Koyu görünüm ve hareket
Yeni renk çifti yoktur: ikili `background`, kartlar ve çubuk `surface` üstündedir. Kart, çubuk ve nokta doğrudan belirir; animasyon yoktur, "Hareketi azalt" için ayrı hâl gerekmez.
