# Bugün

Alt menünün ilk sekmesi ve ana ekran. Hikâyeler: H8.1, H11, H12; oyun açıkken H26, H28, H29.2. Kullanan işler: #25, #31, #32. Oyunun tasarımı: #110, görev takası: #126.

Ekran tek soruya cevap verir: bugün ne kaldı? Daireye bir dokunuş işi tamamlar; başka hiçbir şey seçmek gerekmez.

## Yerleşim
1. Başlık satırı: solda `tab.today` (`title`), sağda metin düğmesi `task.add`. Yan yana sığmazsa düğme alt satıra iner.
2. Altında sunucunun verdiği gün (`textMuted`): "26 Aralık Cumartesi" / "Saturday, December 26". Onun altında, iş varsa `today.remaining` (`captionStrong`); gecikenleri ve bugünün işlerini sayar, "Gerektiğinde" sayılmaz.
3. Mesaj kutusu yeri
4. Davet kartı, yalnızca tek üyeliyken: `LinkCard`, `today.invite.title`, `today.invite.body`. Dokununca "Ev" sekmesi açılır (H8.1). Ekran açıkken diğer kişi ayrılırsa liste yeniden kurulunca gelir.
   İki üyede bekleyen takas isteği varsa aynı yerde karşılama kartı (`gorev-takasi.md`).
5. Durum kartı ya da bölümler. Sıra: `today.section.overdue`, `today.section.due`, `today.section.asNeeded`, `today.section.done`. Boş bölümün başlığı da görünmez.
6. Kişinin kendi gönderdiği, yanıt bekleyen takas (`gorev-takasi.md`)

Her bölüm bir karttır (`Card`, başlığı bölüm adı); satırlar arasında 1px `divider`. Bölüm içinde sıra: gecikenlerde en eski gün önce, sonra başlığa göre.

**Oyunlaştırma açıkken** tek ek kart **hafta şerididir** (`evin-haftasi.md`): 4 ile 5 arasında durur, ona dokununca "Evin haftası" açılır. İşlerin üstünde en çok bir kart olur: davet kartı ya da takas isteği varken ya da evde hiç görev yokken şerit listenin en altına iner. Ödül, ev sağlığı ve yarış bu ekranda yazmaz. Oyunlaştırma kapalıyken ekran bu dosyanın geri kalanındaki gibidir; puan, teşekkür ve şerit yoktur.

## Görev satırı

| Hâl | Sol | Orta | Sağ |
| --- | --- | --- | --- |
| Yapılacak | Boş daire, dokunulur | Başlık (`label`), altında sorumlu (`caption`, `textMuted`). Gecikende ayrıca `today.dueOn` | "⋯" |
| Gönderiliyor | Dairenin yerinde dönen gösterge | Aynı | "⋯", kapalı |
| Tamamlandı | Dolu daire ve onay işareti, dokunulmaz | Başlık `textMuted`, altında kimin yaptığı | `task.undo` metin düğmesi |
| Hata | Önceki hâline döner | Altında `danger` renginde hata ve `common.retry` | Önceki hâli |

- Daire 28px (`size.check`), dokunma alanı 44x44. Boşken kenarlık `outline` 2px; doluyken zemin `primary`, işaret `onPrimary`.
- Başlık kesilmez, alt satıra geçer; üstü çizilmez.
- Sorumlu: 16px işaret (evi kuran mercan yarım, katılan mavi yarım, "Birlikte" tam logo; süs) ve yanında metin: `task.assignee.you`, kişinin adı ya da `task.assignee.together`. Bu seferi takas edilmiş işte `task.assignee.swapped`.
- Geciken satır kırmızı değildir ve uyarı işareti taşımaz; yalnızca düştüğü günü söyler.
- Kimin yaptığı: `task.done.me`, `task.done.other`, `task.done.together`. Kişi evden ayrıldıysa `%{name}` yerine `task.formerMember` gelir (H14.5).

## Tamamlama
1. **Daire:** Ön seçimle hemen tamamlar, onay ya da soru yoktur. Sorumlu "Birlikte" ise `task.choose.together`, değilse `task.choose.me`. Tek üyeli evde hep `task.choose.me` (H11.4).
2. **Satırın ortası ya da "⋯":** Alttan panel açılır (`ortak-bilesenler.md`):
   - Başlık: görevin adı
   - İki düğme: ön seçim ana düğme ve üstte, diğeri ikincil düğme. Dokununca görev öyle tamamlanır ve panel kapanır.
   - Tek üyeli evde `task.choose.together` kapalı ve altta durur; altında `task.choose.togetherLater`.
   - Kendi işinde ve "Birlikte" işte metin düğmesi `swap.action`; yapılamıyorsa kapalı ve altında nedeni (`gorev-takasi.md`)
   - Metin düğmesi `task.edit`: görev formu açılır (`gorev-formu.md`)
   - Metin düğmesi `common.cancel`
3. **Yanlış kişi kaydedildiyse:** Geri alınır, sonra panelden seçilir.

**Satırlar parmağın altından kaymaz:** Tamamlanan iş, hangi telefondan tamamlanırsa tamamlansın, ekran açıkken kendi yerinde dolu daireyle kalır; "Geri al" da orada durur. `today.section.done` bölümüne, liste yeniden kurulunca geçer: sekme değişip dönülünce, uygulama öne gelince, aşağı çekilince ya da gün değişince. Böylece art arda dokunan kişi yanlışlıkla sıradaki işi tamamlamaz. Diğer telefonda eklenen görev kendi bölümünün sonuna gelir. Ekran açıkken gelen takas isteği de listeyi itmez, altta haber çubuğu çıkar (`gorev-takasi.md`).

- Sekme açılınca ve uygulama öne gelince eldeki liste hemen dizilir. Ardından sunucudan gelen değişiklikler yerinde gösterilir; yanıt beklenirken dokunan kişinin satırı kaymaz. Aşağı çekince gelen yeni liste dizilir.
- Tamamlanan satır kısalmaz: geciken işin gün satırı kalkınca da yüksekliği korunur, "Geri al"ın yeri önceden ayrılır.
- Tamamlanan satır uzamaz da: eşin adı çok uzunsa `task.done.other` iki satıra iner, ikinci satırın yeri yapılacak satırda da ayrılır (#121). "Gerektiğinde" görevde ayrılmaz; orada bu yazı satırın altındadır.
- Telefonun yazısı çok büyükse (`LARGE_TEXT`) "Geri al" satırın altına iner. Bilinen sınır: bu büyüklükte ekran açıkken iş tamamlanınca alttaki işler "Geri al" ve puan kadar aşağı kayar; yeri baştan ayırmak listeyi çok uzattığı için ayrılmaz (#135).

**"Gerektiğinde" görevi:** Tamamlanınca bölümünde kalır. Dolu daire 1 saniye görünür, bu sırada dokunulmaz (çift dokunuş iki kayıt açmaz); sonra yeniden boşalır. Bugünkü her tamamlama, satırın altında kendi satırında kimin yaptığı ve `task.undo` ile durur. Bunlar `today.section.done` içinde yinelenmez.

**Diğer kişi önce tamamladıysa (H11.5):** Hata yok; satır tamamlanmış hâle geçer ve `task.done.other` yazar.

## Puan ve teşekkür (oyunlaştırma açıkken)
**Puan (H26.1):** Yalnızca tamamlanan satırda, "Geri al" düğmesinin 44px'lik dokunma alanının **içinde**, yazının hemen altında, sağa yaslı: `points.count.*` (`caption`, `textMuted`). İki satır 22 + 20 = 42px'tir; düğme uzamaz. **İş tamamlanınca satırın yüksekliği değişmez**, alttaki işler kaymaz. Sağdaki yer, yapılacak satırda da "Geri al" ile iki haneli puanın ("22 puan") geniş olanı kadar ayrılır; yoksa başlık satır atlayabilir. Geri alınırken gösterge yalnızca "Geri al" yazısının yerine gelir. Yapılacak satırda puan yazmaz. Birlikte yapılan işte işin puanı bir kez yazar. Teşekkür edilen işte teşekkürün 2 puanı dahildir (10 yerine 12).

**"Gerektiğinde":** Satırın altındaki her tamamlamada `task.points.label`: "Sen yaptın, 10 puan". Puansız tamamlamada kimin yaptığı, altında `task.points.limit`; "0 puan" yazmaz. Öndeki bir tamamlama geri alınınca yazılar sunucudaki yeni hâle göre değişir (H26.3).

**Teşekkür (H28):**

| Hâl | Satırda |
| --- | --- |
| Diğer kişi tek başına yapmış, 24 saat geçmemiş | Kimin yaptığının altında metin düğmesi `thanks.action`; iki satıra inerse sola yaslıdır |
| Gönderiliyor | Düğmenin yerinde dönen gösterge; ikinci dokunuş çalışmaz |
| Edildi | Aynı 44px'lik yerde `thanks.sent` (`caption`, `textMuted`); dokunulmaz, geri alınamaz |
| Teşekkür alan kişinin telefonu | `task.done.me` yerinde `thanks.received`; satır uzamaz |
| E8, E9 | Düğmenin yerinde `danger` renginde hata ve `common.retry` |
| Süre geçmiş | Düğme yok, yerine bir şey yazmaz. Süre tam dokunurken dolduysa bir kez `thanks.expired` |
| İş bu arada geri alınmış | Satır yenilenir, hata gösterilmez |
| Kendi işi, birlikte yapılan iş, tek üyeli ev, ayrılan kişinin işi | Düğme yok |

- Ekran zaten açıkken diğer telefondan gelen tamamlama satırı büyütmez, düğme o an görünmez: 44px'lik düğme alttaki işleri kaydırırdı. Düğme, liste yeniden kurulunca satırla birlikte `today.section.done` bölümünde gelir. "Gerektiğinde"deki yeni tamamlamada da böyledir.
- **Uygulama öne gelince (CTO kararı):** Eldeki liste hemen dizilir. Kişi ekrana henüz dokunmadıysa (kaydırma da dokunmadır) ilk güncel veri gelince liste bir kez daha yeniden kurulur; eşin bu arada bitirdiği iş teşekkür düğmesiyle görünür. Dokunduysa yukarıdaki kural sürer, değişiklik yerinde gösterilir.
- Dünkü işe, 24 saat dolmadıysa görev formundaki "Son tamamlama"dan teşekkür edilir.
- Teşekkür edilmediği hiçbir yerde yazmaz; düğmenin yanında sayı, süre ya da nokta yoktur.
- Yazı `LARGE_TEXT`ten büyükse "Geri al" satırın altına iner, puan da onun altında kendi satırında durur, ikisi de sola yaslıdır ve hiçbiri bölünmez; "Gerektiğinde" alt satırlarında da düğme yazının altına geçer.

## Geri alma
- Onay sormaz. Yanıt gelene kadar düğme yükleniyor hâlindedir.
- Yerinde duran satır yeniden yapılacak olur. `today.section.done` içindeki satır kendi bölümüne döner; geciktiyse gecikenlere.
- Diğer kişi aynı tamamlamayı bu arada geri aldıysa hata gösterilmez, sonuç aynıdır (H12.4).
- Sonuç ekran okuyucuya `task.undone` ile duyurulur.

## Durumlar
- **`task.add`:** Liste ilk kez gelene kadar (yüklenirken ve liste hiç alınamamışken) görünmez: form bugünün gününü sunucudan alır, düğme çalışmazdı. "Görevler"de de böyledir.
- **Yükleniyor (ilk açılış):** Başlık görünür, altında dönen gösterge (`common.loading`). Boş durum bir an bile görünmez.
- **Bağlantı yok, liste hiç alınmadı:** Mesaj kutusunda E8 ya da E9, düğmesi `common.retry`. Liste ve boş durum görünmez.
- **Bağlantı yok, liste ekranda:** Liste kalır, üstte mesaj kutusu ve `common.retry`. Daireler açıktır; istek başarısızsa hata o satırda görünür. İşlem sonraya saklanmaz.
- **Yenileme:** Aşağı çekme; mevcut liste ekranda kalır. Diğer telefondaki değişiklik kendiliğinden gelir (H12.5); canlı bağlantı yokken uygulama aynı çalışır, sekme açılınca ve uygulama öne gelince yenilenir.
- **Gün değişti (H11.9):** Liste kendiliğinden yeni güne geçer, mesaj gösterilmez.
- **Görev eklendikten sonra:** Mesaj kutusunda `task.added` ya da `task.addedAsNeeded`; ekrandan çıkınca kalkar. Hazır görevlerden sonra `hazir-gorevler.md`, "Sonuç".
- **Hazır görevler:** Evde görev varken bu ekranda düğmesi ya da kartı yoktur (H40.2); "Görevler"den açılır.

### Üç boş durum
Hepsi boş durum kartıdır (`ortak-bilesenler.md`).

| Ne zaman | Başlık | Açıklama | Düğme |
| --- | --- | --- | --- |
| Evde hiç görev yok | `today.empty.title` | `today.empty.body` | Ana düğme `today.empty.packs` (`hazir-gorevler.md`), altında ikincil düğme `today.empty.add` (H40.1, #148). Başlık satırındaki `task.add` bu durumda görünmez, aynı iş iki kez yazılmaz |
| Görev var, bugüne iş düşmüyor | `today.nothing.title` | `today.nothing.next`; sıradaki gün yoksa (hepsi "Gerektiğinde") açıklama yok | - |
| Gecikenlerin ve bugünün işlerinin hepsi bitti | `today.allDone.title` | `today.allDone.body` | - |

- İkinci ve üçüncü durumda kart bölümlerin üstündedir; "Gerektiğinde" ve tamamlananlar altında görünmeyi sürdürür.
- Üçüncü durum son iş bitince görünür ve duyurulur. Kart girince satırlar aşağı kaydığı için "Geri al" yerinden oynamasın diye, ekran açıkken kart yerine `today.remaining` satırında `today.allDone.title` yazar; kart, liste yeniden kurulunca gelir.
- "Hepsi bitti" kartında puan, kutlama ya da kişi karşılaştırması yoktur.

## Hatalar

| Hata | Yer | Sonra |
| --- | --- | --- |
| E8, E9 (tamamlama, geri alma) | Satırın içinde, `common.retry` | Aynı istek aynı kimlikle yinelenir (H11.7) |
| E12 | Üstteki mesaj kutusu | Liste yenilenir, satır kalkar |
| E13 | Satırın içinde, düğmesiz | Görev tamamlanmış kalır |
| E14 | Üstteki mesaj kutusu | Liste tek üyeli hâle geçer, görev yapılacak kalır |
| E8, E9, E17, E18 (takas) | `gorev-takasi.md` | |

## Ekran okuyucu
- Sıra: başlık, ekle, gün, kalan iş, mesaj, davet ya da karşılama kartı, bölümler, bekleyen takas, en sonda haber çubuğu. Bölüm adları başlık rolündedir.
- Daire: `checkbox`, `accessibilityState={{ checked, busy }}`, etiketi `task.completeLabel`, ipucu ön seçimin metni.
- Satırın ortası: düğme; etiket başlık, sorumlu ve varsa düştüğü gün. "⋯" gizlenir, çünkü aynı paneli açar.
- Tamamlanan satırın ortası düz metindir: başlık, kimin yaptığı ve oyun açıksa puan ("Çöpü çıkar, İkinci yaptı, 5 puan"); görünen puan ayrıca okunmaz. Teşekkür düğmesi `thanks.actionLabel`; gönderirken `thanks.sending`, bitince `thanks.sent` duyurulur ve odak satırda kalır. Teşekkür almak duyurulmaz.
- Hafta şeridi: `evin-haftasi.md`.
- Geri alma düğmesi `task.undoLabel`.
- Tamamlama sonucu kimin yaptığıyla duyurulur; odak satırda kalır. Diğer telefondan gelen değişiklikler duyurulmaz.
- Dönen gösterge, logo ve işaretler gizlenir.
