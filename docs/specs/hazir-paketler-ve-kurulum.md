# Hazır paketler ve iki dakikalık kurulum (Sprint 6)

Kaynak: `docs/plan.md` ("Kurulum" ve "Pack"), `CLAUDE.md` yapım sırası 6. adım, `docs/decisions.md`. İş: #145.

**Hedef:** Evi kuran kişi iki dakika içinde dolu bir görev listesi görür ve davet kodunu paylaşabilir.

Numaralar `docs/specs/gorev-takasi.md` dosyasından devam eder (H35, E18, G.14, AS-16). E8, E9, E14 ve G.1-G.14 burada da geçerlidir.

**Kararların durumu:** Kapsam kurucu onayını bekliyor. "Açık sorular"daki üç konu kurucunundur; öbür kurallar **ürün önerisidir** ve gerekçeleri "Küçük kararlar" bölümündedir. AS-17 - AS-19'a bağlı kriterler önerilen seçeneğe göre yazıldı ve yanlarında belirtildi.

**Önceki spec'lerde değişenler:** Evi kuran kişide, kurduğu telefonda "Bugün"den önce kurulum açılır (H8.1). "Bugün" ve "Görevler"in boş hâlinde hazır görevler de önerilir (H10.1, H11.8).

## Bugün ne var

| Bilgi | Durum |
| --- | --- |
| Ev kurma | Ad ve ev tipi sorulur, sonra boş "Bugün" açılır |
| Görev ekleme | Formla, tek tek. Yedi görev için form yedi kez doldurulur |
| Toplu ekleme, hazır paket | Yok |
| Davet kodu | Ev kurulunca hazırdır; "Ev" sekmesinden paylaşılır |
| Oyunlaştırma | Kapalı başlar (AS-14); "Fifti ayarları"ndan açılır |
| Tekrarlayan gider | Yok |

## Kavramlar

**Paket.** Uygulamayla gelen, sabit bir görev önerisi listesi. Sunucuda saklanmaz, internetten inmez ve ücretsizdir.

**Hazır görev.** Paketin bir satırı: ad, zorluk, tekrar ve öneri günü. Eklendikten sonra elle eklenmiş görevden farkı yoktur; hangi paketten geldiği tutulmaz.

**Kurulum.** Ev kurulunca bir kez açılan üç ekran: görevleri seç, kim yapacak, eşini çağır.

## Paketler

Günler bir öneridir, eklendikten sonra görev formundan değişir. Puan yazılmaz; mevcut zorluk kuralından gelir (kolay 5, orta 10, zor 20).

**1. Temel ev işleri / Everyday basics** (yeni evde seçili gelir)

| TR | EN | Zorluk | Tekrar | Öneri günü |
| --- | --- | --- | --- | --- |
| Bulaşık | Do the dishes | Kolay | Her gün | - |
| Yemek yapma | Cook dinner | Orta | Her gün | - |
| Çöpü çıkarma | Take out the trash | Kolay | Gerektiğinde | - |
| Çamaşır | Do the laundry | Orta | Haftada bir | Çarşamba |
| Market alışverişi | Grocery shopping | Orta | Haftada bir | Cumartesi |
| Evi süpürme | Vacuum the house | Orta | Haftada bir | Cumartesi |
| Banyo temizliği | Clean the bathroom | Zor | Haftada bir | Pazar |

**2. Düzenli temizlik / Regular cleaning**

| TR | EN | Zorluk | Tekrar | Öneri günü |
| --- | --- | --- | --- | --- |
| Toz alma | Dust the house | Kolay | Haftada bir | Perşembe |
| Ütü | Do the ironing | Orta | Haftada bir | Perşembe |
| Mutfak temizliği | Clean the kitchen | Orta | Haftada bir | Cuma |
| Yerleri silme | Mop the floors | Orta | Haftada bir | Pazar |
| Çarşafları değiştirme | Change the bed sheets | Kolay | Haftada bir | Pazar |
| Buzdolabı temizliği | Clean the fridge | Orta | Ayda bir | Ayın 1'i |
| Camları silme | Clean the windows | Zor | Ayda bir | Ayın 15'i |

**3. Çocuklu ev / Home with kids**

| TR | EN | Zorluk | Tekrar | Öneri günü |
| --- | --- | --- | --- | --- |
| Oyuncakları toplama | Tidy up the toys | Kolay | Her gün | - |
| Çocuğu uykuya hazırlama | Get the kids ready for bed | Kolay | Her gün | - |
| Beslenme hazırlama | Pack the lunch box | Kolay | Gerektiğinde | - |
| Çocuk çamaşırı | Do the kids' laundry | Orta | Haftada bir | Salı |
| Çocuk odasını toplama | Tidy the kids' room | Kolay | Haftada bir | Cuma |

**4. Evcil hayvan ve bitkiler / Pets and plants**

| TR | EN | Zorluk | Tekrar | Öneri günü |
| --- | --- | --- | --- | --- |
| Mama ve su verme | Feed the pet | Kolay | Her gün | - |
| Köpeği gezdirme | Walk the dog | Orta | Her gün | - |
| Kedi kumunu temizleme | Clean the litter box | Kolay | Her gün | - |
| Çiçekleri sulama | Water the plants | Kolay | Haftada bir | Pazartesi |

Toplam 23 görev. "Çöpü çıkarma" ve "Beslenme hazırlama" her gün gerekmeyebilir; uygulamada "iki günde bir" ya da "hafta içi" olmadığı için "gerektiğinde" seçildi. Hepsi seçilse bile bir güne en çok üç haftalık görev düşer.

## Hikâyeler

### H36. Kurulum adımları
Evi yeni kuran biri olarak kısa adımlarla hazır bir liste kurmak istiyorum ki boş ekranla başlamayayım.

- **H36.1** "Ev kur" başarılı olunca, evin kurulduğu telefonda kurulum açılır:

| Adım | Ne yapılır | Atlanınca |
| --- | --- | --- |
| 1. Görevleri seç | Paketlerden görev seçilir (H37) | Görev eklenmez, 3. adım açılır |
| 2. Kim yapacak? | Her görevin sorumlusu seçilir, görevler eklenir (H38) | Görev eklenmez, 3. adım açılır |
| 3. Eşini çağır | Davet kodu görünür ve paylaşılır; oyunlaştırma açılabilir (H36.6, H36.7) | "Bugün" açılır |

- **H36.2** Her adımda kaçıncı adımda olunduğu ve görünür bir atlama seçeneği vardır. Atlamak onay sormaz. Ev zaten kurulmuştur; hiçbir adım evi ya da kodu geri almaz.
- **H36.3** 2. adımdan geri dönülünce 1. adımdaki seçim durur. 1. adımda geri, 3. adımda geri ve "Bugün'e geç" "Bugün"ü açar. Ev kurma formuna dönülmez, görevler eklendikten sonra 1. ve 2. adıma geri dönülmez.
- **H36.4** Görevler yalnızca 2. adımdaki ekleme düğmesiyle yazılır; ondan önce sunucuya hiçbir şey gitmez.
- **H36.5** Yarıda kalınca:

| Ne oldu | Sonuç |
| --- | --- |
| Uygulama arka plana gidip döndü | Aynı adım, aynı seçim |
| Uygulama eklemeden önce kapandı | Açılınca "Bugün" gelir; seçim saklanmaz. Boş liste hazır görevleri önerir (H40.1) |
| Uygulama eklemeden sonra kapandı | Açılınca "Bugün" görevlerle gelir; kod, bugünkü davet kartından açılır |
| Ev başka telefondan silindi ya da kişi evden çıktı | Kurulum kapanır, ev seçimi açılır |

  Kurulum kendiliğinden yeniden açılmaz ve "yarım kaldı" diye hatırlatılmaz.
- **H36.6** 3. adımda davet kodu, son günü ve paylaşma düğmesi görünür; kurallar H5 ile aynıdır, yenileme "Ev" sekmesinde kalır. Eş bu sırada katıldıysa kod yerine katıldığı yazar. Paylaşma menüsünü kapatmak hata değildir ve "Bugün"e geçmeyi engellemez.
- **H36.7** *(AS-17, öneri B)* 3. adımda oyunlaştırmayı açan bir seçenek vardır: **kapalı** gelir, ne değiştireceği bir cümleyle yazar, dokunulmazsa kapalı kalır. Kurallar H25 ile aynıdır. Hata E8 ya da E9 ile yerinde görünür ve "Bugün"e geçmeyi engellemez. Ödül kurulumda sorulmaz.
- **H36.8** Ev kurma isteğinin yanıtı geç gelse, kaybolup yinelense ya da yeni evin haberi yanıttan önce ulaşsa da kurulum kuran telefonda bir kez açılır. Kişinin öbür telefonunda ve kodla katılan kişide açılmaz; onlarda "Bugün" açılır.

### H37. Hazır görev seçme
Evi kuran biri olarak bize uyan görevleri işaretlemek istiyorum ki tek tek yazmayayım.

- **H37.1** Dört paket, yukarıdaki görevlerle ve uygulamanın dilinde görünür. Her satırda ad, tekrar, varsa öneri günü ve zorluk yazar. Puan yalnızca oyunlaştırma açıkken yazar (H26.1).
- **H37.2** Her görev tek dokunuşla seçilir ve çıkarılır. Her pakette hepsini seçme ve hepsini bırakma vardır. Seçilen görev sayısı devam düğmesinde yazar; seçim 0 ise devam kapalıdır ve nedeni yazar (G.8).
- **H37.3** Evde hiç görev yoksa "Temel ev işleri" seçili gelir, öbür paketler seçilmemiştir. Evde görev varsa hiçbir şey seçili gelmez.
- **H37.4** Ev tipi "aile" ise "Çocuklu ev" ikinci sırada durur, yine seçilmemiş gelir. Ev tipinin başka etkisi yoktur.
- **H37.5** Evde aynı adlı görev varsa satırda listede olduğu yazar ve seçilemez. Ad, hazır görevin Türkçe ve İngilizce adlarının ikisiyle de karşılaştırılır; büyük/küçük harf (Türkçe İ/ı dahil) ve kenar boşluğu fark etmez. Silinmiş görev sayılmaz. Aynı adla ikinci görev görev formundan eklenebilir (H9.3).
- **H37.6** Ekran açıkken eş aynı görevi eklerse satır yerinde kalır, seçimi kalkar, sayı güncellenir. 2. adımda da satır yerinde kalır, listede olduğu yazar, sorumlusu seçilemez ve görev eklenecek sayıdan düşer; eklenecek görev kalmazsa ekleme kapanır ve nedeni yazar. Bu kural ekleme düğmesine basılana kadar geçerlidir; sonrası H38.9'dadır.
- **H37.7** Ad, zorluk, tekrar ve gün kurulumda değiştirilmez; ekran bunların sonra "Görevler"den değişeceğini söyler. Paketler elle görev yazma alanı içermez.
- **H37.8** Evin görevleri okunamadıysa seçim yerine E8 ya da E9 ve yeniden deneme görünür. Atlama çalışır.

### H38. Sorumlu seçme ve toplu ekleme
Evi kuran biri olarak kimin ne yapacağını seçip hepsini birden eklemek istiyorum ki liste hemen hazır olsun.

- **H38.1** 2. adımda seçilen her görev "Birlikte" ile gelir ve sorumlusu satırda değiştirilir. Hiçbirine dokunmadan eklenebilir.
- **H38.2** Tek üyeli evde seçenekler kişinin kendisi ve "Birlikte"dir. Ekran, eş katılınca görevlerin ona da verilebileceğini söyler (H9.7 ile aynı ilke). Eş katılınca "Birlikte" görevler ikisinin olur; kendiliğinden eşe görev verilmez.
- **H38.3** Ekran açıkken eş katılırsa adı 5 saniye içinde seçenek olarak gelir, yapılmış seçimler değişmez. Seçilen kişi ayrılırsa ekleme E14 verir, hiçbir görev eklenmez, öbür seçimler durur.
- **H38.4** *(AS-18, öneri B)* Görevler tek istekte eklenir: ya hepsi eklenir ya hiçbiri. Yarım liste oluşmaz. H38.5-H38.10 ve H38.13'teki istek kuralları da bu seçeneğe göre yazıldı; A seçilirse yeniden yazılır.
- **H38.5** Bir istekte en az 1, en çok 30 görev eklenir; sunucu da denetler. Paketlerin toplamı 23 olduğu için ekranda bu sınıra ulaşılmaz. Evin toplam görev sayısına sınır gelmez.
- **H38.6** Sunucu eklerken evde o anda aynı adlı görev olup olmadığına bakar, varsa o görevi atlar ve eskisini değiştirmez. Karşılaştırma gönderilen adladır ve H37.5'teki harf kuralına uyar. Aynı istekte aynı ad iki kez gelirse ilki eklenir, ikincisi atlanır.
- **H38.7** İki kişi aynı anda aynı görevleri eklerse tek takım oluşur; ikinciye ulaşan istekte yalnızca evde olmayanlar eklenir. **Bilinen risk:** iki telefon farklı dildeyse ve istekler aynı anda giderse aynı iş iki dilde eklenebilir; biri silinir.
- **H38.8** Çift dokunuş ya da yanıtı kaybolan isteğin yinelenmesi ikinci takım oluşturmaz ve ilk sonucu döndürür. Arada silinen görev yinelemeyle geri gelmez. Kişi bu arada başka eve geçtiyse görev eklenmez.
- **H38.9** Ekleme düğmesine basılınca gönderilen görevler ve sorumlular **donar**: istek sürerken ve sonucu bilinmezken gelen haber ya da yenilenen liste seçimi, satırları ve sayıyı değiştirmez. Yoksa kaydedilmiş ama yanıtı kaybolmuş ekleme, kişinin kendi görevlerini "listede" gösterip yeniden denemeyi kapatırdı.

| İstek nasıl bitti | Ekranda |
| --- | --- |
| Başarılı | Sonuç yazar, ekran ilerler (H38.10) |
| Reddedildi (ör. E14); hiçbir şey yazılmadı | Donma kalkar, seçim durur, liste güncellenir ve H37.6 yeniden geçerli olur |
| Sonuç bilinmiyor (E8, E9) | Seçim ve sorumlular donmuş hâliyle kalır, yeniden deneme görünür. Kişi isterse kendisi değiştirebilir |

  Çevrimdışı ekleme sonraya saklanmaz.
- **H38.10** Sonuçta kaç görevin eklendiği yazar; atlanan varsa zaten listede olduğu da yazar. Hepsi atlandıysa hata değil bu bilgi görünür. Metinler 0, 1 ve daha büyük sayılarda iki dilde doğru okunur.
- **H38.11** Görev adı, ekleyenin o anki dilinde kaydedilir; dil değişince çevrilmez, çünkü elle yazılan görev de çevrilmez. Eş görevleri aynı adla görür.
- **H38.12** Eklenen görevler eşin açık telefonunda 5 saniye içinde, tek yenilemeyle görünür (H12.5).
- **H38.13** İstek kimliği, bütçe ve ödüldeki kurala uyar: **aynı içerik aynı kimlikle** yinelenir, **değişen içerik** (görev ya da sorumlu) yeni kimlikle gider. Böylece kayıp yanıttan sonra yeni seçilen görev de eklenir. İlk istek kaydedilmişse evde olan görevler atlanır ve değişmez: çıkarılan görev eklenmiş, sorumlusu değiştirilen görev ilk sorumlusuyla kalmış olabilir. İkisi de "Görevler"den düzeltilir.

### H39. Hafta, hedef, sağlık ve takas
Evin bir üyesi olarak topluca görev eklemenin oyunu bozmamasını istiyorum ki sayılara güvenebileyim.

- **H39.1** Hazır görev, elle eklenmiş görevle aynı kurallara uyar. İlk günü eklendiği günden itibaren düşer, geçmişe gecikme oluşmaz ("Başlangıç", `gorevler-ve-bugun.md`).
- **H39.2** Hafta ortasında toplu ekleme:

| Parça | Ne olur |
| --- | --- |
| Bu haftanın hedefi | Değişmez. Yeni evde bu hafta hedef yoktur, ilk hedef sonraki pazartesi başlar (H29.8) |
| Gelecek haftanın planı | Yeni görevler pazartesi girer (H29.3). Pazartesi günü eklenenler de bir sonraki pazartesi girer |
| Bu hafta kazanılan puan | Yeni görev yapılırsa kişinin ve evin puanına eklenir |
| Ev sağlığı | Yeni görev beklemediği için sağlığı düşürmez; sayı yükselebilir |
| Bekleyen takas | Değişmez |
| Yeni görevin takası | Sorumlusu bir kişiyse hemen takas edilebilir; "Birlikte" ve "gerektiğinde" edilemez (H33.2) |

  **Bilinen risk:** hedefi olan evde hafta ortasında çok görev eklenip yapılırsa hedefe kolay ulaşılır. Bu, elle eklemede de böyledir (H29.3); ceza ya da sınır eklenmez.

  Örnek: yalnızca "Temel ev işleri" eklendi. Haftanın planı 7 × 5 + 7 × 10 + 10 + 10 + 10 + 20 = 155, hedef 124 puandır. "Çöpü çıkarma" plana girmez.
- **H39.3** Oyunlaştırma kapalıyken kurulum ve paketler eksiksiz çalışır; puan, hedef, ödül ya da sağlık sözü geçmez. Tek istisna 3. adımdaki seçeneğin kendi açıklamasıdır (H36.7).

### H40. Sonradan açma ve mevcut evler
Evin bir üyesi olarak hazır görevlere sonra da bakmak istiyorum ki atladıysam ya da evimiz değiştiyse ekleyebileyim.

- **H40.1** Hiç görev yokken "Bugün" ve "Görevler" hazır görevleri ana seçenek, elle eklemeyi ikinci seçenek olarak gösterir.
- **H40.2** Görev varken hazır görevler yalnızca "Görevler" ekranından açılır. "Bugün"e ek kart ya da düğme gelmez.
- **H40.3** Buradan 1. ve 2. adımın aynı ekranları, adım sayısı olmadan açılır; 3. adım yoktur. Ekleyince ya da vazgeçince açıldığı sekmeye dönülür ve sonuç orada yazar (H38.10). İki üye de kullanabilir.
- **H40.4** Güncellemeden önce kurulmuş evlerde kurulum, duyuru ya da hatırlatma çıkmaz; görevler değişmez. Yalnızca H40.1 ve H40.2'deki yol görünür.
- **H40.5** Eklenen hazır görevi geri almak için ayrı bir "paketi kaldır" yoktur; görevler tek tek silinir (H10.4).

### H41. İki dakika
Kurucu olarak kurulumun gerçekten kısa olduğunu bilmek istiyorum ki sözümüzü ölçerek verelim.

- **H41.1** Süre elle, kronometreyle ölçülür. **Başlangıç:** ev seçiminde "Ev kur"a dokunma. **Bitiş:** "Bugün"ün eklenen görevlerle görünmesi. Hesap açma ve eşin katılması süreye girmez. Koda sayaç ya da ölçüm eklenmez.
- **H41.2** En kısa yol: ev adını yazıp tipini seçtikten sonra en çok **4 dokunuş** ("Ev kur", devam, ekle, "Bugün'e geç"). qa simülatörde sayar.
- **H41.3** Deneme ölçütü: kurulumu daha önce görmemiş en az 3 kişi, yardım almadan, kendi evine uyan görevleri seçerek kurar. **Üçü de 2 dakikayı geçmezse** ölçüt karşılanır. Kurucular ve qa bu üç kişiye sayılmaz, çünkü tasarımı önceden görür. Üç kişi bulunamazsa sonuç "ölçülemedi" diye yazılır, "karşılandı" denmez.
- **H41.4** Her denemede süre, telefonun dili, eklenen görev sayısı ve duraklanan adım qa işine yazılır; ad ya da kişisel bilgi yazılmaz. 2 dakikayı geçen her deneme için duraklanan adıma issue açılır.

## Bütün hikâyeler için
- **G.15** Hangi paketin ya da görevin seçildiği hata takibine, kullanım analitiğine ya da uygulama günlüğüne yazılmaz; çocuk ya da evcil hayvan bilgisi evin özelidir.
- **G.16** Seçim yalnızca renkle anlatılmaz; satır ekran okuyucuda ad, ayrıntı ve seçili olup olmadığıyla okunur. 320 px genişlikte ve büyük yazıda bütün düğmelere ulaşılır.

## Küçük kararlar

| Karar | Gerekçe |
| --- | --- |
| Paketler uygulamanın içindedir, sunucuda yoktur | Plan da böyle diyor. Paket değişikliği uygulama güncellemesi ister; bu hızda sorun değil |
| Kurulumun yarım kaldığı saklanmaz | Boş liste zaten ne yapılacağını gösteriyor. Saklamak yeni bir alan ve hatırlatma isterdi |
| "Temel ev işleri" seçili gelir | En kısa yol birkaç dokunuş olur; ekleme yine kişinin düğmesiyle yapılır. Bilinen risk: okumadan ekleyen kişi istemediği görevi silmek zorunda kalır |
| Kurulumda yalnızca sorumlu seçilir; ad, gün, tekrar ve zorluk seçilmez | Her satıra form koymak iki dakikayı bozar; hepsi görev formunda var |
| Herkes "Birlikte" ile başlar | Formdaki ön seçimle aynı (H9.2) ve eş yokken de doğru. Bilinen eksik: eş katılınca görevler tek tek paylaştırılır |
| Aynı adlı görev atlanır | Atlama ve iki kişinin aynı anda kurması için tek, basit kural. Elle eklemede aynı ad serbest kalır |
| İkinci kişi kurulum görmez | Evin listesi ortaktır; katılan kişi hazır listeyi görmelidir |
| Yapılmış kurulum için rozet, kutlama ya da puan yok | Puan yapılan işten gelir |

## Veri: ne gerekiyor
Yeni tablo sütunu gerektiren kullanıcı bilgisi yoktur. AS-18'de öneri seçilirse toplu ekleme fonksiyonu ve yineleme denetimi için **bir migration** gerekir ve kurucu merge eder. Görevlere yazan yeni yol önce evi kilitler. Nasıl saklanacağı sunucu işinde kararlaştırılır.

## Kapsam dışı
- Gider paketi (AS-19), kurulumda ödül, bütçe ve para modu
- Kendi paketini oluşturma, paketi eşe ya da başka eve gönderme, internetten paket indirme
- Kurulumda görev düzenleme, toplu sorumlu değiştirme, toplu silme
- "Hafta içi", "iki günde bir" gibi yeni tekrarlar
- Uygulama içi tanıtım turu, kurulum hatırlatması, telefon bildirimi (7. adım)
- Kullanım analitiğiyle süre ölçme; servis seçimi ve maliyeti kurucularındır
- Ücretli ya da Premium paket. Planda Premium sonraya bırakılmıştır; v1'de bütün paketler ücretsizdir

## Açık sorular

Üçünün de parasal maliyeti yoktur.

**AS-17. Kurulumda oyunlaştırma önerilsin mi?** Oyun kapalı başlıyor (AS-14) ve fark edilmemesi bilinen bir risk.

| Seçenek | Artı | Eksi | İş |
| --- | --- | --- | --- |
| A. Sorma | En kısa kurulum | Oyunu çoğu ev bulamayabilir | Yok |
| **B. Son adımda kapalı gelen bir seçenek (öneri)** | Oyun görülür, kararı ev verir; AS-14 bozulmaz | Son ekrana bir satır ekler | Küçük; sunucu hazır |
| C. Ayrı adım: oyun ve ilk ödül | Plandaki "ilk haftanın ödülü" gelir | Dördüncü ekran süreyi uzatır; yeni evde ilk hedef zaten pazartesi başlar | Orta |

**AS-18. Görevler sunucuya nasıl eklensin?**

| Seçenek | Artı | Eksi | İş |
| --- | --- | --- | --- |
| A. Bugünkü fonksiyonu görev başına çağır | Migration yok | Bağlantı koparsa yarım liste; iki kişi aynı anda kurarsa çift görev; eşe görev başına bir haber | Sunucu yok, ekran işi büyür |
| **B. Tek istekte ekleyen yeni fonksiyon (öneri)** | Ya hepsi ya hiçbiri; çift görev sunucuda engellenir; tek haber | Bir migration, kurucu merge eder | Bir küçük sunucu işi |

**AS-19. Gider paketi bu sprintte olsun mu?** Plan kurulumda gider paketini de sayıyor, ama kira ve fatura gibi tekrarlayan giderler henüz yapılmadı.

| Seçenek | Artı | Eksi | İş |
| --- | --- | --- | --- |
| **A. Sonraya bırak, tekrarlayan giderlerle gelsin (öneri)** | Sprint küçük kalır, kurulum kısa olur | Plandan bir parça v1 içinde sonraya kayar | Yok |
| B. Önce tekrarlayan giderleri de yap | Plan eksiksiz olur | Yeni tablo, kurallar ve ekranlar ister; sprint belirgin büyür. Kurulumda tutar sormak süreyi uzatır | Büyük |

## İş sırası

| Sıra | Rol | İş | Kapsam | Bağımlılık |
| --- | --- | --- | --- | --- |
| 1 | design | #146 | Üç adım, hazır görevler ekranı, boş hâller | Kapsam onayı |
| 2 | backend | #147 | Toplu ekleme (AS-18 B seçilirse) | Kapsam onayı; 1 ile birlikte yürüyebilir |
| 3 | frontend | #148 | Hazır görev seçme, sorumlu, toplu ekleme, "Görevler" ve boş hâl | 1, 2 |
| 4 | frontend | #149 | Ev kurduktan sonraki adımlar ve son adım | 3 |
| 5 | qa | #150 | Uçtan uca deneme ve iki dakika ölçümü | 4 |

Her işte dev-lead incelemesi vardır. 2 migration içerir ve kurucu merge eder. Ekran ya da fonksiyon değiştiren işler `docs/akislar.md` dosyasını aynı PR'da günceller.
