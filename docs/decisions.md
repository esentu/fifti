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
