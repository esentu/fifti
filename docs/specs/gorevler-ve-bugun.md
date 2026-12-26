# Görevler ve Bugün (Sprint 2)

Kaynak: `docs/plan.md`, `docs/decisions.md`, #9'daki telefon denemesi. İş: #27. Bu spec'i kullanan işler: #28, #29, #25, #31, #32, #33. Ev yönetimi ve evden ayrılma: `docs/specs/evden-ayrilma.md`.

**Hedef:** İki eş bugün yapılacak ev işlerini aynı listede görür, ekler ve tamamlar.

Numaralar `docs/specs/hesap-ve-ev.md` dosyasından devam eder (H8, E12, G.7). Oradaki E8, E9 ve G.1-G.6 burada da geçerlidir.

## Kavramlar

**Gün.** Evin saat dilimine göre 00:00'da başlar. Saat dilimi ev kurulurken kuran kişinin telefonundan alınır; iki üye için aynıdır ve yolculukta değişmez. Bugünün hangi gün olduğunu sunucu belirler, telefonun saati değil. Bu sprintten önce kurulan evler ve tanınmayan saat dilimi için `Europe/Istanbul` kullanılır.

**Tekrar ve dönem.** Tekrarlı bir görev her dönemde bir kez tamamlanır.

| Tekrar | Hangi gün düşer | Dönem | Yapılmazsa |
| --- | --- | --- | --- |
| Her gün | Her gün | O gün | Birikmez; ertesi gün yeniden "yapılacak" olarak bir kez görünür, "gecikti" yazmaz |
| Haftada bir | Seçilen hafta günü | O günden sonraki aynı güne kadar | Yapılana kadar "gecikti" olarak listede kalır |
| Ayda bir | Ayın seçilen günü (1-31) | O günden sonraki ayın gününe kadar | Yapılana kadar "gecikti" olarak listede kalır |
| Gerektiğinde | Belirli günü yok | Yok | Gecikmez; ayrı bölümde hep durur, günde birden çok kez yapılabilir |

- **Kısa ay:** Seçilen gün o ayda yoksa ayın son gününe düşer. Örnek (31 seçili): 31 Ocak, 28 Şubat (artık yılda 29), 31 Mart, 30 Nisan.
- **Yeni dönem gelince** eski gecikmiş kayıt onun yerini alır: aynı görev listede hiçbir zaman iki kez görünmez ve "gecikti" kalkar.
- **Geç tamamlama** yalnızca içinde bulunulan dönemi kapatır; sonraki gün kaymaz. Örnek: perşembe görevi cumartesi yapılırsa sıradaki gün yine perşembedir.
- **Başlangıç:** Görev eklendiği günden itibaren düşer, geçmişe dönük gecikme oluşmaz.

**Sorumlu.** Bir kişi ya da "Birlikte". Sorumlu olmayan üye de görevi tamamlayabilir, düzenleyebilir ve silebilir.

**Yapan.** Tamamlama kaydında kimin yaptığı: tamamlayan kişi ya da iki üye birlikte. Sorumludan ayrı tutulur.

## Hikâyeler

### H8. Ana sayfa ve alt menü
Evi olan bir kullanıcı olarak uygulamayı açınca bugünü görmek ve ekranlar arasında geçmek istiyorum ki hiçbir ekranda sıkışmayayım.

- **H8.1** Evi olan kullanıcı uygulamayı açınca, giriş yapınca, ev kurunca ya da eve katılınca "Bugün" açılır. Ev kuran kişi buradan tek dokunuşla davet koduna ulaşır.
- **H8.2** Alt menüde "Bugün", "Görevler" ve "Ev" vardır; üç ana ekranda da görünür. Ekran okuyucu seçili sekmeyi söyler.
- **H8.3** Alt menüsü olmayan her ekranda (görev ekleme, düzenleme) görünür bir geri ya da vazgeç düğmesi vardır; geri hareketi de çalışır. Hiçbir ekrandan yalnızca uygulamayı kapatarak çıkılmaz.
- **H8.4** Evdekiler, davet kodu ve çıkış "Ev" ekranındadır.
- **H8.5** Çıkıştan, ev silmeden ya da evden ayrılmadan sonra geri hareketiyle bu ekranlara dönülemez.

### H9. Görev ekleme
Evin bir üyesi olarak görev eklemek istiyorum ki ne yapılacağını ikimiz de bilelim.

- **H9.1** "Bugün" ve "Görevler" ekranlarından görev eklenir. Alanlar: başlık, zorluk (kolay, orta, zor), tekrar (her gün, haftada bir, ayda bir, gerektiğinde), sorumlu.
- **H9.2** Yalnızca başlık yazarak görev eklenebilir. Öbür alanlar seçili gelir: orta, haftada bir ve bugünün hafta günü, "Birlikte".
- **H9.3** Başlık 1-50 karakterdir; kenar boşlukları atılır, yalnızca boşluktan oluşan başlık kabul edilmez. Hata alanın altında görünür. Aynı başlıkla birden çok görev olabilir.
- **H9.4** Haftada bir seçilince hafta günü, ayda bir seçilince ayın günü seçilir. 29, 30 ya da 31 seçilince kısa aylarda son güne düştüğü yazar.
- **H9.5** Kaydedince görevin ilk günü söylenir (ör. "Eklendi. İlk gün: perşembe"); bugünün listesinde olmayan görev böylece kaybolmuş görünmez.
- **H9.6** Zorluk kaydedilir ve düzenlemede görünür. Puan ya da puana dair bir metin hiçbir yerde görünmez.
- **H9.7** Tek üyeli evde sorumlu olarak kişinin kendisi ya da "Birlikte" seçilebilir. "Birlikte"nin yanında ikinci kişi katılınca ikisinin olacağı yazar.
- **H9.8** Düğmeye art arda basmak ya da yanıtı kaybolan isteği yinelemek ikinci görev oluşturmaz.

### H10. Görevleri görme, düzenleme ve silme
Evin bir üyesi olarak bütün görevleri görmek ve değiştirmek istiyorum ki liste evimize uysun.

- **H10.1** "Görevler" ekranında evin bütün görevleri, bugün düşmeyenler de dahil, başlık, tekrar, sorumlu ve sıradaki günle görünür. Görev yoksa ekran bunu söyler ve ekleme düğmesi gösterir.
- **H10.2** İki üye de her görevin bütün alanlarını değiştirebilir.
- **H10.3** Tekrar ya da gün değişince yeni kural bugünden başlar ve eski gecikme silinir. Görev bugün zaten tamamlandıysa bugün yeniden istenmez. Öbür alanları değiştirmek dönemi ve gecikmeyi değiştirmez.
- **H10.4** Silme onay ister ve geri alınamayacağını söyler. Silinen görev bütün listelerden kalkar; tamamlama kayıtları sunucuda kalır.
- **H10.5** İki kişi aynı görevi aynı anda düzenlerse son kaydedilen geçerli olur.
- **H10.6** Bu sırada diğer kişinin sildiği görev kaydedilmek ya da tamamlanmak istenirse E12 görünür, görev yeniden oluşmaz ve liste yenilenir. Zaten silinmiş görevi silmek hata vermez.

### H11. Bugün listesi ve tamamlama
Evin bir üyesi olarak bugünün işlerini görmek ve yaptığımı işaretlemek istiyorum ki ikimiz de neyin kaldığını bilelim.

- **H11.1** Liste şu sırayla görünür: gecikenler, bugünün işleri, "Gerektiğinde", bugün tamamlananlar. Her satırda başlık ve sorumlu, gecikende ayrıca düştüğü gün yazar. İki üye aynı listeyi görür. Ekran açıkken tamamlanan görev yerinde kalır; "bugün tamamlananlar"a liste yeniden kurulunca (sekme değişince, uygulama öne gelince, aşağı çekilince ya da gün değişince) geçer.
- **H11.2** Görev listeden, düzenleme ekranı açılmadan tamamlanır. Tamamlanan görev o günün sonuna kadar kimin yaptığıyla görünür.
- **H11.3** Tamamlarken "Ben yaptım" ya da "Birlikte yaptık" seçilebilir. Sorumlusu "Birlikte" olan görevde ön seçim "Birlikte yaptık", öbürlerinde "Ben yaptım"dır. Diğer kişi adına tek başına tamamlanamaz.
- **H11.4** Tek üyeli evde her tamamlama "Ben yaptım" olarak kaydedilir. "Birlikte yaptık" kapalı görünür, yanında ikinci kişi katılınca kullanılacağı yazar.
- **H11.5** İki kişi tekrarlı bir görevi aynı anda tamamlarsa tek kayıt oluşur ve sunucuya ilk ulaşan geçerlidir. Diğeri hata değil, görevi kimin tamamladığını görür.
- **H11.6** "Gerektiğinde" görev tamamlanınca bölümünde kalır, bugünkü tamamlamaları da görünür. İki kişi aynı anda tamamlarsa iki kayıt oluşur; iş gerçekten iki kez yapılmış olabilir.
- **H11.7** Yanıtı kaybolan tamamlama yinelenince ikinci kayıt oluşmaz.
- **H11.8** Hiç görev yoksa ekran ilk görevi eklemeye çağırır. Görev var ama bugüne iş düşmüyorsa bunu ve sıradaki işin gününü söyler. Hepsi bittiyse bittiğini söyler.
- **H11.9** Uygulama açıkken ya da arka plandan dönünce gün değişmişse liste yeni güne geçer.

### H12. Geri alma ve iki telefonda görünme
Evin bir üyesi olarak yanlış işareti geri almak ve diğer telefondaki değişikliği görmek istiyorum ki listeye güvenebilelim.

- **H12.1** Tamamlama 24 saat içinde geri alınabilir: aynı gün "Bugün" listesinden, gün değiştiyse görevin düzenleme ekranındaki son tamamlamadan. Süreyi sunucu denetler.
- **H12.2** İki üye de her tamamlamayı geri alabilir. Birlikte yapılan görevde geri alma ikisi için de geçerlidir. Onay sorulmaz.
- **H12.3** Geri alınan görev, dönemi sürüyorsa tamamlanmadan önceki hâline döner, geciktiyse yine "gecikti" görünür. Dönemi geçtiyse yalnızca kayıt silinir.
- **H12.4** Zaten geri alınmış tamamlamayı geri almak hata vermez. 24 saat geçtiyse E13 görünür.
- **H12.5** Ekleme, düzenleme, silme, tamamlama ve geri alma, iki telefonda da uygulama açık ve bağlantı varken diğer telefonda 5 saniye içinde, elle yenilemeden görünür. Üye katılması ve ayrılması da böyle görünür; bu, H6.4'ün "açık ekran kendiliğinden güncellenmez" kuralının yerine geçer.
- **H12.6** Canlı bağlantı koptuysa uygulama öne gelince, bağlantı dönünce ve aşağı çekilince liste güncellenir.
- **H12.7** İstek başarısız olursa satır eski hâline döner, E8 ya da E9 ve yeniden deneme seçeneği görünür. Çevrimdışı işlem sonraya saklanmaz.

## Hata durumları
Son yazım #28 içinde kesinleşir.

| No | Durum | TR | EN | Kullanıcı ne yapabilir |
| --- | --- | --- | --- | --- |
| E12 | Görev bu sırada silinmiş | Bu görev silinmiş. | This task has been deleted. | Güncel listeyi görür |
| E13 | 24 saatten eski tamamlama | Bu iş tamamlanalı 24 saatten uzun oldu, artık geri alınamaz. | This was completed more than 24 hours ago, so it can't be undone. | Listeye döner |
| E14 | Sorumlu seçilen ya da "Birlikte yaptık" denen kişi bu sırada ayrılmış | Diğer kişi evden ayrılmış. Seçimini kontrol et. | The other person has left the home. Check your choice. | Yeniden seçer |

## Bütün hikâyeler için
- **G.7** Kullanıcı üyesi olmadığı evin görevlerini ve tamamlamalarını okuyamaz, değiştiremez ve canlı bağlantıdan alamaz. Uygulama arayüzü atlanarak da test edilir.
- **G.8** Kullanılamayan bir işlem sessizce kaybolmaz: görünür kalır, kapalıdır ve nedeni kısaca yazar.

## Kapsam dışı
- Puan, ödül, teşekkür, haftalık hedef, ev sağlığı, gider, bildirim, hazır paketler
- Tek seferlik görev, "iki haftada bir" gibi başka tekrarlar, haftada birden çok gün
- Düştüğü günden önce tamamlama; gün düzenlenerek öne alınabilir
- Geçmiş ekranı, süzme, arama, elle sıralama, görev notu ve saat
- Silinen görevi geri getirme, çevrimdışı tamamlama
- Evin saat dilimini değiştirme

## Açık sorular
Bu spec için yok. Kararlar "CTO kararı" olarak `docs/decisions.md` dosyasındadır.
