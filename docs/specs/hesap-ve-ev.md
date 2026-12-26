# Hesap ve ev (Sprint 1)

Kaynak: `docs/plan.md`, `docs/decisions.md`. İş: #1, #12. Bu spec'i kullanan işler: #4, #5, #6, #7, #8, #9, #13.

**Hedef:** İki kişi kendi telefonunda hesap açar, biri ev kurar, diğeri davet koduyla katılır ve ikisi de aynı evi görür.

**Sprint 2'de değişenler:** H5.6 ve H7.1'in "görünmez" kuralı ile H7.3'ün silme kapsamı `evden-ayrilma.md` (H13), H6.4'ün açık ekran kuralı `gorevler-ve-bugun.md` (H12.5) ile değişti. H7.6'da üye olmayan kişinin silme isteği yine hiçbir şey silmez, ama yanıtı evin durup durmadığını söylemez (#30). Aşağıdaki metin Sprint 1'deki hâlidir.

Kriter numaraları (ör. `H4.2`) issue, PR ve testlerde kullanılır. Kurucu kararlarının tamamı `docs/decisions.md` dosyasındadır (ör. kodun 6 karakter ve 7 gün olması); bu spec'le ilgili 2026-12-26 kararları "Verilen kararlar" tablosunda özetlenir. İkisinde de olmayan ayrıntıları product türetmiştir.

## Akış
1. Oturum yok → giriş ya da kayıt.
2. Oturum var, ev yok → "Ev kur" ya da "Kodla katıl".
3. Oturum var, ev var → ev ekranı.

## Hikâyeler

### H1. Kayıt
Yeni bir kullanıcı olarak e-posta ve şifreyle hesap açmak istiyorum ki evimi kurabileyim ya da eve katılabileyim.

- **H1.1** Geçerli e-posta ve şifreyle hesap açılır. Geliştirme ortamında doğrulama e-postası beklenmeden oturum başlar ve akışın 2. adımı görünür.
- **H1.2** E-posta biçimi geçersizse ya da zorunlu bir alan boşsa istek gönderilmez, hata ilgili alanın altında görünür.
- **H1.3** Şifre en az 8 karakterdir; harf ya da rakam şartı yoktur. Daha kısaysa hesap açılmaz. Kural ekranda yazar. Şifre bir kez yazılır; "Göster" ile görülebilir.
- **H1.4** Kayıtlı bir e-postayla ikinci hesap açılmaz; E1 mesajı ve giriş ekranına geçiş görünür. Yalnızca e-posta doğrulaması kapalıyken geçerlidir (bkz. Sonraya kalanlar).
- **H1.5** Kayıtta ad zorunludur ve en fazla 20 karakterdir; yalnızca boşluktan oluşan ad kabul edilmez. Ad yoksa ya da geçersizse sunucu da hesabı açmaz. Üyeler ev ekranında adlarıyla görünür; e-posta diğer üyeye gösterilmez.

### H2. Giriş
Hesabı olan bir kullanıcı olarak giriş yapmak istiyorum ki evime ulaşayım.

- **H2.1** Doğru e-posta ve şifreyle giriş yapılır; evi olan ev ekranını, olmayan akışın 2. adımını görür.
- **H2.2** Yanlış şifre ve kayıtlı olmayan e-posta aynı mesajı verir (E2); hangisinin yanlış olduğu söylenmez.
- **H2.3** Hatalı denemeden sonra yazılan e-posta silinmez.
- **H2.4** Uygulama tamamen kapatılıp açılınca oturum korunur.

### H3. Çıkış
Oturumu açık bir kullanıcı olarak çıkış yapmak istiyorum ki telefonumu kullanan başkası evimi görmesin.

- **H3.1** Çıkış, hem evi olan hem de evi olmayan kullanıcı için erişilebilirdir ve onay sormaz.
- **H3.2** Çıkıştan sonra giriş ekranı açılır; geri hareketiyle ya da uygulamayı yeniden açarak ev verisine dönülemez.
- **H3.3** Aynı telefonda başka hesapla girilince önceki hesabın verisi görünmez.
- **H3.4** Çıkış üyeliği değiştirmez; yeniden girince aynı ev görünür.
- **H3.5** Bağlantı yokken de çıkış yapılabilir: oturum bu telefonda kapanır, giriş ekranı açılır ve H3.2 ile H3.3 geçerli olur.

### H4. Ev kurma
Evi olmayan bir kullanıcı olarak ev kurmak istiyorum ki eşimi ya da ev arkadaşımı davet edeyim.

- **H4.1** Ev adı ve ev tipi (çift, aile, ev arkadaşı) zorunludur; biri eksikse ev kurulmaz ve eksik alan belirtilir.
- **H4.2** Yalnızca boşluktan oluşan ya da 30 karakteri aşan ev adı kabul edilmez.
- **H4.3** Ev kurulunca kuran kişi üye olur, davet kodu oluşur ve ev ekranında ev adı, ev tipi, tek üye ve kod görünür.
- **H4.4** Düğmeye art arda basmak ya da isteği yinelemek ikinci bir ev oluşturmaz.
- **H4.5** Zaten evi olan kullanıcının ev kurma isteğini sunucu reddeder (E6).

### H5. Kodu paylaşma ve yenileme
Evde tek üye olan bir kullanıcı olarak davet kodunu paylaşmak ve gerekirse yenilemek istiyorum ki yalnızca istediğim kişi katılsın.

- **H5.1** Kod 6 karakterdir ve oluşturulduğu andan itibaren 7 gün geçerlidir. Süreyi sunucu saati belirler. Kod İngiliz alfabesinin büyük harflerinden ve rakamlardan oluşur; I, O, 0 ve 1 kullanılmaz.
- **H5.2** Ev ekranında kod ve son geçerlilik zamanı görünür.
- **H5.3** "Paylaş" telefonun paylaşım menüsünü açar; metin kodu içerir, ev adını içermez ve uygulama dilindedir.
- **H5.4** "Yenile" yeni bir kod ve yeni bir 7 günlük süre verir; eski kod o anda geçersiz olur. Onay sorulmaz.
- **H5.5** Süresi dolan kod ev ekranında "süresi doldu" olarak görünür, paylaşılamaz ve yenilenebilir.
- **H5.6** Ev iki kişi olunca kod geçersizdir; ev ekranında kod, paylaşma ve yenileme görünmez. Sunucu da yenileme isteğini reddeder (E11): yenileme sırasında ikinci kişi katılmışsa yeni kod oluşmaz ve ekran iki üyeli hâle geçer.
- **H5.7** Kodu yalnızca evin üyesi görebilir ve yenileyebilir.

### H6. Kodla katılma
Evi olmayan bir kullanıcı olarak aldığım kodla eve katılmak istiyorum ki aynı evi birlikte kullanalım.

- **H6.1** Geçerli kodla katılan kişi ev ekranında aynı evi ve iki üyeyi görür.
- **H6.2** Büyük/küçük harf farkı ve baştaki ya da sondaki boşluk kodu geçersiz kılmaz. Harf çevirisi telefonun dil ayarından etkilenmez: Türkçe ayarlı telefonda da `i` harfi `İ` olmaz.
- **H6.3** Baştaki ve sondaki boşluklar atıldıktan sonra tam 6 karakter olmayan kod gönderilemez.
- **H6.4** Evi kuran kişi, ev ekranını yeniden açınca ya da aşağı çekip yenileyince ikinci üyeyi görür. Açık ekran kendiliğinden güncellenmez.
- **H6.5** Aynı kodla aynı anda iki kişi katılmaya çalışırsa yalnızca biri katılır, diğeri E5 görür. Evde hiçbir durumda 3 üye olmaz.
- **H6.6** Zaten evi olan kullanıcının katılma isteğini sunucu reddeder (E6); mevcut üyeliği değişmez.
- **H6.7** Yanlış kod denemesi sunucuda 15 dakikada 5 ile sınırlanır; sınır hem hesap hem IP başına sayılır. Sınırdayken E7 görünür ve doğru kod da kabul edilmez. Yanlış deneme olarak E3, E4 ve E5 sayılır.
- **H6.8** Katılmadan önce, kodu yazan kişiye evin adı ya da üyeleri gösterilmez.

### H7. Ev silme
Evde tek üye olan bir kullanıcı olarak evimi silmek istiyorum ki yanlışlıkla kurduğum evden çıkıp başka bir eve katılabileyim ya da yeniden kurabileyim.

Karar, tek üyeli evin onay sorularak silinebilmesi, silmenin geri alınamaması, yinelenen silme, iki üyeli evde seçeneğin görünmemesi, silinen evin kodu ve bu sırada ikinci kişi katılmışsa silinmemesidir. Öbür ayrıntıları product bu kararlardan türetmiştir.

- **H7.1** Evde tek üye olan kişi ev ekranından evini silebilir. Evde iki üye varken silme seçeneği görünmez.
- **H7.2** Silmeden önce onay istenir. Vazgeçilirse ev, üyelik ve kod değişmez.
- **H7.3** Silme tamamlanınca akışın 2. adımı görünür; kişi yeni ev kurabilir ya da kodla katılabilir. Silinen ev yeniden girişte de görünmez. Silme geri alınamaz ve onay adımı bunu söyler.
- **H7.4** Silinen evin davet kodu o anda geçersiz olur; kodu yazan kişi E3 görür.
- **H7.5** Silme ve katılma isteği aynı anda gelirse yalnızca biri başarılı olur:
  - Önce silme işlenirse ev silinir; katılmak isteyen E3 görür ve evi olmaz.
  - Önce katılma işlenirse ev iki üyeyle kalır; silme reddedilir (E10) ve silmek isteyen kişi ev ekranında iki üyeyi görür.
  - Hiçbir durumda silinmiş eve üyelik ya da üyesiz ev kalmaz.
- **H7.6** Evde iki üye varsa silme isteğini sunucu reddeder (E10); ev ve üyelikler değişmez. Var olan bir evin üyesi olmayan kişinin silme isteğini de sunucu reddeder. İkisi de uygulama arayüzü atlanarak test edilir. Ev zaten silinmişse H7.7 geçerlidir.
- **H7.7** Silmenin yanıtı kaybolur ve istek yinelenirse kişi hata görmeden akışın 2. adımına gider. Silme isteği belirli bir evi hedefler; geç gelen bir yineleme, kişinin bu arada kurduğu ya da katıldığı evi silmez ve kişi o evin ekranında kalır.

## Hata durumları
Metinler anlamı belirler; son yazım ve metin anahtarları #4'ün `docs/design/metinler.md` dosyasındadır.

| No | Durum | TR | EN | Kullanıcı ne yapabilir |
| --- | --- | --- | --- | --- |
| E1 | Kayıtlı e-posta | Bu e-postayla bir hesap var. Giriş yapabilirsin. | An account with this email already exists. You can sign in. | Girişe geçer |
| E2 | Yanlış e-posta ya da şifre | E-posta ya da şifre yanlış. | Incorrect email or password. | Yeniden dener |
| E3 | Yanlış kod | Bu kod geçerli değil. Kodu kontrol edip yeniden dene. | This code isn't valid. Check it and try again. | Kodu düzeltir |
| E4 | Süresi dolmuş kod | Bu kodun süresi dolmuş. Evdeki kişiden yeni kod iste. | This code has expired. Ask the person who sent it for a new one. | Yeni kod ister |
| E5 | Dolu ev | Bu evde zaten iki kişi var. | This home already has two people. | Başka kod girer ya da ev kurar |
| E6 | Zaten evi olan kullanıcı | Zaten bir evdesin. | You're already in a home. | Ev ekranına gider; evde tek üyeyse evini silip (H7) katılabilir |
| E7 | Çok fazla deneme: katılmada H6.7; giriş ve kayıtta Supabase Auth'un kendi sınırı (E.6) | Çok fazla deneme oldu. Biraz sonra yeniden dene. | Too many attempts. Try again later. | Bekler |
| E8 | Bağlantı yok | İnternet bağlantısı yok. Bağlanıp yeniden dene. | No internet connection. Connect and try again. | Yeniden dener |
| E9 | Beklenmeyen hata | Bir sorun oluştu. Yeniden dene. | Something went wrong. Try again. | Yeniden dener |
| E10 | Silinmek istenen evde iki üye var | İkinci kişi eve katıldığı için ev silinmedi. | The second person has joined, so the home wasn't deleted. | İki üyeli ev ekranını görür |
| E11 | Kodu yenilenmek istenen evde iki üye var | İkinci kişi eve katılmış. Yeni koda gerek kalmadı. | The second person has joined. You don't need a new code. | İki üyeli ev ekranını görür |

- **E.1** Yenilenerek geçersiz olan eski kod E3 verir. Evi dolduran son kod E5 verir. Kodu yazan kişi böylece sürenin dolduğunu ya da evin dolu olduğunu öğrenir.
- **E.2** Hata sonrasında formdaki bilgiler korunur (şifre alanı hariç olabilir) ve teknik hata metni gösterilmez.
- **E.3** Bağlantı yokken uygulama açılırsa oturum kapanmaz; E8 ve yeniden deneme seçeneği görünür.
- **E.4** Yanıt gelmeden bağlantı koparsa yeniden deneme çift kayıt oluşturmaz; işlem sunucuda tamamlandıysa yinelenen kurma ya da katılma isteğinde kullanıcı hata görmeden kendi ev ekranına gider. Katılan kişi kendi evi için E5 görmez.
- **E.5** Katılmada birden çok hata aynı anda geçerliyse yalnızca biri döner. Zaten evi olan kişi E5 değil E6 alır; sınırdaki kişi doğru kodla da E7 alır (H6.7). Tam sıra: E6 → E7 → E3 → E5 → E4; örneğin evi dolduran kodun süresi de geçmişse E5 döner.
- **E.6** Supabase Auth giriş ya da kayıtta sık denemeyi reddederse de E7 metni görünür. Bu, H6.7'deki 15 dakikada 5 kuralı değildir; sınırı Supabase belirler. (Türetilmiş ayrıntı, kurucu kararı değil.)
- **E.7** Sunucu E10 ve E11'i E9'dan ayırt edilebilir döndürür. Metin anahtarları: E10 `error.deleteHomeFull`, E11 `error.renewHomeFull`.

## Bütün hikâyeler için
- **G.1** Bütün metinler TR ve EN vardır; ekranda çeviri anahtarı görünmez.
- **G.2** İstek sürerken yükleniyor durumu görünür ve düğme ikinci kez çalışmaz.
- **G.3** Kullanıcı üyesi olmadığı evin adını, üyelerini ve kodunu okuyamaz ve değiştiremez; bu, uygulama arayüzü atlanarak yapılan isteklerle de test edilir.
- **G.4** Bir kullanıcı en çok bir evde, bir ev en çok iki üyeli olabilir; iki kuralı da sunucu korur.
- **G.5** Hiçbir ekranda ya da tabloda IBAN, kart, ödeme ya da para transferi alanı yoktur.
- **G.6** Uygulama, telefonun dil listesindeki ilk desteklenen dille (TR ya da EN) açılır; listede ikisi de yoksa İngilizce açılır. Uygulaması #13.

## Kapsam dışı
- Hazır görev ve gider paketleri, ilk haftanın ödülü, para modu ve bütçe ayarı
- Görevler, giderler, puanlar ve bildirimler
- 3 ve daha fazla kişilik ev, birden çok evde üyelik, sanal üye
- Bağlantıya dokunarak ya da QR kodla katılma
- Çevrimdışı kullanım

## Verilen kararlar
Kurucular 2026-12-26'da onayladı; gerekçeler `docs/decisions.md` içinde. Eski issue ve PR yorumlarındaki AS, V ve S numaraları buradan izlenir.

| Konu | Karar | Kriter | Eski no |
| --- | --- | --- | --- |
| Şifre | En az 8 karakter, harf ya da rakam şartı yok | H1.3 | AS-1 |
| Şifre alanı | Bir kez yazılır, "Göster" var | H1.3 | |
| Üye adı | Kayıtta zorunlu, en fazla 20 karakter | H1.5 | AS-2, AS-11 |
| Ev adı | En fazla 30 karakter | H4.2 | AS-11 |
| Deneme sınırı | 15 dakikada 5 yanlış deneme, hesap ve IP başına; sınırdayken doğru kod da reddedilir | H6.7, E7 | AS-3, V-7 |
| Sayılan denemeler | E3, E4 ve E5 | H6.7 | S-1 |
| Hata sırası | E6 → E7 → E3 → E5 → E4 | E.5 | S-2 |
| Ev silme | Evde tek üye olan kişi evini silebilir; iki üyeli evde seçenek görünmez | H7.1 | AS-5 |
| Silmeyi geri alma | Yok; onay adımı bunu söyler | H7.3 | S-3 |
| Silinen evin kodu | E3 verir | H7.4 | |
| Yinelenen silme | Hatasız, "Ev kur" / "Kodla katıl" açılır | H7.7 | S-4 |
| Adsız hesap | Açılmaz | H1.5 | |
| İkinci üyenin görünmesi | Ekran yenilenince | H6.4 | AS-6 |
| Dil | Telefonun listesindeki ilk desteklenen dil, yoksa İngilizce | G.6 | AS-8 |
| Kod karakterleri | Büyük harf ve rakam; I, O, 0, 1 hariç | H5.1 | AS-10 |
| Kod yazımı | Büyük/küçük harf ve kenar boşluğu fark etmez | H6.2 | V-3 |
| Kod yenileme | Eski kod hemen geçersiz | H5.4, E.1 | V-2 |
| Giriş hatası | Yanlış şifre ve kayıtsız e-posta aynı mesajı verir | H2.2, E2 | V-1 |
| Kayıtlı e-posta | Kayıtta söylenir | H1.4, E1 | V-5 |
| Katılma öncesi | Ev adı ve üyeler gösterilmez | H6.8 | V-4 |
| Kod hataları | Sürenin dolduğu ve evin dolu olduğu söylenir | E.1, E4, E5 | V-6 |
| Yinelenen katılma | Kişi kendi evi için "dolu" görmez | E.4, E.5 | V-8 |
| Davet mesajı | Ev adını içermez | H5.3 | |
| Onay adımı | Ev silme sorar; çıkış ve kod yenileme sormaz | H3.1, H5.4, H7.2 | |
| İşlem sırasında ikinci kişi katılırsa | Kod yenilenmez, ev silinmez; ekran iki üyeli hâle geçer | H5.6, H7.5, E10, E11 | |
| Bağlantısız çıkış | Bu telefonda tamamlanır | H3.5 | V-9 |

## Sonraya kalanlar
| Konu | Ne zaman | Eski no |
| --- | --- | --- |
| Şifre sıfırlama; o zamana kadar "Şifremi unuttum" konmaz | Yayından önce, e-posta servisiyle | AS-4 |
| E-posta doğrulaması. Açılınca Supabase kayıtlı e-posta için hata döndürmez, E1 bu hâliyle gösterilemez; H1.1, H1.4, H2.2, E1 ve E2 yeniden ele alınır | Yayından önce, e-posta servisiyle | V-1, V-5 |
| Evden ayrılma ve kalan verinin ne olacağı. O zamana kadar iki üyeli evden çıkılamaz; yanlış eve katılan kişi için de çözüm yoktur | Sprint 2, `evden-ayrilma.md` | AS-5 |
| Uygulama içinden hesap silme; son üye hesabını silince ev de silinir | Yayından önce, ayrı hikâyeyle; Sprint 2'den ertelendi (`evden-ayrilma.md`) | AS-7 |
| Ev silmenin geri alınamamasına yeniden bakma | Görevler için bakıldı: geri alınamaz kalır (H13.4). Giderler için bakıldı: yine geri alınamaz (`giderler.md`, H19.7) | S-3 |
| Gerçek zamanlı eşitleme | Sprint 2, `gorevler-ve-bugun.md` (H12.5) | AS-6 |
| Uygulama içinde dil seçimi | Sprint 2 (#37) | AS-8 |
| Ev adı ve ev tipini değiştirme | Bölüşmeyle; ev tipi para modunu etkiler | AS-9 |
| Apple ve Google ile giriş; zorunlu ada yeniden bakılır | Sonraki bir sprint | |
