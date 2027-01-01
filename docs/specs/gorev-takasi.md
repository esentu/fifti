# Görev takası (Sprint 5, ikinci bölüm)

Kaynak: #107 ve kurucu kararı (2027-01-01), `docs/plan.md`. İş: #108. Puanlı oyundan (`docs/specs/puanli-oyun.md`) sonra yapılır.

**Hedef:** Bir işi yapamayacak kişi, onu eşinin bir işiyle değiştirmeyi önerir; eşi tek dokunuşla kabul eder ya da reddeder.

Numaralar `docs/specs/puanli-oyun.md` dosyasından devam eder (H32, G.13). E8, E9, E12 ve G.1-G.13 burada da geçerlidir.

Kurucu kararı yazmayan kurallar **CTO kararı önerisidir**. Takasın tek seferlik olması AS-15'in önerisine göre yazıldı; kurucu başka seçerse H33.3 ve H35 değişir.

## Kavramlar

**Sefer.** Tekrarlı görevin tek bir günü ve o günün dönemi. Takasa görevin **sıradaki seferi** girer: bugün düşüyorsa ve yapılmadıysa bugünkü, yoksa bir sonraki.

**Takas isteği.** Bir kişinin bir seferi ile diğerinin bir seferini değiştirme önerisi. Kabul, ret, geri çekme ya da düşme ile kapanır.

## Hikâyeler

### H33. Takas isteği açma
İki kişilik evin bir üyesi olarak yapamayacağım bir işi takasa açmak istiyorum ki iş sessizce ertelenmesin.

- **H33.1** Kişi kendi sorumlu olduğu bir görevi ve karşılığında diğerinin sorumlu olduğu bir görevi seçer. Göndermeden önce iki görev, günleri ve zorlukları yan yana görünür. Zorlukların eşit olması gerekmez.
- **H33.2** Takasa girmeyenler ve nedeni:

| Görev | Neden |
| --- | --- |
| Sorumlusu "Birlikte" | İş zaten ikinizin; değişecek bir sorumlu yok |
| "Gerektiğinde" | Belirli günü yok |
| Gecikmiş | Günü geçti, isteğin düşeceği bir gün kalmaz; isterse eşi yine tamamlayabilir |
| Bekleyen başka bir takasta olan ya da sıradaki seferi takasla değişmiş | Aynı sefer iki kez değişmez |

  Kendi görevinde neden kısaca yazar (G.8); karşı listede yalnızca seçilebilen görevler çıkar. Uygun görev yoksa bu söylenir.
- **H33.3** İstek yalnızca seçilen iki seferi kapsar, görevlerin kalıcı sorumlusunu değiştirmez. Kalıcı değişiklik bugünkü gibi görev düzenlemeden yapılır; ekran bunu söyler.
- **H33.4** Kişi bir haftada (pazartesi-pazar, evin saat dilimi) en çok 2 istek **açabilir**. Açılan her istek sayılır: kabul, ret, geri çekme ya da düşme hakkı geri vermez. Sunucuda oluşmayan ve yinelenen istek sayılmaz. Gelen istekler kişinin sınırını etkilemez.
- **H33.5** Kalan hak göndermeden önce yazar. Hak bitince seçenek kapalıdır ve pazartesi yenileneceği yazar. Sınırı sunucu denetler; iki telefondan aynı anda gönderilse de üçüncü istek oluşmaz (E17). Evden ayrılıp aynı hafta dönen kişinin sayısı sıfırlanmaz.
- **H33.6** Gönderen, yanıt gelene kadar isteğini onaysız geri çekebilir.
- **H33.7** Tek üyeli evde takas kapalı görünür, ikinci kişi katılınca kullanılacağı yazar.
- **H33.8** Takas oyunlaştırma kapalıyken de kullanılır; yalnızca puan metinleri görünmez. Ayarın değişmesi bekleyen ya da kabul edilmiş takası etkilemez.

### H34. İsteğe yanıt verme
Evin bir üyesi olarak gelen isteği hemen görmek ve tek dokunuşla yanıtlamak istiyorum ki konu uzamasın.

- **H34.1** İstek ilk sürümde **uygulama içinde** görünür: "Bugün"ün üstünde iki görevi ve günlerini gösteren bir kart, üzerinde "Kabul et" ve "Bu sefer olmasın" düğmeleri. Başka ekran açılmadan tek dokunuşla yanıtlanır, onay sorulmaz. Başka sekmedeyken de bekleyen istek olduğu anlaşılır.
- **H34.2** #107'deki "bildirimden tek dokunuş" maddesi bu sprintte karttan tek dokunuş olarak karşılanır. Telefon bildirimi ve bildirimden yanıtlama yapım sırasındaki 7. adıma kalır. Bunun sonucu: uygulamayı o gün açmayan kişi isteği görmeyebilir; gönderme ekranı, isteğin eşin uygulamasında görüneceğini ve ne zaman düşeceğini söyler.
- **H34.3** Kabul edilince iki seferin sorumlusu aynı anda yer değiştirir; biri değişip öbürü kalamaz. İki telefonda da görevler yeni sorumluyla ve takas olduğunu belirten kısa bir işaretle görünür.
- **H34.4** Ret, geri çekme ve düşme hiçbir görevi değiştirmez. Ret ve düşmede gönderene bir kez "Takas bu sefer olmadı." / "The swap didn't work out this time." yazar; neden ve kişi adı yazmaz. Ret için gerekçe istenmez.
- **H34.5** Bekleyen istek, iki seferden **günü önce gelenin** günü bitince (evin saat dilimiyle 00:00) kendiliğinden düşer. Bugünkü iş için açılan istek bu gece düşer.
- **H34.6** Aynı anda kabul ve geri çekmede sunucuya ilk ulaşan geçerlidir; diğeri E18 ve güncel hâli görür. Yanıtı kaybolan kabul, ret, açma ya da geri çekme yinelenince ikinci işlem olmaz ve hata görünmez.
- **H34.7** İki kişi aynı anda birbirine aynı görev için istek açarsa ilki oluşur, ikincisi E18 görür, hakkı azalmaz ve gelen isteği yanıtlayabilir.
- **H34.8** Açma, yanıt, geri çekme ve düşme iki telefonda da uygulama açık ve bağlantı varken 5 saniye içinde görünür; kaçan haberde H12.6 geçerlidir. Başarısız istekte E8 ya da E9 çıkar, çevrimdışı yanıt saklanmaz.

### H35. Takastan sonra ve değişen görevler
Evin bir üyesi olarak takas sırasında görev değişse de sonucun anlaşılır kalmasını istiyorum ki listeye güvenebileyim.

- **H35.1** Takas edilen sefer yapılana ya da görevin yeni dönemi gelene kadar yeni sorumlusundadır; gecikirse de onda kalır. Sonraki seferde eski sorumlu geri gelir.

  Örnek: Ayşe'nin perşembe süpürmesi ile Barış'ın cuma banyosu değişir. Bu hafta Barış süpürür, Ayşe banyoyu yapar. Gelecek perşembe süpürme yine Ayşe'nindir.
- **H35.2** Puan işi **yapana** yazılır (H26.2). Takasla gelen işi yapan o işin puanını alır; takas kendi başına puan vermez, kimseden puan düşürmez, haftalık hedefi ve ev sağlığını değiştirmez.
- **H35.3** Tamamlama kuralları değişmez: iki üye de her işi tamamlayabilir. Geri alınan işte takas sürer.
- **H35.4** Görev değişirse:

| Olay | Bekleyen istek | Kabul edilmiş takas |
| --- | --- | --- |
| Görevlerden biri silinir | Düşer | O görevinki biter, öbürü sürer |
| Takastaki seferi kim olursa olsun biri tamamlar | Düşer; geri alma isteği diriltmez | Olağan tamamlama |
| Sorumlusu, tekrarı ya da günü değişir | Düşer | O görevin son düzenlemesi geçerli olur, öbürü sürer |
| Zorluğu değişir | Düşer; önerilen iş artık aynı değil | Sürer; yeni zorluk geçerli |
| Başlığı değişir | Sürer, yeni başlık görünür | Sürer |

- **H35.5** Görevi düzenlemek, silmek ya da tamamlamak bekleyen takas yüzünden engellenmez. Kabul isteği görev değişikliğiyle aynı anda gelirse sunucu güncel hâle bakar; takas artık geçerli değilse hiçbir şey değişmez ve E18 görünür.
- **H35.6** Kabul edilmiş takas geri alınmaz ve sefer yeniden takas edilmez.
- **H35.7** Biri evden ayrılınca ya da hesabını silince bekleyen istekler düşer, kabul edilmiş takaslar kalkar, görevler kalıcı sorumlularına döner ve ardından H14.4 uygulanır: kalanın görevleri kendisinde kalır, ayrılanınkiler "Birlikte" olur. Ev silinince takaslar da silinir. Ayrılan kişi geri dönerse eski istekler dirilmez.
- **H35.8** Kapanan istekler, ret sayısı ve kimin kaç takas açtığı hiçbir ekranda listelenmez. Üyesi olunmayan evin takası okunamaz ve değiştirilemez; yalnızca isteği alan kabul ya da reddedebilir, yalnızca açan geri çekebilir. Sunucuda da denetlenir.

## Hata durumları
Son yazım tasarım işinde kesinleşir.

| No | Durum | TR | EN | Kullanıcı ne yapabilir |
| --- | --- | --- | --- | --- |
| E17 | Haftalık takas hakkı dolmuş | Bu hafta 2 takas açtın. Pazartesi yeniden açabilirsin. | You've opened 2 swaps this week. You can open more on Monday. | Pazartesiyi bekler |
| E18 | Takas ya da görevlerden biri bu sırada değişmiş | Bu takas artık geçerli değil. Liste yenilendi. | This swap is no longer available. The list has been updated. | Güncel listeyi görür |

## Bütün hikâyeler için
- **G.14** Takasın içeriği, sonucu ve sayısı hata takibine, kullanım analitiğine ya da uygulama günlüğüne yazılmaz.

## CTO'ya önerilen kararlar

| Öneri | Gerekçe |
| --- | --- |
| Açılan her istek haftalık 2 hakka sayılır | #107 "açılabilir" diyor; tek ve basit kural, art arda istek göndermeyi önler. Bilinen risk: yanlış açılan istek de bir hak götürür, bu yüzden özet göndermeden önce görünür |
| Takas oyun kapalıyken de çalışır | Değişen şey sorumludur, puan değil; oyunu istemeyen ev de işini değiştirebilmeli |
| "Son gününde düşer" kuralı, önce gelen günün sonu olarak okunur | Bugünkü işin isteği de yanıtlanabilir kalır; yoksa günlük görev takas edilemezdi |
| Yalnızca sıradaki sefer seçilir | Gün seçtirmek ekranı büyütür. Bilinen eksik: bugünkü iş yapılmadan yarınki sefer takas edilemez |

## Veri: ne gerekiyor
Bugün sorumlu görevde tutulur, tek bir sefere ayrı sorumlu verilemez. Yeni sunucu işleri: takas isteği, sefere özel sorumlu, bunları yazan ve okuyan fonksiyonlar, canlı haber. Migration ister, kurucu merge eder. Kapanan istek yalnızca haftalık sınır ve yineleme denetimi için gerektiği kadar tutulur.

## Kapsam dışı
- Telefon bildirimi ve bildirimden yanıtlama (7. adım)
- Karşılıksız devretme, ikiden çok görevli takas, karşı öneri, ret gerekçesi, mesajlaşma
- İleri bir seferi ya da gecikmiş işi takas etme, kalıcı takas (AS-15'e bağlı)
- Takas için puan ya da para; takas geçmişi ve sayıları

## Açık sorular
İki soru da para harcatmaz.

**AS-15. Takas tek seferi mi, kalıcı sorumluyu mu değiştirsin?**

| Seçenek | Artı | Eksi | Maliyet |
| --- | --- | --- | --- |
| A. Tek sefer (**öneri**) | "Bu hafta yapamıyorum" durumuna tam uyar; düzen kendiliğinden geri gelir | Kalıcı değişiklik için görev düzenlenir | Daha çok iş: sefere özel sorumlu gerekir |
| B. Kalıcı | Yapımı kolay; yalnızca iki sorumlu değişir | Geri dönmek için yeni takas ya da düzenleme gerekir, haftalık hak gider; unutulan takas düzeni bozar | En az iş |
| C. Her takasta sorulur | İkisini de karşılar | Her istekte bir karar daha; eş neyi kabul ettiğini karıştırabilir | En çok iş ve deneme |

Öneri A: kalıcı değişiklik bugün de görev düzenlemeden yapılabiliyor, eksik olan tek seferlik yoldur.

**AS-16. Oyun haftayı doldurursa takas sonraki sprinte kalabilir mi?**

| Seçenek | Artı | Eksi | Maliyet |
| --- | --- | --- | --- |
| A. Takas, oyun denenip bitince başlar; yetişmezse Sprint 6'nın ilk işi olur (**öneri**) | Oyun eksiksiz çıkar; karardaki sıra korunur | Takas gecikebilir | Ek iş yok |
| B. İkisi de Sprint 5'te, sprint uzar | Hepsi bir arada biter | Haftalık düzen bozulur, oyun da geç denenir | Ek iş yok, daha uzun sprint |
| C. Takas için ev sağlığı sonraya kalır | Takasın yetişme olasılığı artar | Plandaki oyun eksik kalır; kazanılan yer küçüktür | Biraz daha az iş |

Öneri A: takas oyundan bağımsız çalışır, sonradan gelmesi hiçbir şeyi bozmaz. Haftanın yükü yine ağır gelirse oyunda sona bırakılabilecek ilk parça ev sağlığıdır.

## Önerilen sıra ve iş taslakları
Bu işler kapsam onayından sonra GitHub'da açılır. Her birinde ilgili hikâyelerin kabul kriterleri ve `CLAUDE.md` içindeki bitti tanımı geçerlidir.

| Sıra | Rol | Kapsam | Kabul kriterleri | Bağımlılık |
| --- | --- | --- | --- | --- |
| 1 | design | Oyun ekranları: puan, yarış, teşekkür, hedef, ödül, ev sağlığı; yeni sekme yok | H26-H32'nin bütün hâlleri (açık, kapalı, boş, tek üye, hata) TR ve EN çizildi; kurucu onayladı | Kapsam onayı |
| 2 | backend | Puan, puanlı yarış, teşekkür | H26, H27, H28, H32.2, H32.7; eski kayıtlar dolduruldu; kapalıyken kişi puanı dönmüyor | 1 ile birlikte yürüyebilir |
| 3 | backend | Haftalık hedef, ödül, ev sağlığı | H29, H30, H31, H32.3-H32.7; hafta, saat dilimi ve hafta ortası değişiklik testleri | 2 |
| 4 | frontend | Puan, puanlı yarış, teşekkür | H26-H28, H32.1, H32.8-H32.10 | 1, 2 |
| 5 | frontend | Haftalık hedef, ödül, ev sağlığı | H29-H31, H32.1, H32.8-H32.10 | 1, 3, 4 |
| 6 | qa | Oyunun uçtan uca denemesi | İki telefon, oyun açık ve kapalı, hafta geçişi, ayrılma ve katılma; kurucu deneme listesi | 4, 5 |
| 7 | design | Takas: istek açma, karşılama kartı, işaret | H33-H35'in bütün hâlleri TR ve EN çizildi; kurucu onayladı | AS-15, 6 |
| 8 | backend | Takas isteği ve sefere özel sorumlu | H33.2-H33.5, H34.3-H34.7, H35; aynı anda istek ve sınır testleri. `assignee` kalıcı sorumlu olarak kalır, seferin sorumlusu ayrı alanda döner. Takas sürerken görevin yalnızca başlığını düzenlemek takası kalıcı yapmaz | AS-15, 6 |
| 9 | frontend | Takas akışı | H33-H35 | 7, 8 |
| 10 | qa | Takasın uçtan uca denemesi; #107'nin kapanışı | #107'nin kriterleri, bildirim yerine uygulama içi kartla | 9 |

Her işte dev-lead incelemesi vardır. 2, 3 ve 8 migration içerir ve kurucu merge eder. Ekran, tablo ya da fonksiyon değiştiren işler `docs/akislar.md` dosyasını aynı PR'da günceller.
