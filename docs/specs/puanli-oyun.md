# Puanlı oyun (Sprint 5, birinci bölüm)

Kaynak: `docs/plan.md`, `docs/decisions.md`. İş: #108. Takas ayrı dosyadadır: `docs/specs/gorev-takasi.md`; oyundan sonra yapılır.

**Hedef:** Evdekiler yaptıkları işten puan kazanır, haftalık hedefe birlikte ulaşır ve kendi seçtikleri ödülü açar. Kaçan hafta için ceza yoktur.

Numaralar `docs/specs/katki-ve-butce.md` dosyasından devam eder (H25, G.12, AS-14). E8, E9, E12-E14 ve G.1-G.12 burada da geçerlidir.

**Kararların durumu:** Kurucular kapsamı 2027-01-01'de onayladı. Kurucu kararı yazmayan her kural **CTO kararıdır**; gerekçeleri "CTO kararları" bölümünde ve `docs/decisions.md` dosyasındadır. Plandaki sayılar (5/10/20, +2, günde 2, %80, 24 saat, 0-100) aynen korunur, değişiklik önerilmiyor.

## Bugün ne var

| Bilgi | Durum |
| --- | --- |
| Görevin zorluğu | **Var.** Sprint 2'den beri her görevde zorunludur (kolay, orta, zor); görev formunda seçilir, başta orta gelir. Zorluğu olmayan görev yoktur, kimseden yeniden seçmesi istenmez |
| Tamamlamanın zorluğu | **Yok.** Tamamlama kaydı yapanı ve günü tutar, o günkü zorluğu tutmaz |
| Oyunlaştırma ayarı | Var, evindir, kapalı başlar (H25) |
| Hafta başlangıcı, puan, teşekkür, hedef, ödül | Yok |

## Kavramlar

**Hafta.** Evin saat dilimiyle pazartesi 00:00'da başlar, pazar gecesi biter. Değiştirme ayarı yoktur. Haftayı ve günü sunucu belirler.

**İşin puanı.** Kolay 5, orta 10, zor 20. Tamamlandığı andaki zorluğa göredir.

**Kişinin puanı.** Yaptığı işlerin puanı ve aldığı teşekkürler. Birlikte yapılan iş iki kişiye de tam puan verir.

**Evin haftalık puanı.** O hafta evde yapılan işlerin puanı. Her iş **bir kez** sayılır, birlikte yapılmış olsa da; teşekkür eklenmez. Hedefle yalnızca bu sayı karşılaştırılır.

**Haftanın planı.** Pazartesi 00:00'daki görevlerin o hafta düşen bütün günlerinin puanı. "Gerektiğinde" görevler plana girmez.

## Hikâyeler

### H26. İşten puan kazanma
Evin bir üyesi olarak yaptığım işin puanını görmek istiyorum ki zor işin emeği de görünsün.

- **H26.1** Oyunlaştırma açıkken görev formunda her zorluğun yanında puanı yazar. Tamamlanan satırda kazanılan puan yazar. Bu, H9.6'nın "puan metni görünmez" kuralının oyunlaştırma açık evlerde yerine geçer; kapalı evde H9.6 sürer.
- **H26.2** Puanlama:

| Durum | Yapana | Evin haftalık puanına |
| --- | --- | --- |
| "Ben yaptım" | İşin puanı | İşin puanı |
| "Birlikte yaptık" | İkisine de işin tam puanı | İşin puanı, bir kez |
| Sorumlusu başkası olan iş | Yapana, sorumluya değil | İşin puanı |
| Gecikmiş iş | Tam puan, yapıldığı güne | Yapıldığı haftaya tam puan |
| "Gerektiğinde" görev, aynı gün 1. ve 2. kez | İşin puanı | İşin puanı |
| "Gerektiğinde" görev, aynı gün 3. kez ve sonrası | 0 | 0 |

- **H26.3** "Gerektiğinde" sınırı görev ve gün başınadır; kimin yaptığı fark etmez, iki kişi ayrı ayrı hak kazanmaz. Günün geri alınmamış ilk iki tamamlaması puan alır: ilki geri alınırsa üçüncü puanlı olur. Puansız tamamlama yine kaydedilir ve satırında bugünlük puan sınırının dolduğu yazar.
- **H26.4** Zorluğu sonradan değiştirmek eski tamamlamaların puanını değiştirmez. Görevi silmek kazanılan puanı silmez.
- **H26.5** Geri alma kuralları aynı kalır (H12): 24 saat içinde, iki üye de yapabilir. Geri alınınca işin puanı yapan herkesten, evin puanından ve varsa teşekkürden birlikte kalkar. Kimsenin puanı 0'ın altına inmez.
- **H26.6** Yinelenen istek ve aynı anda tamamlama ikinci puan vermez (H11.5, H11.7).
- **H26.7** Güncellemeden önceki tamamlamalar, görevin güncelleme günündeki zorluğuyla puanlanır; silinmiş görevde son zorluk kullanılır. Böylece yarış ay ortasında eksik başlamaz. Bu kayıtlar için teşekkür ya da geçmiş hafta hedefi oluşmaz.

### H27. Puanlı yarış
Evin bir üyesi olarak ayın yarışını puanla görmek istiyorum ki kısa işle uzun iş aynı sayılmasın.

- **H27.1** "Ayın özeti"ndeki yarış iş sayısı yerine **puana göre** sıralanır. Her kişinin adının yanında puanı, altında iş sayısı yazar. İkinci bir yarış yoktur.
- **H27.2** Yarışın ne zaman görüneceği, ortak görünüm, ayrılan kişi, eşitlik ve dil kuralları H23 ile aynıdır; "önde" ve "berabere" puana göre belirlenir. İş sayıları farklı ama puanlar eşitse berabere yazar.
- **H27.3** İş tamamlandığı ayda, teşekkür ait olduğu işin ayında sayılır.
- **H27.4** Ortak görünümde yalnızca evin iş sayısı yazar, puan yazmaz. Bu görünümde sunucu kişi kişi puanı da döndürmez (H23.2).

Örnek: Ayşe 10 kolay işi tek başına yaptı (50), 2 teşekkür aldı (4). Barış 3 zor işi tek başına yaptı (60). Bir orta işi birlikte yaptılar (10'ar). Barış 70 puan, 4 iş; Ayşe 64 puan, 11 iş. Evin toplamı 14 iş.

### H28. Teşekkür
Evin bir üyesi olarak eşimin yaptığı işe teşekkür etmek istiyorum ki fark ettiğimi bilsin.

- **H28.1** Diğer kişinin tek başına yaptığı işe, tamamlandığı satırdan tek dokunuşla teşekkür edilir. Kendi işine ve birlikte yapılan işe teşekkür seçeneği görünmez. "Bugün" zaten açıkken gelen tamamlamada satırlar kaymasın diye seçenek, liste yeniden kurulunca çıkar; uygulama öne gelince, kişi ekrana dokunmadıysa ilk güncel veriyle birlikte görünür (CTO kararı).
- **H28.2** Her tamamlamaya en çok bir teşekkür edilir ve yapana 2 puan ekler. Sunucu ikinci teşekkürü saymaz. Günlük puan sınırını aşmış işe de teşekkür edilir, ama iş puansız kaldıkça 2 puan eklenmez; iş sonradan puanlı olursa (H26.3) teşekkürün 2 puanı da sayılır.
- **H28.3** Teşekkür, tamamlamadan sonraki 24 saat içinde edilir; geri almayla aynı yerlerden ulaşılır (H12.1). Süreyi sunucu denetler. Süre geçince düğme gizlenir; bu, G.8'in istisnasıdır (CTO kararı), çünkü kapalı düğme satırları kalabalıklaştırır ve teşekkür edilmediğini hatırlatırdı.
- **H28.4** Teşekkür iki telefonda da satırda görünür. Geri alınamaz; iş geri alınırsa teşekkür ve 2 puanı da kalkar.
- **H28.5** Teşekkür edilmemesi hiçbir yerde yazmaz ve hatırlatılmaz. Telefon bildirimi yapım sırasındaki 7. adımda gelir.

### H29. Haftalık hedef
Evin bir üyesi olarak haftanın ortak hedefini görmek istiyorum ki aynı takımda olalım.

- **H29.1** Hedef, haftanın planının %80'idir. Bütün puanlar 5'in katı olduğu için sonuç hep tam sayıdır; yuvarlama gerekmez.

  Örnek: her gün kolay (7 × 5 = 35), haftada bir orta (10), haftada bir zor (20), günü bu haftaya düşmeyen aylık görev (0). Plan 65, hedef 52.
- **H29.2** "Bugün"den evin haftalık puanı, hedef ve kalan gün görünür. Kişi kişi pay, kimin ne kadar eklediği ve geçen haftayla fark yazmaz.
- **H29.3** Hafta içindeki değişiklik **hedefi yükseltmez**:

| Hafta içinde | Hedef | Kazanılan puan |
| --- | --- | --- |
| Görev eklenir | Değişmez; görev plana gelecek pazartesi girer | Yapılırsa evin puanına eklenir |
| Görev silinir | Görevin **kalan günleri** plandan düşer, hedef yeniden hesaplanır | Kalır |
| Tekrarı ya da günü değişir | Silinmiş gibi kalan günleri düşer; yeni günler bu hafta plana girmez | Yapılırsa eklenir |
| Zorluğu düşer | Kalan günler yeni puanla sayılır, hedef iner | Yeni işler yeni puanla |
| Zorluğu artar | Değişmez | Yeni işler yeni puanla |
| Başlığı ya da sorumlusu değişir | Değişmez | Değişmez |

  Kalan günler: bugün ve sonrasındaki yapılmamış günler ile bu hafta düşüp hâlâ "gecikti" olarak bekleyen gün. Günlük görevin geçmiş, yapılmamış günleri beklemediği için planda kalır. Geri alınan gün görevin yeni hâliyle sayılır; görev bu arada değiştiyse hedef o anda da inebilir (CTO kararı).

  Örnek: salı günkü zor iş yapılmadı ve perşembe silindi. Plandan 20, hedeften 16 düşer.
- **H29.4** Geçen haftadan gecikmiş iş ve "gerektiğinde" işler planda olmasa da evin puanına eklenir; kaçan bir işin yerini tutabilir.
- **H29.5** Evin puanı hedefe eşit olunca ya da geçince hedefe ulaşılmıştır. Silme yüzünden hedefin inmesiyle de ulaşılabilir. Ulaşılan hedef görev değişikliğiyle kaybolmaz; yalnızca aynı hafta içindeki geri alma puanı hedefin altına düşürürse yeniden "sürüyor" olur. Planı 0'a inmiş haftada H29.7 geçerlidir.
- **H29.6** Pazartesi 00:00'da haftanın sonucu kesinleşir. Sonradan yapılan geri alma kişinin ve ayın puanını düzeltir, biten haftanın sonucunu ve ödülünü değiştirmez. **Bilinen risk:** pazar yapılan iş pazartesi geri alınıp yeniden yapılırsa iki haftanın da ev puanına girebilir. Kişinin puanı yine bir kez sayılır.
- **H29.7** Pazartesi planı 0 ise (görev yok, yalnızca "gerektiğinde" var ya da bu haftaya gün düşmüyor) o hafta hedef yoktur. "0 / 0", yüzde ya da "hedefe ulaştınız" yazmaz; puan kazanılır, yeni hedefin pazartesi başlayacağı yalnızca gelecek haftanın planı, şu anki görevlere göre 0'dan büyükse yazar. Değilse (ör. yalnızca günü düşmeyen aylık görev) bu hafta hedef olmadığı, tekrarlı görev yoksa hedefin tekrarlı görevlerden oluştuğu yazar. H29.8'deki cümle de bu koşula bağlıdır. Silmelerle plan 0'a inerse aynı kural geçerlidir; önceden ulaşılmış hedef kalır. Evin o hafta puanı kaldığı sürece ulaşılmış sayılır; geri almayla puan da 0'a inerse sayılmaz (CTO kararı).
- **H29.8** Hafta ortasında kurulan evde ve bu güncellemenin geldiği haftada ilk hedef sonraki pazartesi başlar; ekran bunu söyler.
- **H29.9** Hedefe ulaşılmadan hafta biterse puan silinmez, hedef büyümez ve kaçırıldığı yazmaz. Yeni hafta 0'dan başlar.
- **H29.10** Tek üyeli evde hedef aynı kuralla çalışır; metin ikinci bir kişi varmış gibi konuşmaz.

### H30. Ödül
Evdekiler olarak haftanın ödülünü birlikte seçmek istiyoruz ki hedefin sonunda keyifli bir şey olsun.

- **H30.1** Ev her hafta en çok bir ödül yazar: 1-50 karakter, başlık kuralları H9.3 ile aynı. Birkaç hazır öneri vardır (ör. film gecesi, uzun kahvaltı, birlikte yürüyüş).
- **H30.2** İki üye de hedefe ulaşılana kadar ödülü yazar, değiştirir ya da siler; onay sorulmaz, son kaydedilen geçerlidir. Ekran ödülün ortak olduğunu ve birlikte konuşmayı önerir.
- **H30.3** Ödülde tutar, fiyat, para birimi, mağaza bağlantısı, satın alma, ödeme ya da transfer alanı **yoktur**. Hazır öneriler para ya da alışveriş içermez. Ödül yalnızca bir hatırlatma metnidir; uygulama bir şey vermez.
- **H30.4** Hedefe ulaşılınca ödül iki telefonda da açılır ve artık değiştirilemez. Aynı hafta geri almayla hedefin altına düşülürse yeniden bekleyen ödül olur; "Yaptık" denmişse öyle kalır.
- **H30.5** Açılan ödül, iki üyeden biri "Yaptık" diyene kadar sonraki haftalarda da görünür. Süresi dolmaz. "Yaptık" onay sorar ve ödülü ekrandan kaldırır.
- **H30.6** Hedefe ulaşılmadan hafta biterse ödül sonraki haftaya olduğu gibi taşınır. Açıldıysa yeni hafta ödülsüz başlar.
- **H30.7** Ödül yazılmadıysa hedef yine çalışır; ulaşılınca yalnızca bu söylenir. Ödül yazmak zorunlu değildir, ulaşılan haftaya sonradan ödül eklenmez.
- **H30.8** Hedefi olmayan haftada da ödül yazılabilir ve taşınır.

### H31. Ev sağlığı
Evin bir üyesi olarak evin genel hâlini tek bakışta görmek istiyorum ki nereden başlayacağımızı bilelim.

- **H31.1** Ev sağlığı, tekrarlı görevlerin puanının ne kadarının **beklemediğidir**: `100 × (beklemeyen görevlerin puanı) / (bütün tekrarlı görevlerin puanı)`. Her görev bir kez ve bugünkü zorluğuyla sayılır. Sonuç aşağı yuvarlanır; 100 yalnızca bekleyen iş yokken görünür.
- **H31.2** Bekleyen iş:

| Tekrar | Ne zaman bekliyor sayılır |
| --- | --- |
| Haftada bir, ayda bir | "Gecikti" olarak göründüğü sürece (H11.1) |
| Her gün | Dün düştüğü hâlde yapılmadıysa ve bugün de henüz yapılmadıysa |
| Gerektiğinde | Hiçbir zaman; hesaba girmez |

- **H31.3** Günü bugün olan iş sağlığı düşürmez. Bekleyen iş yapılınca sağlık hemen eski yerine döner; geçmiş günlerin izi kalmaz. Düşmesi puanı, hedefi ya da ödülü etkilemez.
- **H31.4** Tekrarlı görev yoksa sayı görünmez; 0 ya da 100 yazmaz.
- **H31.5** Düşük değerde kırmızı, uyarı işareti, üzgün yüz, "kötü" gibi söz ya da kişi adı yoktur. Sayının yanında en çok kaç işin beklediği yazar.

Örnek: günlük kolay (5), haftalık orta (10), haftalık zor (20), aylık kolay (5); toplam 40. Yalnızca zor iş gecikmişse sağlık 50'dir. Yapılınca 100 olur.

### H32. Kapalı oyun, ev değişiklikleri ve güncel kalma
Evin bir üyesi olarak oyunu kapatabilmek ve iki telefonda aynı bilgiyi görmek istiyorum ki uygulama evimize uysun.

- **H32.1** Oyunlaştırma kapalıyken:

| Parça | Ekranda | Arkada |
| --- | --- | --- |
| Puan | Hiçbir yerde yazmaz | İşler ve zorlukları kaydedilir |
| Yarış | Yalnızca evin ortak iş sayısı (H23) | Kişi kişi sayı ve puan telefona inmez |
| Teşekkür | Görünmez, edilemez | Eskileri durur |
| Haftalık hedef | Görünmez | Plan izlenir, sonuç üretilmez |
| Ödül | Görünmez | Bekleyen ve açılmış ödül durur; yenisi açılmaz |
| Ev sağlığı | Görünmez | Saklanmaz |
| Görev takası | **Kullanılır** (`gorev-takasi.md`, H33.8) | Aynı |

- **H32.2** Kapalı dönemde yapılan işler puanını korur ve yeniden açılınca o günlerin ayında görünür (H25.4 ile aynı ilke). Ayarın yanında bu kısaca yazar.
- **H32.3** Hafta ortasında açılırsa o haftanın pazartesiden beri yapılan işleri sayılır; hedefe zaten ulaşılmışsa ödül o anda açılır. Hafta biterken oyun kapalıysa o haftanın sonucu oluşmaz ve bekleyen ödül taşınır.
- **H32.4** Biri ayrılınca evin haftalık puanı, hedef ve ev sağlığı değişmez; ayrılanın kişi puanı görünmez (H23.6). Kalan kişi hedefi kaçırırsa kaybı olmaz.
- **H32.5** Biri ayrılınca ya da hesabını silince bekleyen ve açılmış ödül metinleri silinir; evde ödül varsa ayrılma onayı bunu söyler. Sonradan katılan kişi eski ödülleri görmez.
- **H32.6** Eve katılan ya da dönen kişi süren haftanın ortak puanını ve hedefini görür; hedef değişmez. Ay yarışı H23.1'e uyar.
- **H32.7** Ev silinince puan, teşekkür, hedef ve ödül de silinir. Üyesi olunmayan evin oyun bilgisi okunamaz ve değiştirilemez; arayüz atlanarak da test edilir.
- **H32.8** Tamamlama, geri alma, teşekkür, hedef, ödül ve ayar değişikliği, iki telefonda da uygulama açık ve bağlantı varken 5 saniye içinde görünür. Haber kaçarsa H24.2 geçerlidir. Tek istisna (CTO kararı): "Bugün" açıkken oyunlaştırma açılırsa şerit ve puanlar liste yeniden kurulunca gelir, çünkü kayan satır yanlış işi tamamlatabilir; kapatılınca hemen kalkar. Hafta ve gün değişince ekran kendiliğinden yeni haftaya geçer.
- **H32.9** Yüklenirken ya da hata varken 0 puan, 0 sağlık ya da "hedef yok" görünmez (H24.4). İstek başarısızsa E8 ya da E9 ve yeniden deneme çıkar; çevrimdışı işlem saklanmaz. Yinelenen ödül ya da "Yaptık" isteği eşin sonraki değişikliğini ezmez.
- **H32.10** Metinler Türkçe ve İngilizcede 0, 1 ve daha büyük sayılarda doğru okunur. Puan, hedef ve sağlık yalnızca renkle ya da çubukla anlatılmaz, sayı olarak da yazar ve ekran okuyucuda anlaşılır.

## Bütün hikâyeler için
- **G.13** Puan, teşekkür, hedef, ödül metni ve ev sağlığı hata takibine, kullanım analitiğine ya da uygulama günlüğüne yazılmaz.

## CTO kararları

| Karar | Gerekçe |
| --- | --- |
| Hedefte her iş bir kez sayılır, teşekkür sayılmaz | Birlikte yapılan iş iki kez sayılsaydı her işi "birlikte" işaretlemek hedefi yarı emekle doldururdu |
| Yarış puana geçer, iş sayısı yanında kalır | Plan "puanlı yarış"ı Sprint 5'e yazıyor; iki ayrı yarış kafa karıştırır. Teşekkür de kişinin puanındadır |
| Hedef pazartesi belirlenir, hafta içinde yalnızca inebilir | Görev ekleyen kişi evi hedeften uzaklaştırmaz, silinen iş hedefi ulaşılmaz yapmaz. Bilinen risk: görev silerek hedef düşürülebilir; oyun iki kişinin güvenine dayanır |
| Hafta pazartesi başlar, ayarı yok | Plandaki "hafta başlangıcı" seçimi şimdi bir ayar ekranı ister; ihtiyaç görülürse eklenir |
| Kapalı dönemin işleri de puanlanır, eski kayıtlar doldurulur | Açıp kapatmak kayıt kaybettirmez (H25.4). Bilinen risk: eski işlerin zorluğu sonradan değiştirilmiş olabilir |
| Geri alma iki üyeye de açık kalır | #27'deki "puan gelince yeniden bakılır" notuna yanıt: liste ortaktır, yanlış kayıt hemen düzelmelidir |
| Ev sağlığı geçmişi değil, şu an bekleyen işi ölçer | Kaçan gün sonradan düzeltilemezdi ve ceza gibi kalırdı; böyle her düşüş yapılacak bir işle geri gelir |
| Ayrılmada ödül metni silinir | Ödül o iki kişinindir, özel bir metin olabilir |

## Veri: ne gerekiyor
Yeni sunucu işleri: tamamlamanın o günkü zorluğu (eski kayıtlar doldurulur), teşekkür, haftanın pazartesi planı, ödül; kişi ve ev puanının, hedefin ve sağlığın okunması. Pazartesi planı, oyun kapalıyken ve kimse uygulamayı açmadan görev değişse de doğru olmalıdır. Migration ister, kurucu merge eder. Nasıl saklanacağı backend işinde kararlaştırılır.

## Kapsam dışı
- Bildirimler (7. adım), hazır paketler ve kurulumda ilk ödül (6. adım)
- Rozet, seri, seviye, geçmiş haftalar ve ödül geçmişi ekranı, haftalık kişi yarışı
- Eksi puan, ceza, puanla bir şey satın alma, puanın paraya ya da bölüşüme etkisi
- Puan sayılarını, hedef oranını ya da hafta başlangıcını değiştirme ayarı; kişiye özel oyun ayarı

## Açık sorular
Yok. AS-15 ve AS-16 yanıtlandı: `docs/specs/gorev-takasi.md`.
