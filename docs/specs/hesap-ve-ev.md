# Hesap ve ev (Sprint 1)

Kaynak: `docs/plan.md`, `docs/decisions.md`. İş: #1. Bu spec'i kullanan işler: #4, #5, #6, #7, #8, #9.

**Hedef:** İki kişi kendi telefonunda hesap açar, biri ev kurar, diğeri davet koduyla katılır ve ikisi de aynı evi görür.

Kriter numaraları (ör. `H4.2`) issue, PR ve testlerde kullanılır. `(AS-n)` işareti, kriterin bir açık soruya bağlı olduğunu gösterir; karar gelene kadar o kısım kesin değildir.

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
- **H1.4** Kayıtlı bir e-postayla ikinci hesap açılmaz; E1 mesajı ve giriş ekranına geçiş görünür.
- **H1.5** Üyelerin birbirini tanıyacağı ad alınır. (AS-2)

### H2. Giriş
Hesabı olan bir kullanıcı olarak giriş yapmak istiyorum ki evime ulaşayım.

- **H2.1** Doğru e-posta ve şifreyle giriş yapılır; evi olan ev ekranını, olmayan akışın 2. adımını görür.
- **H2.2** Yanlış şifre ve kayıtlı olmayan e-posta aynı mesajı verir (E2); hangisinin yanlış olduğu söylenmez.
- **H2.3** Hatalı denemeden sonra yazılan e-posta silinmez.
- **H2.4** Uygulama tamamen kapatılıp açılınca oturum korunur.

### H3. Çıkış
Oturumu açık bir kullanıcı olarak çıkış yapmak istiyorum ki telefonumu kullanan başkası evimi görmesin.

- **H3.1** Çıkış, hem evi olan hem de evi olmayan kullanıcı için erişilebilirdir.
- **H3.2** Çıkıştan sonra giriş ekranı açılır; geri hareketiyle ya da uygulamayı yeniden açarak ev verisine dönülemez.
- **H3.3** Aynı telefonda başka hesapla girilince önceki hesabın verisi görünmez.
- **H3.4** Çıkış üyeliği değiştirmez; yeniden girince aynı ev görünür.

### H4. Ev kurma
Evi olmayan bir kullanıcı olarak ev kurmak istiyorum ki eşimi ya da ev arkadaşımı davet edeyim.

- **H4.1** Ev adı ve ev tipi (çift, aile, ev arkadaşı) zorunludur; biri eksikse ev kurulmaz ve eksik alan belirtilir.
- **H4.2** Yalnızca boşluktan oluşan ev adı kabul edilmez.
- **H4.3** Ev kurulunca kuran kişi üye olur, davet kodu oluşur ve ev ekranında ev adı, ev tipi, tek üye ve kod görünür.
- **H4.4** Düğmeye art arda basmak ya da isteği yinelemek ikinci bir ev oluşturmaz.
- **H4.5** Zaten evi olan kullanıcının ev kurma isteğini sunucu reddeder (E6).

### H5. Kodu paylaşma ve yenileme
Evde tek üye olan bir kullanıcı olarak davet kodunu paylaşmak ve gerekirse yenilemek istiyorum ki yalnızca istediğim kişi katılsın.

- **H5.1** Kod 6 karakterdir ve oluşturulduğu andan itibaren 7 gün geçerlidir. Süreyi sunucu saati belirler.
- **H5.2** Ev ekranında kod ve son geçerlilik zamanı görünür.
- **H5.3** "Paylaş" telefonun paylaşım menüsünü açar; metin kodu içerir ve uygulama dilindedir.
- **H5.4** "Yenile" yeni bir kod ve yeni bir 7 günlük süre verir; eski kod o anda geçersiz olur.
- **H5.5** Süresi dolan kod ev ekranında "süresi doldu" olarak görünür, paylaşılamaz ve yenilenebilir.
- **H5.6** Ev iki kişi olunca kod geçersizdir; ev ekranında kod, paylaşma ve yenileme görünmez. Sunucu da yenileme isteğini reddeder.
- **H5.7** Kodu yalnızca evin üyesi görebilir ve yenileyebilir.

### H6. Kodla katılma
Evi olmayan bir kullanıcı olarak aldığım kodla eve katılmak istiyorum ki aynı evi birlikte kullanalım.

- **H6.1** Geçerli kodla katılan kişi ev ekranında aynı evi ve iki üyeyi görür.
- **H6.2** Büyük/küçük harf farkı ve baştaki ya da sondaki boşluk kodu geçersiz kılmaz.
- **H6.3** 6 karakterden kısa kod gönderilemez.
- **H6.4** Evi kuran kişi, ev ekranını yeniden açınca ikinci üyeyi görür. Ekran açıkken kendiliğinden güncellenmesi AS-6'ya bağlıdır.
- **H6.5** Aynı kodla aynı anda iki kişi katılmaya çalışırsa yalnızca biri katılır, diğeri E5 görür. Evde hiçbir durumda 3 üye olmaz.
- **H6.6** Zaten evi olan kullanıcının katılma isteğini sunucu reddeder (E6); mevcut üyeliği değişmez.
- **H6.7** Art arda yanlış kod denemesi sunucuda sınırlanır; sınırdayken E7 görünür ve doğru kod da kabul edilmez. (AS-3)
- **H6.8** Katılmadan önce, kodu yazan kişiye evin adı ya da üyeleri gösterilmez.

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

- **E.1** Yenilenerek geçersiz olan eski kod E3 verir. Evi dolduran son kod E5 verir.
- **E.2** Hata sonrasında formdaki bilgiler korunur (şifre alanı hariç olabilir) ve teknik hata metni gösterilmez.
- **E.3** Bağlantı yokken uygulama açılırsa oturum kapanmaz; E8 ve yeniden deneme seçeneği görünür.
- **E.4** Yanıt gelmeden bağlantı koparsa yeniden deneme çift kayıt oluşturmaz; işlem sunucuda tamamlandıysa kullanıcı ev ekranına ulaşır.

## Bütün hikâyeler için
- **G.1** Bütün metinler TR ve EN vardır; ekranda çeviri anahtarı görünmez.
- **G.2** İstek sürerken yükleniyor durumu görünür ve düğme ikinci kez çalışmaz.
- **G.3** Kullanıcı üyesi olmadığı evin adını, üyelerini ve kodunu okuyamaz ve değiştiremez; bu, uygulama arayüzü atlanarak yapılan isteklerle de test edilir.
- **G.4** Bir kullanıcı en çok bir evde, bir ev en çok iki üyeli olabilir; iki kuralı da sunucu korur.
- **G.5** Hiçbir ekranda ya da tabloda IBAN, kart, ödeme ya da para transferi alanı yoktur.

## Kapsam dışı
- Apple ve Google ile giriş (sonraki bir sprint)
- E-posta doğrulaması ve bunun için e-posta servisi (yayından önce)
- Hazır görev ve gider paketleri, ilk haftanın ödülü, para modu ve bütçe ayarı
- Görevler, giderler, puanlar ve bildirimler
- 3 ve daha fazla kişilik ev, birden çok evde üyelik, sanal üye
- Bağlantıya dokunarak ya da QR kodla katılma
- Çevrimdışı kullanım

## Açık sorular
Kararı kurucular verir. Öneriler product görüşüdür, karar değildir.

| No | Soru | Seçenekler | Öneri | Etkilediği iş |
| --- | --- | --- | --- | --- |
| AS-1 | En az şifre uzunluğu kaç olsun? | A) 6: kolay, daha zayıf. B) 8: yaygın, biraz daha güçlü. C) 8 ve harf + rakam şartı: kayıtta daha çok hata | B | #4, #7'yi engeller |
| AS-2 | Üyeler ev ekranında nasıl görünsün? | A) Kayıtta zorunlu ad. B) Ev kurarken ya da katılırken ad. C) Ad sorulmaz, e-posta görünür: e-posta diğer üyeye açılır | A | #4, #5, #7, #8'i engeller |
| AS-3 | Yanlış kod denemesi sınırı ne olsun? | A) 15 dakikada 5 deneme. B) Saatte 10 deneme. C) Backend belirler, kurucular onaylar | A | #6'yı engeller |
| AS-4 | Şifre sıfırlama ne zaman gelsin? | A) Sprint 1'de: e-posta servisi kararını öne çeker. B) E-posta servisiyle birlikte, yayından önce. O zamana kadar şifresini unutan test kullanıcısı yeni hesap açar | B | #4, #7: karar gelene kadar "Şifremi unuttum" konmaz; engellemez |
| AS-5 | Evden ayrılma ne zaman ve nasıl olsun? | A) Sprint 1'de. B) Ayrı bir hikâyeyle, giderlerden önce; kalan verinin ne olacağı da orada kararlaştırılır. C) Yayından önce | B | Hiçbirini engellemez. O zamana kadar yanlış eve katılan kişi uygulamadan çıkamaz; #5 modeli buna kapı bırakmalı |
| AS-6 | İkinci kişi katılınca kuranın açık ekranı kendiliğinden güncellensin mi? | A) Evet, gerçek zamanlı: demo daha iyi, ek iş. B) Ekran yeniden açılınca ya da aşağı çekince | B; gerçek zamanlı eşitleme görevlerle gelsin | #8'i engeller, #9'u etkiler |
| AS-7 | Uygulama içinden hesap silme ne zaman gelsin? | A) Sprint 1'de. B) Evden ayrılmayla birlikte. C) Yayın hazırlığında. Mağazalar yayında şart koşuyor | B | Hiçbirini engellemez; #5'te silme davranışı düşünülmeli |
| AS-8 | Uygulama dili nasıl seçilsin? | A) Telefonun dili; Türkçe değilse İngilizce. B) Uygulama içinde seçim. C) İkisi birden | A; seçim ayarlar ekranıyla gelsin | #4, #7'yi engeller |
| AS-9 | Ev adı ve tipi sonradan değiştirilebilsin mi? | A) Sprint 1'de. B) Ayarlar ekranıyla; tip para modunu etkilediği için birlikte ele alınır | B | Hiçbirini engellemez |
