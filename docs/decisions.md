# Kararlar

| Tarih | Karar | Gerekçe |
| --- | --- | --- |
| 2026-12-25 | Uygulamada para akışı yok; giderler yalnızca kaydedilir | Tuğçe'nin kesin kuralı |
| 2026-12-25 | React Native + Expo, tek kod tabanı | İki kişilik ekip, iOS ve Android birlikte |
| 2026-12-25 | Backend Supabase, ücretsiz planla başlangıç | İlişkisel veri modeli, hazır giriş ve gerçek zamanlı eşitleme; altı PostgreSQL olduğu için taşınabilir |
| 2026-12-25 | v1 yalnızca iki kişilik ev; daha fazlası v2 | Kapsamı dar tutmak |
| 2026-12-25 | v1 tamamen ücretsiz; Premium sonra | |
| 2026-12-25 | Türkçe ve İngilizce | |
| 2026-12-25 | Ad: Fifti | Kısa aramada yazılım sınıflarında kayıtlı marka görünmedi |
| 2026-12-25 | İki para modu: ortak bütçe (çift/aile) ve bölüşüm (ev arkadaşı) | Gelirleri farklı evlerde borç ekranı gerginlik yaratır |
| 2026-12-25 | İş takibi GitHub Issues + Projects panosunda | Kodun yanında, ek araç yok |
| 2026-12-25 | Kanban, haftalık hedefle; rol başına en çok 1 iş, Review'da en çok 3 | Ajanların aynı anda çok iş açmaması |
| 2026-12-25 | Eşi de Tuğçe gibi son onay yetkisine sahip | Uygulama birlikte yapılıyor |
| 2026-12-26 | Supabase ile devam; Firebase değerlendirildi, seçilmedi | Gider, bölüşüm ve puan hesapları ilişkisel veriye daha uygun; PostgreSQL taşınabilir |
| 2026-12-26 | Expo ile başlanır, Sprint 1 sonunda yeniden değerlendirilir | İki telefonda hızlı deneme; Sprint 1 sonrası vazgeçmenin maliyeti hâlâ sınırlı |
| 2026-12-26 | Giriş e-posta ve şifreyle; geliştirmede e-posta doğrulaması kapalı | Supabase'in hazır e-posta servisi çok sınırlı; yayından önce ayrı e-posta servisi bağlanır ve doğrulama açılır |
| 2026-12-26 | Apple ve Google girişi sonraki bir sprintte | Google girişi ayrı geliştirme derlemesi gerektirir |
| 2026-12-26 | Şimdilik tek ücretsiz Supabase geliştirme projesi | Canlı proje yayına yakın açılır |
| 2026-12-26 | GitHub deposu herkese açık | Branch protection ücretsiz; plan ve kararların görünür olması kabul edildi |
| 2026-12-26 | Davet kodu 6 karakter, 7 gün geçerli, yenilenebilir, ev dolunca geçersiz | Kolay yazılır, sızarsa etkisi sınırlı |
| 2026-12-26 | Şifre en az 8 karakter; harf ya da rakam şartı yok | Yaygın bir alt sınır; ek şart kayıtta daha çok hata çıkarır (AS-1) |
| 2026-12-26 | Kayıtta ad zorunlu; üye adı en fazla 20, ev adı en fazla 30 karakter | Üyeler birbirini adıyla tanır, e-posta diğer üyeye açılmaz; adlar ekrana sığar (AS-2, AS-11) |
| 2026-12-26 | Yanlış kod denemesi 15 dakikada 5 ile sınırlı, hem hesap hem IP başına; sınırdayken doğru kod da reddedilir | Yalnızca hesap başına sınır yeni hesapla aşılır; doğru kod kabul edilse sınır tahmini durdurmaz (AS-3, V-7) |
| 2026-12-26 | Şifre sıfırlama yayından önce, e-posta servisiyle birlikte gelir | E-posta servisi kararını Sprint 1'e çekmemek (AS-4) |
| 2026-12-26 | Evden ayrılma ayrı bir hikâyeyle, giderlerden önce; uygulama içinden hesap silme de onunla birlikte | Kalan verinin ne olacağı birlikte ele alınır; mağazalar yayında hesap silmeyi şart koşuyor (AS-5, AS-7) |
| 2026-12-26 | Evde tek üye olan kişi Sprint 1'de evini silebilir | İki eş ayrı ayrı ev kurarsa biri evini silip diğerine katılabilsin (AS-5) |
| 2026-12-26 | İkinci üye, kuranın ekranında ekran yenilenince görünür; gerçek zamanlı eşitleme görevlerle gelir | Sprint 1'e ek iş getirmemek (AS-6) |
| 2026-12-26 | Uygulama, telefonun dil listesindeki ilk desteklenen dille açılır; hiçbiri desteklenmiyorsa İngilizce. Uygulama içinde seçim sonra, ayarlar ekranında | Ek ekran gerekmez; listesinde Almanca ve Türkçe olan kişi Türkçe görür (AS-8, uygulaması #13) |
| 2026-12-26 | Ev adı ve ev tipini değiştirme ayarlar ekranıyla gelir | Ev tipi para modunu etkiler, birlikte ele alınır (AS-9) |
| 2026-12-26 | Davet kodu büyük harf ve rakamdan oluşur; I, O, 0 ve 1 kullanılmaz. Yazarken büyük/küçük harf ve kenar boşluğu fark etmez | Kod elle yazılıyor; karışan karakter olmaz, hata azalır (AS-10, V-3) |
| 2026-12-26 | Davet kodu yenilenince eski kod hemen geçersiz olur | Sızan kod yenilemeyle kapatılır (V-2) |
| 2026-12-26 | Girişte yanlış şifre ve kayıtsız e-posta aynı mesajı verir; kayıtta e-postanın kayıtlı olduğu söylenir | Girişte hesabın varlığı açılmaz, kayıtta kullanıcı girişe yönlenir. E-posta doğrulaması açılırken ikisi yeniden ele alınacak (V-1, V-5) |
| 2026-12-26 | Katılmadan önce ev adı ve üyeler gösterilmez; kodu yazan kişi kodun süresinin dolduğunu ya da evin dolu olduğunu öğrenir | Kodu tahmin eden evi göremez; kodu yazan ne yapacağını bilir (V-4, V-6) |
| 2026-12-26 | Yanıtı kaybolup yinelenen katılma isteğinde kişi kendi evi için "dolu" mesajı görmez | Katılma zaten tamamlanmıştır; hata göstermek yanıltır (V-8) |
| 2026-12-26 | Bağlantı yokken çıkış bu telefonda tamamlanır | Telefon başkasına verilebilir (V-9) |
| 2026-12-26 | Çeviri için `i18n-js` + `expo-localization` | Expo belgelerindeki yol, kurulumu kısa, iki dil için yeterli (#2) |
| 2026-12-26 | Ekran testleri için `@testing-library/react-native` + `test-renderer` | Expo'nun önerdiği yol; ikincisi birincinin zorunlu eşi (#2) |
| 2026-12-26 | `react-dom`, `react-native-reanimated`, `react-native-worklets` ve `react-native-gesture-handler` doğrudan bağımlılık olarak sabitlenir | expo-router zaten getiriyor; sabitlenmezse npm, SDK 58'in beklediğinden yeni sürümler kuruyor (#2) |
| 2026-12-26 | React Compiler açık | Expo'nun varsayılan şablonunda da açık; kod azken açmak sonradan açmaktan kolay (#2) |
| 2026-12-26 | Yanlış kod denemesi sınırında "yanlış kod", "süresi dolmuş kod" ve "dolu ev" sonuçları sayılır | Tek ve basit kural; bulunan bir kodun durumu sınırsız yoklanamaz (S-1) |
| 2026-12-26 | Katılmada birden çok hata varsa sıra: zaten evi var → çok fazla deneme → yanlış kod → dolu ev → süresi dolmuş kod | Testler tek sonuç bekler; dolu evde yeni kod istemek işe yaramaz (S-2) |
| 2026-12-26 | Ev silme geri alınamaz, onay adımı bunu söyler; görevler ve giderler gelince yeniden bakılır | Sprint 1'de evde ad, tip ve kod dışında veri yok; sonra silinecek veri artar (S-3) |
| 2026-12-26 | Yanıtı kaybolan ev silme yinelenince hata görünmez, "Ev kur / Kodla katıl" açılır | Ev zaten silinmiştir; hata göstermek yanıltır (S-4) |
| 2026-12-26 | İki üyeli evde silme seçeneği görünmez; silinen evin kodu "yanlış kod" sonucunu verir | Ev yalnızca tek üyeliyken silinebilir; silinen evin kodu artık yoktur |
| 2026-12-26 | Sprint 1 veri modeli: 5 tablo; davet kodu ayrı ve API'ye kapalı yerde; yazma yalnızca sunucu fonksiyonuyla | Kod her ev sorgusunda telefona inmez; iki kişi ve tek ev kuralları sunucuda korunur (#5) |
| 2026-12-26 | Adsız hesap açılmaz; Apple ve Google girişi gelince yeniden bakılır | Zorunlu ad kuralı sunucuda da korunur (#5) |
| 2026-12-26 | Deneme sınırı için tutulan IP adresi en fazla yaklaşık 1 gün saklanır ve gizlilik metnine yazılır. IP güvenilir çıkmazsa karar kuruculara döner | IP kişisel veri sayılabilir, en az tutulur; IP başlığının taklit edilemediği henüz doğrulanmadı (#5) |
| 2026-12-26 | Son üye hesabını silince ev de silinir | Yoksa sahipsiz eve kodla girilebilirdi (#5) |
| 2026-12-26 | Güvenlik testleri GitHub Actions'ta yerel Supabase ile çalışır | Her PR'da temiz veritabanı, gizli anahtar gerekmez, herkese açık depoda ücretsiz (#5) |
| 2026-12-26 | Ana düğme mavi; mercan yalnızca logo ve süslerde | Mercan açık zeminde metin için yeterli kontrast vermez (#4) |
| 2026-12-26 | Ev rozeti tek üyede yarım, iki üyede tam daire | İki yarımın bir bütün olması logonun anlamı; evin durumu bir bakışta görünür (#4) |
| 2026-12-26 | Kayıtta şifre bir kez yazılır, "Göster" düğmesi var | Yazılan şifre görülerek kontrol edilir, ikinci alan gerekmez (#4) |
| 2026-12-26 | Çıkış ve kod yenileme onay sormaz, ev silme sorar | Yeniden giriş yapılabilir ve yeni kod alınabilir; ev silme geri alınamaz (#4) |
| 2026-12-26 | Davet mesajında ev adı yok | Katılmadan önce ev adının gösterilmemesi kararıyla uyumlu (#4) |
| 2026-12-26 | Kod yenilenirken ya da ev silinirken ikinci kişi katılmışsa işlem yapılmaz, ekran iki üyeli hâle geçer | Dolu evde kod geçersizdir ve iki üyeli ev silinemez (#4) |
| 2026-12-26 | CTO kararı: Supabase'e `@supabase/supabase-js` ile bağlanılır, oturum `expo-secure-store` ile saklanır | Resmî istemci; oturum anahtarları iOS Keychain ve Android Keystore ile şifreli durur, Expo Go'da çalışır, ücretsiz. `expo-sqlite` ve AsyncStorage şifrelemez (#7) |
| 2026-12-26 | CTO kararı: Çıkışta oturum önce telefondan silinir, sunucuda iptal ayrıca denenir. Bağlantı yoksa ya da oturum belgesinin süresi dolmuşsa sunucudaki oturum iptal edilmeden kalabilir | Bağlantısız çıkış onaylı bir kural (V-9). Oturum anahtarı çıkışta telefondan silindiği için o telefondan yeniden kullanılamaz; iptali sonraya bırakmak anahtarı telefonda tutmayı gerektirirdi (#7) |
| 2026-12-26 | `CI kontrolleri` ve `Veritabanı testleri` main için zorunlu; değişiklikler yalnızca PR ile gelir, doğrudan ve zorla gönderim kapalı | Evler arası yalıtımı bozan bir değişiklik merge edilemesin (kurucu onayı) |
| 2026-12-26 | CTO kararı: `join_household` süzgeç ya da sütun seçimi içeren isteği reddeder. Yayından önce ve Supabase/PostgREST sürümü yükselince katılma denenir; sorun çıkarsa sonuç ikinci bir istekle okunur | İstemci sonucu süzerek deneme kaydını geri aldırabiliyor, 15 dakikada 5 sınırını aşabiliyordu. Onaylı sözleşme değişmez, ek maliyet yok; kontrol PostgREST'in ürettiği SQL'in biçimine bağlı (#6) |
| 2026-12-26 | CTO kararı: 1 saatten eski IP kayıtları `pg_cron` ile saatte bir silinir; işin çalışma geçmişi 7 gün tutulur | Katılma isteği gelmese de "en fazla yaklaşık 1 gün" sınırı tutar; ücretli olduğuna dair resmî bir ifade bulunmadı. Proje duraklatılmışsa iş çalışmayabilir, kayıtlar proje açılınca silinir (#6) |
| 2026-12-26 | CTO kararı: Gün, evin saat dilimine göre 00:00'da başlar; saat dilimi ev kurulurken telefondan alınır, eski evlerde `Europe/Istanbul` olur. Günü sunucu belirler | İki telefon hep aynı listeyi görür; yolculuk ya da yanlış telefon saati listeyi bozmaz (#27) |
| 2026-12-26 | CTO kararı: Haftalık ve aylık görev yapılana ya da yeni dönemi gelene kadar "gecikti" olarak kalır; günlük görev birikmez. Geç yapmak sonraki günü kaydırmaz | Unutulan iş kaybolmaz, ama liste eski günlerle dolmaz (#27) |
| 2026-12-26 | CTO kararı: Aylık görevin günü o ayda yoksa ayın son gününe düşer, sonraki ay seçilen güne döner | 31'inde yapılan iş kısa ayda atlanmaz (#27) |
| 2026-12-26 | CTO kararı: Tekrarlı görev aynı anda iki kişi tarafından tamamlanırsa ilk ulaşan geçerlidir; diğeri hata değil, yapanı görür. "Gerektiğinde" görevde iki kayıt oluşur | Çift kayıt olmaz; "gerektiğinde" iş gerçekten iki kez yapılabilir (#27) |
| 2026-12-26 | CTO kararı: İki üye de bütün görevleri düzenleyebilir, silebilir, tamamlayabilir ve her tamamlamayı 24 saat içinde geri alabilir | Liste ortaktır, izin ayarı gerekmez. Puan gelince geri alma yeniden değerlendirilir (#27) |
| 2026-12-26 | CTO kararı: Tek üyeli evde görev "Birlikte"ye verilebilir; tamamlama yalnızca o kişiye yazılır | Görevler eş katılmadan hazırlanabilir (#27) |
| 2026-12-26 | CTO kararı: Evden ayrılanın görevlerinin sorumlusu "Birlikte" olur; tamamlama kayıtları kalır, adının yerinde "Evden ayrılan kişi" yazar | Kalan kişi iş ve kayıt kaybetmez, ayrılanın adı görünmez. Kayıtla kişi arasındaki bağ için sonraki satıra bakın (#26) |
| 2026-12-26 | Kurucu kararı: Evden ayrılanın tamamlama kayıtlarının kime ait olduğu sunucuda tutulur. Kalan kişi adını görmez; hesap silinince bağ kalkar | Yanlışlıkla ayrılıp dönen kişinin kayıtları yeniden onun olur (H14.5) |
| 2026-12-26 | CTO kararı: Ayrılma isteği evi değil, o katılmada verilen üyelik kimliğini hedefler; zaten bitmiş üyelik için istek hatasız sonuçlanır | Geç gelen yineleme, kişi aynı eve dönmüş olsa bile onu yeniden çıkarmaz (H14.8, #30) |
| 2026-12-26 | CTO kararı: Üyesi olunmayan ev ya da üyelik için ayrılma ve ev silme isteği hiçbir şey yapmadan hatasız sonuçlanır | Ayrılan kişi, eski eşinin hâlâ evde olup olmadığını ya da evin silinip silinmediğini yanıttan öğrenemez (H14.2, #30) |
| 2026-12-26 | CTO kararı: Görev ve tamamlama tabloları API'ye kapalı `private` şemadadır; okuma da yalnızca fonksiyonla yapılır | Kayıttaki hesap kimliği telefona hiç inmez; ayrılanın kimliği API'den okunamaz (#29) |
| 2026-12-26 | CTO kararı: Canlı bağlantı veri taşımaz, yalnızca "yenile" haberi verir. Haber her üyenin kendi kanalına sunucudan gider; Supabase'in tablo değişikliği yayını kullanılmaz | Tablo yayınında silme olayları RLS'ten geçmiyor, silinen satırın kimliği başka evlere de gidiyor (belge ve yerel deney). Ev kanalında ise izin yalnızca bağlanırken denetlendiği için ayrılan kişi bir süre daha haber alırdı (#29) |
| 2026-12-26 | CTO kararı: Tamamlama isteği ekranda görünen günü taşır; o gün artık beklemiyorsa kayıt oluşmaz, liste yenilenir | Gece yarısını geçen istek yeni günün işini kapatmaz (#29, #28) |
| 2026-12-26 | CTO kararı: Silinen görev ve geri alınan tamamlama ev silinene kadar sunucuda işaretli kalır, uygulamada görünmez | Tamamlama kayıtları kaybolmaz; geç gelen yinelenmiş istek silineni geri getirmez (#29) |
| 2026-12-26 | CTO kararı: Son üye evden ayrılamaz, yalnızca evi silebilir. Ev silinince görevler de geri alınamaz biçimde silinir ve onay metni bunu söyler | Üyesiz ev kalmaz; çıkmanın sonucu açıkça görünür (S-3'e görevler için bakıldı, #26) |
| 2026-12-26 | CTO kararı: Kullanılamayan ev işlemi gizlenmez; kapalı görünür ve nedeni yazar. "İki üyeli evde silme seçeneği görünmez" kararının yerine geçer; iki üyeli ev yine silinemez | Telefon denemesinde kaybolan seçenekler "evi yönetecek yer yok" izlenimi verdi (#9, #26) |
| 2026-12-26 | CTO kararı: Uygulama içinden hesap silme Sprint 2'den çıkarıldı, yayından önce ayrı hikâyeyle yapılır. "Evden ayrılmayla birlikte" kararının zamanını değiştirir | Yetkili sunucu işlemi ve ayrı güvenlik testleri ister, haftaya sığmaz; mağaza şartı ancak yayında geçerli (AS-7) |
| 2026-12-26 | CTO kararı: qa, iOS simülatöründe Maestro CLI ile dener; yalnızca yerelde, ücretli bulut hizmeti olmadan | Açık kaynak ve ücretsiz; uygulama koduna bağımlılık eklemez, kolay bırakılır (#34) |
| 2026-12-26 | CTO kararı: "Bugün"de daireye bir dokunuş görevi ön seçimle tamamlar; "Ben yaptım" / "Birlikte yaptık" seçimi satıra dokununca açılan paneldedir | En sık iş tek dokunuş kalır; yanlış kayıt yerinde geri alınır (#28) |
| 2026-12-26 | CTO kararı: Tamamlanan satır ekran açıkken yerinde kalır, "Bugün tamamlananlar"a liste yeniden kurulunca geçer | Satırlar kayarsa art arda dokunan kişi yanlış işi tamamlar; "Geri al" da parmağın altında kalır (#28) |
| 2026-12-26 | CTO kararı: Geciken görev kırmızı gösterilmez, yalnızca günü yazar | Emek ekranı suçlamamalı (#28) |
| 2026-12-26 | CTO kararı: Uygulama ayarlarının adı "Fifti ayarları"dır ve "Ev" sekmesinin üst satırından açılır | Telefon denemesinde telefonun ayarlarıyla karıştı; üst satırda kaydırmadan görünür (#28, #37) |
| 2026-12-26 | CTO kararı: Görünüm ve dil seçimi telefonda, zaten kullanılan `expo-secure-store` ile, oturumdan ayrı anahtarlarda saklanır ve uygulama yüklenirken eşzamanlı okunur | Yeni paket gerekmez, ücretsiz, Expo Go'da çalışır. İlk çizim seçim okunmuş olarak yapılır; açılış görüntüsünü elle bekletmek gerekmez. Şifreleme bu veri için şart değil, zararı da yok. iOS'ta uygulama silinip yeniden kurulursa seçim kalabilir. AsyncStorage eşzamanlı okuyamaz, `expo-sqlite` ek paket olurdu (#37) |
| 2026-12-26 | CTO kararı: Kişi görünen adını kayıttan sonra değiştirebilir; yeni ad eski tamamlama kayıtlarında da görünür. Kayıttaki ilk ad Supabase'in giriş kaydında (`user_metadata`) kalır, uygulama onu kullanmaz | Kayıtlar adı değil hesabı tutar, bu yüzden ad tek yerde değişir. Giriş kaydını değiştirmek ayrı ve yetkili bir işlem isterdi; hesap silinince o da silinir (#50) |
| 2026-12-26 | Kurucu kararı: Sprint 3 ortak giderlerdir. Kapsamda: gider ekleme, düzenleme, silme; aylık liste ve toplam; aylık bütçe ve kalan; eşte canlı görünme. Sonraya: ev arkadaşları için bölüşme ve denge, tekrarlayan giderler, ayrıntılı katkı ekranı | Önce iki eşin en sık kullanacağı kısım biter, bir haftaya sığar (#64) |
| 2026-12-26 | CTO kararı: Gider, tarihinin düştüğü ayda sayılır. Bugünü evin saat dilimiyle sunucu belirler; tarih en geç bugün, en eski 12 ay önceki ayın ilk günüdür | İki telefon aynı toplamı görür. İleri tarihli kayıt henüz yapılmamış harcamayı toplama katardı; 12 ay, unutulanı yazmaya yeter ve yanlış yılı yakalar (#64) |
| 2026-12-26 | CTO kararı: Gider tutarı 0,01-1.000.000,00 TL, bütçe en çok 10.000.000,00 TL'dir. Virgül ve nokta iki dilde de aynı kuralla okunur (H15.4), anlaşılan tutar kaydetmeden önce yazar; kurala uymayan yazım tahmin edilmez, reddedilir | Fazladan basılan sıfır yakalanır. Klavyeye ya da dile göre değişen kural `1.250`'yi 1,25 yapabilirdi (#64) |
| 2026-12-26 | CTO kararı: Kategoriler sabittir: Market, Kira ve aidat, Faturalar, Yeme içme, Ev ihtiyaçları, Ulaşım, Çocuk, Eğlence, Diğer. Her giderde isteğe bağlı 50 karakterlik not vardır. Sağlık kategorisi bilerek yoktur | Kısa liste hızlı seçilir ve çevrilebilir. Sağlık harcaması özel nitelikli veri sayılabilir; gerekirse sonradan eklenir (#64) |
| 2026-12-26 | CTO kararı: İki üye de bütün giderleri ve bütçeyi değiştirebilir, silebilir. Düzenlemede yalnızca dokunulan alanlar yazılır; aynı alan değişirse son kaydedilen geçerlidir. Kaydı kimin eklediği tutulmaz | Liste ortaktır. Notu düzelten kişi eşinin düzelttiği tutarı fark etmeden geri çevirmez. Ekleyeni göstermek gerekmediği için saklamak da gerekmez (#64) |
| 2026-12-26 | CTO kararı: Silinen giderin bütün bilgileri sunucudan da silinir; yalnızca kaydın ve isteğin kimliği işaretli kalır | Para bilgisi gerektiğinden uzun tutulmaz; geç gelen yinelenmiş istek silineni geri getirmez. Görevlerden farklı, çünkü silinen gider hiçbir hesapta kullanılmaz (#64) |
| 2026-12-26 | CTO kararı: Ev başına tek ve isteğe bağlı aylık bütçe vardır. Yalnızca içinde bulunulan ayda görünür, artan devretmez. Aşılınca sakin bir cümle yazar, gider engellenmez | En basit kullanışlı hâl. Bugünkü bütçeyi geçmiş aya uygulamak yanıltırdı; bütçe ekranı suçlamamalı (#64) |
| 2026-12-26 | CTO kararı: Kişilerin ödediği toplam, fark ya da pay gösterilmez; ödeyen yalnızca giderin satırında yazar | "Kim daha çok ödedi" karşılaştırması borç ve rekabet hissi verir (#64) |
| 2026-12-26 | CTO kararı: Ayrılanın giderleri ve bütçe evde kalır, adının yerinde "Evden ayrılan kişi" yazar; ev silinince hepsi geri alınamaz biçimde silinir ve onay metinleri bunu söyler | Tamamlama kayıtlarındaki kurucu kararıyla aynı kural (H14.5). S-3'e giderler için de bakıldı (#64) |
| 2026-12-26 | CTO kararı: Ev arkadaşı evleri bu sürümde aynı gider ekranını görür; ekran, giderlerin bölüşülmediğini kısaca söyler. Ev adı ve tipini değiştirme bölüşmeyle birlikte gelir | Kayıt ve toplam onlara da yarar; ayrı ekran şimdi yapılıp sonra değişirdi. Ev tipi bu sürümde giderleri etkilemez (AS-9) (#64) |
| 2026-12-26 | CTO kararı: "Giderler" alt menünün üçüncü sekmesidir; sıra Bugün, Görevler, Giderler, Ev olur | Gider sık yazılır, tek dokunuşta olmalı; "Ev" yönetim ekranı olarak kalır (#64) |
| 2026-12-26 | CTO kararı: Giderde ödeyen üç ayrı durumdur: üye, ortak hesap, evden ayrılan kişi. Hesap silinince bağ kalkar, gider "Ortak hesap"a dönüşmez | Boş kalan alan "Ortak hesap" sayılsaydı kişinin ödediği gider yanlış görünürdü (#64) |
| 2026-12-26 | CTO kararı: Gider ve bütçe isteklerinde istek kimliğine öbür denetimlerden önce bakılır; yineleme yeni bir yazma yapmaz, güncel hâli döner. Silinmiş giderin yinelemesi "silinmiş" yanıtı alır | Geç gelen yineleme eşin sonraki değişikliğini ezmez; kaydedilmiş gider için sonradan tarih ya da ödeyen hatası çıkmaz (#64) |
