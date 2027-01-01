# Evin haftası

Haftanın ortak hedefi, ödülü ve ev sağlığı. Yalnızca oyunlaştırma açıkken vardır. Hikâyeler: H29-H32 (`docs/specs/puanli-oyun.md`). Tasarım işi: #110.

Oyun iki yerde durur: "Bugün"de tek bir **hafta şeridi**, gerisi bir dokunuş uzakta bu ekranda. Kişi kişi pay, geçen haftayla fark, kaçan hedef ve uyarı rengi hiçbir durumda yoktur.

| Parça | Yeri |
| --- | --- |
| Puan | Tamamlanan satır (`bugun.md`), görev formu (`gorev-formu.md`) |
| Teşekkür | Tamamlanan satır, görev formundaki "Son tamamlama" |
| Haftalık hedef | "Bugün"deki şerit, ayrıntısı bu ekran |
| Ödül, ev sağlığı | Bu ekran; açılan ödülü şerit de haber verir |
| Puanlı yarış | "Ayın özeti" (`ayin-ozeti.md`) |

## Hafta şeridi ("Bugün")
Tamamı dokunulan tek kart: `surface`, kenarlık `outline`, `radius.lg`, iç boşluk yatay `md`, dikey 12px (`sm` + `xs`).

1. Solda `week.title`, sağda `week.daysLeft` ve "›" (`caption`, `textMuted`)
2. Solda `week.progress` (`label`), sağda varsa kısa durum (`captionStrong`)
3. `sm` altında çubuk: `ayin-ozeti.md`deki 8px çubuk. Dolu kısım puan / hedef, en çok tamamı; puan 0 ise boş

| Hâl | 2. satırın sağı | 3. satır |
| --- | --- | --- |
| Hedef sürüyor | - | Çubuk |
| Hedefe ulaşıldı | `week.short.reached`; zemin `highlightSurface`, bütün yazılar `text` | Dolu çubuk |
| "Yaptık" denmemiş açık ödül var (önceki haftadan da olabilir) | `week.short.reward`; `week.short.reached` yerine geçer. Zemin yalnızca bu haftanın hedefine ulaşıldıysa sarı | Çubuk |
| Bu hafta hedef yok, gelecek haftanın planı 0'dan büyük | Solda yalnızca puan (`points.count.*`); gün yazmaz | `week.goal.startsMonday` (`caption`, `textMuted`) |
| Bu hafta hedef yok, tekrarlı görev var ama gelecek haftaya da gün düşmüyor (ör. yalnızca aylık görev) | Aynı | `week.goal.none` (`caption`, `textMuted`) |
| Bu hafta hedef yok, tekrarlı görev yok | Aynı | Boş |
| Ulaşılmış hedefin planı silmelerle 0'a indi | Solda yalnızca puan, sağda `week.short.reached`; zemin sarı | Boş |
| Puan henüz gelmedi | Yalnızca `week.title` ve dönen gösterge | - |
| Hiç alınamadı | Yalnızca `week.title` ve altında `week.unavailable` (`body`); mesaj kutusu ve düğme yok. Dokununca açılan ekranda yeniden denenir | - |

- **Yükseklik:** Bütün hâllerde aynıdır; ekran açıkken hedefe ulaşmak işleri kaydırmaz; yer, haftanın kendi sayılarına göre ayrılır (dört haneli puan). Puan gelmeden de yeri ayrılır.
- Oyunlaştırma ayarı, ekrandaki liste kurulurken henüz bilinmiyorsa şerit sonradan araya girmez; liste yeniden kurulunca gelir. İş listesi puan bilgisini beklemez ve onun hatasından etkilenmez.
- **"Bugün" açıkken oyunlaştırma değişirse (H32.8):** Açılınca şerit, puanlar ve teşekkür düğmeleri liste yeniden kurulunca birlikte gelir; kayan satır yanlış işi tamamlatabilir. Kapatılınca hepsi hemen kalkar, buradaki kayma kabul edilir.
- Son alınan bilgi ekrandayken yenileme başarısızsa şerit olduğu gibi kalır.
- **Gün:** Bugün dahil sayılır: pazartesi 7, cumartesi 2, pazar `week.lastDay`. Günü ve haftayı sunucu verir.
- Yeri: `bugun.md`, "Yerleşim".

## Ekranın yerleşimi
Yığın ekranıdır; alt menüsü yoktur, geri düğmesi ve geri hareketi çalışır.

1. Üst satır: geri düğmesi
2. Başlık `week.title` (`title`)
3. Mesaj kutusu yeri
4. **Hedef kartı**
5. **Ödül kartı**
6. **Ev sağlığı kartı**
7. Giriş satırı `summary.title`: "Giderler"dekiyle aynı bileşen; "Ayın özeti"ni içinde bulunulan ayla açar

2-4 arası `lg`, kartlar arası `md`. Kartlar: `surface`, `divider` kenarlık, `radius.lg`, iç boşluk `md`.

### Hedef kartı
| Hâl | İçerik |
| --- | --- |
| Sürüyor | `week.goal` (`caption`, `textMuted`), `week.progress` (`title`), çubuk, `week.daysLeft` ya da `week.lastDay` (`caption`, `textMuted`), iki üyede `week.goal.together` (`caption`, `textMuted`) |
| Ulaşıldı | Zemin `highlightSurface`, bütün yazılar `text`. `week.goal` yerine 40px logo (süs), yanında `week.goal.reached` (`heading`) ve `week.goal.reachedBody` (`body`; tek üyede `week.goal.reachedBodySingle`). Gerisi aynı |
| Hedef yok | `week.goal`, `points.count.*` (`title`), altında tek cümle (`body`, `textMuted`): gelecek haftanın planı 0'dan büyükse `week.goal.startsMonday`; değilse tekrarlı görev varken `week.goal.none`, yokken `week.goal.needsTasks` (H29.7). Görev değişince cümle de değişir; gelecek haftanın planını sunucu hesaplar. Çubuk, gün, "/" ve yüzde yok |
| Ulaşılmış hedefin planı 0'a indi | "Ulaşıldı" gibi; `week.progress` yerine `points.count.*`, çubuk yok |

- Kutlama iki yarımın tamamlanmasıdır: dolu logo ve sarı zemin. Konfeti, ses, animasyon ve ayrı pencere yoktur.
- Geri alma puanı hedefin altına düşürürse kart açıklama yapmadan "sürüyor" hâline döner (H29.5).
- Hafta hedefe ulaşmadan biterse yeni hafta kendiliğinden gelir; kaçırıldığı hiçbir yerde yazmaz (H29.9).

### Ödül kartı
Başlık `reward.title` (`heading`, başlık rolü), sonra sırayla:

1. **Açılan ödüller**, eskisi üstte, her biri bir kutu: zemin `highlightSurface`, `radius.md`, iç boşluk `md`. `reward.opened` (`caption`, `text`), ödül (`heading`), ikincil düğme `reward.done`. Tek üyede `reward.openedSingle`, `reward.doneSingle`. Kimin yazdığı yazmaz.
2. **Bu haftanın ödülü:**

| Hâl | İçerik |
| --- | --- |
| Ödül yok, yazılabilir (hedefsiz haftada da) | `reward.prompt` ya da `reward.promptSingle` (`body`, `textMuted`), ikincil düğme `reward.add` |
| Ödül bekliyor | Ödül (`heading`), `reward.waiting` (`caption`, `textMuted`), ikincil düğme `reward.change` |
| Hedefe ulaşıldı (ödül açıldı, yapıldı ya da hiç yazılmamıştı) | Yalnızca `reward.nextWeek` (`caption`, `textMuted`) |
| Bu haftanın ödülü yapıldı, sonra geri almayla hedefin altına düşüldü | `reward.nextWeek`; haftada bir ödül olur |

**"Yaptık":** Telefonun uyarı penceresi: `reward.confirmTitle`, `reward.confirmBody`, düğmeler `common.cancel` (iptal türü) ve `reward.done`. Onaylanınca düğme yükleniyor (`reward.doing`), sonra kutu kalkar; mesaj yoktur. Öbür kişi önce bastıysa sonuç aynıdır, hata gösterilmez. E8, E9 kutunun içinde, düğmenin üstünde; ödül geri alınıp yeniden açılırsa eski hata görünmez.

Ödülün yanında tutar, bağlantı ya da satın alma yoktur (H30.3). Fifti'nin ödülü vermediği ayrıca anlatılmaz; "Yaptık" bunu söyler.

### Ev sağlığı kartı
1. `health.title` (`caption`, `textMuted`)
2. `health.value` (`title`), altında çubuk
3. `health.waiting.*` ya da 100 iken `health.none` (`body`)

Tekrarlı görev yoksa 2 ve 3 yerine `health.empty` (`body`); 0 ya da 100 yazmaz. Çubuk her değerde `primary` renktedir; düşük değerde renk, işaret, yüz, söz ya da kişi adı değişmez. Hangi işlerin beklediği "Bugün"dedir, burada sıralanmaz.

## Ödül formu
Bütçe formu gibi kurulur (`butce.md`), alt menüsü yoktur.

1. Üst satır: `common.cancel`
2. Başlık `reward.title`, altında `reward.subtitle` ya da `reward.subtitleSingle` (`textMuted`)
3. Metin alanı `field.reward.label`, yardım `field.reward.hint`
4. Seçenek kutuları `reward.ideas`, 2 sütun: `reward.idea.movie`, `breakfast`, `walk`, `games`
5. Yalnızca ödül varken, `xl` boşlukla: ikincil düğme `reward.remove`
6. Alt çubuk: mesaj kutusu yeri ve ana düğme `reward.save`

- Öneriye dokununca metni alana yazılır, kaydedilmez; kişi üstünde değiştirebilir. Alandaki metin öneriyle aynıysa kutu seçili görünür. Klavye kendiliğinden açılmaz ki öneriler görünsün; klavyenin tuşu "bitti"dir ve göndermez.
- Öneri, seçildiği dilde sıradan metin olarak saklanır; sonradan çevrilmez.
- **Alan hatası:** `field.reward.required`, `field.reward.tooLong`.
- **Yükleniyor:** Basılan düğme, etiketi `reward.saving` ya da `reward.removing`; öbür düğme, alan ve öneriler kapanır.
- **Başarılı:** Form kapanır, "Evin haftası"nda `reward.saved` ya da `reward.removed`. Bu kutu, ekrandan çıkınca ya da ödül kartının hâli değişince kalkar (eş ödülü değiştirdi, hedefe ulaşıldı, "Yaptık" dendi). Kaldırma onay sormaz, ödül yeniden yazılabilir. Değiştirmeden kaydedince istek gitmez, form kapanır.
- **E8, E9:** Alt çubukta; yazılan kalır.
- **Diğer kişi bu sırada değiştirdiyse:** Açık alan değişmez; son kaydedilen geçerlidir.
- **Bu sırada hedefe ulaşıldıysa:** Form kapanır, "Evin haftası"nda `reward.locked` (bilgi). Yazılan kaydedilmez.

## Durumlar

| Durum | Görünen |
| --- | --- |
| Yükleniyor | Üç kartın adı, altında ortalı dönen gösterge. Giriş satırı, 0, boş ya da "hedef yok" cümlesi görünmez |
| Hiç alınamadı | Kart yok; mesaj kutusunda E8 ya da E9 ve `common.retry` |
| Yenilenemedi, bilgi ekranda | Kartlar kalır; `week.notUpdated` ve `common.retry` |
| Çevrimdışı işlem | Düğmeler açıktır; istek başarısızsa hata kendi yerinde çıkar. Sonraya saklanmaz |
| Oyunlaştırma bu sırada kapatıldı | Ekran ve ödül formu kapanır, "Bugün"de `week.gameOff` (bilgi). Kimin kapattığı yazmaz |
| Hafta değişti | Ekran kendiliğinden yeni haftaya geçer, mesaj çıkmaz |
| İkinci kişi katıldı ya da ayrıldı | Metinler kendiliğinden iki ya da tek kişilik olur; hedef ve puan değişmez. Ayrılınca ödüller kalkar, mesaj çıkmaz |
| Kapalı dönemden sonra açıldı, hedefe zaten ulaşılmış | Doğrudan "ulaşıldı" hâli |

Üç kart tek bilgiyle birlikte gelir; ayrı ayrı yükleme ya da hata hâlleri yoktur. Yenileme: aşağı çekme ve canlı haber.

## Büyük yazı ve dar telefon
- **Şerit:** 320 genişlikte ve normal yazıda iki dilde de sığar. Yan yana sığmayan parça alta, sola yaslı iner; 3. satırın altında hizalama bozulmaz. Yazı `LARGE_TEXT`ten büyükse 1. ve 2. satırın parçaları hep alt alta durur ve kısa durumun satırı, yazı yokken de ayrılır; yükseklik yine değişmez.
- Ödül 50 karakterde alt satıra geçer, kesilmez; boşluksuz uzun kelime kutudan taşmaz.
- `week.progress` ve `health.value` bölünmez; sığmazsa `heading` stiline iner. Çubuk ve logo yazıyla büyümez.
- Öneri kutuları sığmazsa tek sütuna iner (kategori kutuları gibi).
- Sınanacaklar: 320 genişlik; yazı 1, 1,235, 2 ve 3,1 kat; "1.250 / 1.000 puan"; 50 karakterlik ödül; "Reward ready".

## Ekran okuyucu
- **Şerit** tek düğmedir: "Evin haftası, 35 puan, hedef 52, 2 gün kaldı", varsa sonunda kısa durum. Ekran açıkken hedefe ulaşılınca ya da ödül açılınca kısa durum bir kez duyurulur; odak yerinden oynamaz. Öbür puan değişiklikleri duyurulmaz.
- **Ekran:** Açılınca odak başlığa gelir, sıra yerleşimle aynıdır. Hedef kartı tek öğe (`week.progressLabel` ile). Ev sağlığı tek öğe: "Ev sağlığı, 100 üzerinden 50, 1 iş bekliyor". "/" işareti okunmaz; çubuk, logo ve "›" gizlenir.
- Ödül kutusunda metin tek öğe, düğme `reward.doneLabel` ("Yaptık: Film gecesi"). Kutu kalkınca odak kartın başlığına gelir.
- Öneriler düğmedir (`accessibilityState={{ selected }}`); dokununca alanın yeni metni duyurulur.
- Dönen göstergeler bir kez `common.loading` okunur. Mesaj kutusu görününce okunur.

## Açık ve koyu tema
Yeni token yoktur. `highlightSurface` üstünde yalnızca `text` ve ikincil düğme (`surface` zeminli) kullanılır; `textMuted` ve `link` orada kullanılmaz. Çubuklar süstür, aynı bilgi sayıyla da yazar.
