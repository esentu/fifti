# Hesap ve ev (Sprint 1)

Kaynak: `docs/plan.md`, `docs/decisions.md`. İş: #1. Bu spec'i kullanan işler: #4, #5, #6, #7, #8, #9.

**Hedef:** İki kişi kendi telefonunda hesap açar, biri ev kurar, diğeri davet koduyla katılır ve ikisi de aynı evi görür.

Kriter numaraları (ör. `H4.2`) issue, PR ve testlerde kullanılır. İki işaret, kriterin kurucu kararı beklediğini gösterir; karar gelene kadar o kısım kesin değildir:
- `(AS-n)`: cevabı "Açık sorular" tablosunda aranan bir soru.
- `(V-n)`: spec'in yazılabilmesi için varsayılan, "Kurucu onayı bekleyen varsayımlar" tablosundaki bir davranış.

## Akış
1. Oturum yok → giriş ya da kayıt.
2. Oturum var, ev yok → "Ev kur" ya da "Kodla katıl".
3. Oturum var, ev var → ev ekranı.

## Hikâyeler

### H1. Kayıt
Yeni bir kullanıcı olarak e-posta ve şifreyle hesap açmak istiyorum ki evimi kurabileyim ya da eve katılabileyim.

- **H1.1** Geçerli e-posta ve şifreyle hesap açılır. Geliştirme ortamında doğrulama e-postası beklenmeden oturum başlar ve akışın 2. adımı görünür.
- **H1.2** E-posta biçimi geçersizse ya da zorunlu bir alan boşsa istek gönderilmez, hata ilgili alanın altında görünür.
- **H1.3** Şifre en az uzunluk kuralını karşılamıyorsa hesap açılmaz ve kural ekranda yazar. (AS-1)
- **H1.4** Kayıtlı bir e-postayla ikinci hesap açılmaz; E1 mesajı ve giriş ekranına geçiş görünür. Yalnızca e-posta doğrulaması kapalıyken geçerlidir (bkz. Kapsam dışı). (V-5)
- **H1.5** Üyeler ev ekranında birbirini ayırt edebilir; yöntem AS-2'ye bağlıdır. (AS-2)

### H2. Giriş
Hesabı olan bir kullanıcı olarak giriş yapmak istiyorum ki evime ulaşayım.

- **H2.1** Doğru e-posta ve şifreyle giriş yapılır; evi olan ev ekranını, olmayan akışın 2. adımını görür.
- **H2.2** Yanlış şifre ve kayıtlı olmayan e-posta aynı mesajı verir (E2); hangisinin yanlış olduğu söylenmez. (V-1)
- **H2.3** Hatalı denemeden sonra yazılan e-posta silinmez.
- **H2.4** Uygulama tamamen kapatılıp açılınca oturum korunur.

### H3. Çıkış
Oturumu açık bir kullanıcı olarak çıkış yapmak istiyorum ki telefonumu kullanan başkası evimi görmesin.

- **H3.1** Çıkış, hem evi olan hem de evi olmayan kullanıcı için erişilebilirdir.
- **H3.2** Çıkıştan sonra giriş ekranı açılır; geri hareketiyle ya da uygulamayı yeniden açarak ev verisine dönülemez.
- **H3.3** Aynı telefonda başka hesapla girilince önceki hesabın verisi görünmez.
- **H3.4** Çıkış üyeliği değiştirmez; yeniden girince aynı ev görünür.
- **H3.5** Bağlantı yokken de çıkış yapılabilir: oturum bu telefonda kapanır, giriş ekranı açılır ve H3.2 ile H3.3 geçerli olur. (V-9)

### H4. Ev kurma
Evi olmayan bir kullanıcı olarak ev kurmak istiyorum ki eşimi ya da ev arkadaşımı davet edeyim.

- **H4.1** Ev adı ve ev tipi (çift, aile, ev arkadaşı) zorunludur; biri eksikse ev kurulmaz ve eksik alan belirtilir.
- **H4.2** Yalnızca boşluktan oluşan ya da en fazla uzunluğu aşan ev adı kabul edilmez. (AS-11)
- **H4.3** Ev kurulunca kuran kişi üye olur, davet kodu oluşur ve ev ekranında ev adı, ev tipi, tek üye ve kod görünür.
- **H4.4** Düğmeye art arda basmak ya da isteği yinelemek ikinci bir ev oluşturmaz.
- **H4.5** Zaten evi olan kullanıcının ev kurma isteğini sunucu reddeder (E6).

### H5. Kodu paylaşma ve yenileme
Evde tek üye olan bir kullanıcı olarak davet kodunu paylaşmak ve gerekirse yenilemek istiyorum ki yalnızca istediğim kişi katılsın.

- **H5.1** Kod 6 karakterdir ve oluşturulduğu andan itibaren 7 gün geçerlidir. Süreyi sunucu saati belirler. Kullanılan karakterler AS-10'a bağlıdır. (AS-10)
- **H5.2** Ev ekranında kod ve son geçerlilik zamanı görünür.
- **H5.3** "Paylaş" telefonun paylaşım menüsünü açar; metin kodu içerir ve uygulama dilindedir.
- **H5.4** "Yenile" yeni bir kod ve yeni bir 7 günlük süre verir; eski kod o anda geçersiz olur. (V-2)
- **H5.5** Süresi dolan kod ev ekranında "süresi doldu" olarak görünür, paylaşılamaz ve yenilenebilir.
- **H5.6** Ev iki kişi olunca kod geçersizdir; ev ekranında kod, paylaşma ve yenileme görünmez. Sunucu da yenileme isteğini reddeder.
- **H5.7** Kodu yalnızca evin üyesi görebilir ve yenileyebilir.

### H6. Kodla katılma
Evi olmayan bir kullanıcı olarak aldığım kodla eve katılmak istiyorum ki aynı evi birlikte kullanalım.

- **H6.1** Geçerli kodla katılan kişi ev ekranında aynı evi ve iki üyeyi görür.
- **H6.2** Büyük/küçük harf farkı ve baştaki ya da sondaki boşluk kodu geçersiz kılmaz. Harf çevirisi telefonun dil ayarından etkilenmez: Türkçe ayarlı telefonda da `i` harfi `İ` olmaz. (V-3)
- **H6.3** Baştaki ve sondaki boşluklar atıldıktan sonra tam 6 karakter olmayan kod gönderilemez.
- **H6.4** Evi kuran kişi, ev ekranını yeniden açınca ikinci üyeyi görür. Ekran açıkken kendiliğinden güncellenmesi AS-6'ya bağlıdır.
- **H6.5** Aynı kodla aynı anda iki kişi katılmaya çalışırsa yalnızca biri katılır, diğeri E5 görür. Evde hiçbir durumda 3 üye olmaz.
- **H6.6** Zaten evi olan kullanıcının katılma isteğini sunucu reddeder (E6); mevcut üyeliği değişmez.
- **H6.7** Art arda yanlış kod denemesi sunucuda sınırlanır; sınırdayken E7 görünür ve doğru kod da kabul edilmez. (AS-3, V-7)
- **H6.8** Katılmadan önce, kodu yazan kişiye evin adı ya da üyeleri gösterilmez. (V-4)

## Hata durumları
Metinler anlamı belirler; son yazımı designer #4'te TR ve EN olarak kesinleştirir.

| No | Durum | TR | EN | Kullanıcı ne yapabilir |
| --- | --- | --- | --- | --- |
| E1 | Kayıtlı e-posta | Bu e-postayla bir hesap var. Giriş yapabilirsin. | An account with this email already exists. You can sign in. | Girişe geçer |
| E2 | Yanlış e-posta ya da şifre | E-posta ya da şifre yanlış. | Incorrect email or password. | Yeniden dener |
| E3 | Yanlış kod | Bu kod geçerli değil. Kodu kontrol edip yeniden dene. | This code isn't valid. Check it and try again. | Kodu düzeltir |
| E4 | Süresi dolmuş kod | Bu kodun süresi dolmuş. Evdeki kişiden yeni kod iste. | This code has expired. Ask your housemate for a new one. | Yeni kod ister |
| E5 | Dolu ev | Bu evde zaten iki kişi var. | This home already has two people. | Başka kod girer ya da ev kurar |
| E6 | Zaten evi olan kullanıcı | Zaten bir evdesin. | You're already in a home. | Ev ekranına gider |
| E7 | Çok fazla deneme | Çok fazla deneme yaptın. Biraz sonra yeniden dene. | Too many attempts. Try again later. | Bekler |
| E8 | Bağlantı yok | İnternet bağlantısı yok. Bağlanıp yeniden dene. | No internet connection. Connect and try again. | Yeniden dener |
| E9 | Beklenmeyen hata | Bir sorun oluştu. Yeniden dene. | Something went wrong. Try again. | Yeniden dener |

- **E.1** Yenilenerek geçersiz olan eski kod E3 verir. Evi dolduran son kod E5 verir. Kodu yazan kişi böylece sürenin dolduğunu ya da evin dolu olduğunu öğrenir. (V-6)
- **E.2** Hata sonrasında formdaki bilgiler korunur (şifre alanı hariç olabilir) ve teknik hata metni gösterilmez.
- **E.3** Bağlantı yokken uygulama açılırsa oturum kapanmaz; E8 ve yeniden deneme seçeneği görünür.
- **E.4** Yanıt gelmeden bağlantı koparsa yeniden deneme çift kayıt oluşturmaz; işlem sunucuda tamamlandıysa yinelenen kurma ya da katılma isteğinde kullanıcı hata görmeden kendi ev ekranına gider. Katılan kişi kendi evi için E5 görmez.
- **E.5** Katılmada birden çok hata aynı anda geçerliyse yalnızca ilk sıradaki döner: E6 → E7 → E3 → E5 → E4. Örnek: evi dolduran kodun süresi de geçmişse E5 döner. (V-8)

## Bütün hikâyeler için
- **G.1** Bütün metinler TR ve EN vardır; ekranda çeviri anahtarı görünmez.
- **G.2** İstek sürerken yükleniyor durumu görünür ve düğme ikinci kez çalışmaz.
- **G.3** Kullanıcı üyesi olmadığı evin adını, üyelerini ve kodunu okuyamaz ve değiştiremez; bu, uygulama arayüzü atlanarak yapılan isteklerle de test edilir.
- **G.4** Bir kullanıcı en çok bir evde, bir ev en çok iki üyeli olabilir; iki kuralı da sunucu korur.
- **G.5** Hiçbir ekranda ya da tabloda IBAN, kart, ödeme ya da para transferi alanı yoktur.

## Kapsam dışı
- Apple ve Google ile giriş (sonraki bir sprint)
- E-posta doğrulaması ve bunun için e-posta servisi (yayından önce). Doğrulama açılınca Supabase kayıtlı e-posta için hata döndürmez, E1 bu hâliyle gösterilemez; H1.1, H1.4 ve E1 o zaman yeniden ele alınır
- Hazır görev ve gider paketleri, ilk haftanın ödülü, para modu ve bütçe ayarı
- Görevler, giderler, puanlar ve bildirimler
- 3 ve daha fazla kişilik ev, birden çok evde üyelik, sanal üye
- Bağlantıya dokunarak ya da QR kodla katılma
- Çevrimdışı kullanım

## Kurucu onayı bekleyen varsayımlar
Bunlar karar değildir ve bu spec'in merge edilmesi onay sayılmaz. Onaylananlar `docs/decisions.md` dosyasına yazılır, değişenler burada düzeltilir.

| No | Kriter | Varsayılan davranış | Gerekçe | Alternatif |
| --- | --- | --- | --- | --- |
| V-1 | H2.2, E2 | Yanlış şifre ve kayıtsız e-posta aynı mesajı verir | Kimin hesabı olduğu girişten öğrenilemez | Ayrı mesaj: daha yardımcı, ama hesabın varlığını açar |
| V-2 | H5.4, E.1 | Kod yenilenince eski kod hemen geçersiz olur | Sızan kod yenilemeyle kapatılabilir | Eski kod kendi süresi dolana kadar çalışır |
| V-3 | H6.2 | Büyük/küçük harf ve kenar boşluğu fark etmez | Kod elle yazılıyor, hata azalır | Kod birebir aynı yazılmalı |
| V-4 | H6.8 | Katılmadan önce ev adı ve üyeler gösterilmez | Kodu tahmin eden biri evi göremez | Onay adımında ev adı gösterilir: yanlış eve katılma azalır, ama bilgi açılır |
| V-5 | H1.4, E1 | Kayıtta e-postanın kayıtlı olduğu söylenir | Kullanıcı girişe yönlenir | Genel mesaj. V-1'in girişte gizlediği bilgi kayıtta açılmış oluyor; ikisi birlikte değerlendirilmeli |
| V-6 | E.1, E4, E5 | Kodu yazan kişi sürenin dolduğunu ya da evin dolu olduğunu öğrenir | Ne yapacağını bilir | Üç durumda da E3: daha az bilgi açar, kullanıcı nedeni anlamaz |
| V-7 | H6.7, E7 | Deneme sınırındayken doğru kod da reddedilir | Aksi hâlde sınır tahmini durdurmaz | Doğru kod kabul edilir: sınır etkisiz kalır |
| V-8 | E.5 | Hata sırası E6 → E7 → E3 → E5 → E4 | Kendi evi olan kişi önce onu görür; testler tek sonuç bekler | Başka bir sıra |
| V-9 | H3.5 | Bağlantı yokken çıkış bu telefonda tamamlanır | Telefon başkasına verilebilir | Çıkış için bağlantı istenir |

## Açık sorular
Kararı kurucular verir. Öneriler product görüşüdür, karar değildir.

| No | Soru | Seçenekler | Öneri | Etkilediği iş |
| --- | --- | --- | --- | --- |
| AS-1 | En az şifre uzunluğu kaç olsun? | A) 6: kolay, daha zayıf. B) 8: yaygın, biraz daha güçlü. C) 8 ve harf + rakam şartı: kayıtta daha çok hata | B | #4, #7'yi engeller |
| AS-2 | Üyeler ev ekranında nasıl görünsün? | A) Kayıtta zorunlu ad. B) Ev kurarken ya da katılırken ad. C) Ad sorulmaz, e-posta görünür: e-posta diğer üyeye açılır | A | #4, #5, #7, #8'i engeller |
| AS-3 | Yanlış kod denemesi sınırı ne olsun? | A) 15 dakikada 5 deneme. B) Saatte 10 deneme. C) Backend belirler, kurucular onaylar. **Sayım neye göre:** hesap, IP ya da ikisi birden. Yalnızca hesap başına sınır yeni hesap açarak aşılabilir; yalnızca IP başına sınır aynı ağdaki başkalarını da etkiler. **Sayılan hatalar:** yalnızca E3 ya da E3, E4 ve E5 | A; ikisi birden; E3, E4 ve E5 | #6'yı engeller |
| AS-4 | Şifre sıfırlama ne zaman gelsin? | A) Sprint 1'de: e-posta servisi kararını öne çeker. B) E-posta servisiyle birlikte, yayından önce. O zamana kadar şifresini unutan test kullanıcısı yeni hesap açar | B | #4, #7: karar gelene kadar "Şifremi unuttum" konmaz; engellemez |
| AS-5 | Evden ayrılma ne zaman ve nasıl olsun? | A) Sprint 1'de. B) Ayrı bir hikâyeyle, giderlerden önce; kalan verinin ne olacağı da orada kararlaştırılır. C) Yayından önce. **Ara seçenek (dev-lead'in önerisi, B ya da C ile birlikte seçilebilir):** tek üyeli evin sahibi Sprint 1'de evini silebilsin | B. Ara seçenek kuruculara ayrıca soruluyor | Ara seçenek #4, #5, #6 ve #8'in kapsamını büyütür; bu işler başlamadan cevaplanmalı. Çözüm olmazsa: iki eş de ayrı ev kurarsa evler birleşemez ve biri diğerine katılamaz (E6). Yanlış eve katılan kişi çıkamaz ve evin ikinci yeri dolu kalır; ara seçenek bu ikinci durumu çözmez |
| AS-6 | İkinci kişi katılınca kuranın açık ekranı kendiliğinden güncellensin mi? | A) Evet, gerçek zamanlı: demo daha iyi, ek iş. B) Ekran yeniden açılınca ya da aşağı çekince | B; gerçek zamanlı eşitleme görevlerle gelsin | #8'i engeller, #9'u etkiler |
| AS-7 | Uygulama içinden hesap silme ne zaman gelsin? | A) Sprint 1'de. B) Evden ayrılmayla birlikte. C) Yayın hazırlığında. Mağazalar yayında şart koşuyor | B | Hiçbirini engellemez; #5'te silme davranışı düşünülmeli |
| AS-8 | Uygulama dili nasıl seçilsin? | A) Telefonun dili; Türkçe değilse İngilizce. B) Uygulama içinde seçim. C) İkisi birden | A; seçim ayarlar ekranıyla gelsin | #4, #7'yi engeller |
| AS-9 | Ev adı ve tipi sonradan değiştirilebilsin mi? | A) Sprint 1'de. B) Ayarlar ekranıyla; tip para modunu etkilediği için birlikte ele alınır | B | Hiçbirini engellemez |
| AS-10 | Davet kodunda hangi karakterler olsun? | A) Büyük harf ve rakam; I, O, 0 ve 1 hariç: karışan karakter yok. B) Bütün büyük harfler ve rakamlar: O/0 ve I/1 karışabilir. C) Yalnızca rakam: kolay yazılır, tahmini çok daha kolay | A (İngiliz alfabesinin harfleri; Ç, Ğ, İ, Ö, Ş, Ü yok) | #6'yı engeller; #4 ve #8'i etkiler |
| AS-11 | Ev adı ve üye adı en fazla kaç karakter olsun? | A) Ev 30, üye 20. B) İkisi de 50: uzun adlar kesilmeden ekrana sığmayabilir. Üye adı yalnızca AS-2'de A ya da B seçilirse gerekir | A | #4, #5, #7, #8'i engeller; #9'u etkiler |
