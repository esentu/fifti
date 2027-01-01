# Ortak giderler (Sprint 3)

Kaynak: `docs/plan.md`, `docs/decisions.md`. İş: #64. Bu spec'i kullanan işler: #65, #66, #67, #69, #70.

**Hedef:** İki eş evin giderlerini aynı yere yazar, ayın toplamını ve bütçeden kalanı birlikte görür.

Numaralar `docs/specs/evden-ayrilma.md` dosyasından devam eder (H15, E16, G.9). E8, E9, E14 ve G.1-G.8 burada da geçerlidir.

**Önceki spec'lerde değişenler:** Alt menü dört sekme olur (H8.2). Evden ayrılma ve ev silme onayları giderleri de söyler (H13.4, H14.1).

**Sprint 4'te eklenenler:** Kategori toplamları ayrı bir özet ekranında gelir (`katki-ve-butce.md`, H22). Bu dosyadaki kurallar değişmez.

## Kavramlar

**Gider.** Ev için yapılmış bir harcamanın kaydıdır. Fifti para göndermez, almaz ve hiçbir banka hesabına bağlanmaz.

**Ödeyen.** Üyelerden biri ya da "Ortak hesap". "Ortak hesap", ikinizin ortak parasından ödendi demektir; yalnızca bir etikettir, hesap bilgisi sorulmaz.

**Ay.** Gider, tarihinin düştüğü takvim ayında sayılır; ne zaman yazıldığı önemli değildir. Bugün, evin saat dilimine göre sunucudan gelir (`gorevler-ve-bugun.md`, "Gün"). Gider tarihinin saati yoktur.

**Tutar.** Yalnızca TL. Kuruş cinsinden tam sayı olarak saklanır ve toplanır, yuvarlanmaz.

**Bütçe.** Evin bir ay için ayırdığı tek tutar. İsteğe bağlıdır ve evindir, kişinin değil.

## Hikâyeler

### H15. Gider ekleme
Evin bir üyesi olarak yaptığımız harcamayı hızlıca yazmak istiyorum ki ay sonunda ne harcadığımızı bilelim.

- **H15.1** "Giderler" ekranından gider eklenir. Alanlar: tutar, kategori, ödeyen, tarih, not.
- **H15.2** Tutar ve kategori seçmek yeterlidir. Tarih bugün, ödeyen ekleyen kişi olarak seçili gelir; not boş kalabilir. Kategori seçili gelmez.
- **H15.3** Tutar en az 0,01 TL, en çok 1.000.000,00 TL'dir. Boş, sıfır, eksi ve sınırı aşan tutar kaydedilmez; hata alanın altında görünür. Sunucu da reddeder.
- **H15.4** Tutar virgülle de noktayla da yazılabilir, iki dilde de aynı anlaşılır. Kural:
  1. Baştaki ve sondaki boşluk, "TL" ve "₺" atılır. Kalanda yalnızca rakam, virgül ve nokta olabilir.
  2. **Kuruş**, son ayraçtan sonraki bir ya da iki rakamdır. Ayraçtan önce en az bir rakam olmalıdır.
  3. **Binlik ayracı** isteğe bağlıdır. Kullanılırsa ilk grup 1-3 rakam, sonraki her grup tam 3 rakamdır ve hepsi aynı ayraçla ayrılır. Kuruş da varsa onun ayracı farklı olmalıdır.
  4. Tam kısım 0 ile başlamaz; yalnızca kendisi 0 olabilir (`0,50`).
  5. Bunlara uymayan yazım tahmin edilmez, reddedilir.

| Yazılan | Sonuç | Yazılan | Sonuç |
| --- | --- | --- | --- |
| `1250` | 1.250,00 TL | `0,500` | Ret: binlik grup 0 ile başlıyor |
| `12,5`, `12.5` | 12,50 TL | `1.250,000`, `1,250.000` | Ret: iki ayraç farklı, sonda üç rakam |
| `0,50`, `0.50` | 0,50 TL | `1250.500` | Ret: ilk grup dört rakam |
| `1250,5` | 1.250,50 TL | `,50`, `5,` | Ret: ayracın bir yanı boş |
| `1.250`, `1,250` | 1.250,00 TL | `01.250`, `007` | Ret: 0 ile başlıyor |
| `1.250,50`, `1,250.50` | 1.250,50 TL | `12,345,67`, `1.25.0` | Ret: gruplar kurala uymuyor |
| `1.000.000` | 1.000.000,00 TL | `12,3456` | Ret: sonda dört rakam |
| ` 45 TL `, `₺45` | 45,00 TL | `1 250`, `-5`, `1e3` | Ret: başka karakter |

  Yazım geçerliyse anlaşılan tutar kaydetmeden önce ekranda yazar. Sınırlar (H15.3) ondan sonra denetlenir; `0` ve `0,00` sınır hatası verir.
- **H15.5** Kategori sabit listeden seçilir: Market, Kira ve aidat, Faturalar, Yeme içme, Ev ihtiyaçları, Ulaşım, Çocuk, Eğlence, Diğer. Her kategoride isteğe bağlı kısa not yazılabilir.
- **H15.6** Not en çok 50 karakterdir; kenar boşlukları atılır, yalnızca boşluktan oluşan not boş sayılır. Not alanının yanında, notu evdeki herkesin ve eve sonradan katılanların da göreceğini söyleyen kısa bir bilgi her zaman görünür; metni #65'te yazılır.
- **H15.7** Tarih en geç bugün, en eski 12 ay önceki ayın ilk günüdür. Örnek: 26 Aralık 2026'da en eski tarih 1 Aralık 2025'tir. İleri tarih seçilemez. Sunucu iki sınırı da denetler ve ayrı bir hata adıyla reddeder; hata tarih alanının altında görünür (ör. form açıkken yıl ya da ay değişti).
- **H15.8** Ödeyen olarak diğer üye de seçilebilir. Tek üyeli evde kişinin kendisi ve "Ortak hesap" vardır.
- **H15.9** Kaydedince giderin hangi güne yazıldığı söylenir ve o ay açılır; geçmiş aya yazılan gider kaybolmuş görünmez.
- **H15.10** Düğmeye art arda basmak ya da yanıtı kaybolan isteği yinelemek ikinci gider oluşturmaz. Sunucu önce üyeliğe ve hedef eve, sonra istek kimliğine, en son tarih, ödeyen ve tutar gibi alanlara bakar; evden ayrılan kişi eski isteğini yineleyip gideri okuyamaz. Kaydedilmiş isteğin yinelemesi, arada ay değişse ya da ödeyen ayrılsa bile hatasız sonuçlanır. Gider bu arada silindiyse E16 döner, yeniden oluşmaz. Yanıt beklenirken form değiştirildiyse tek gider kalır ve son yazılanları taşır: ekleme aynı kimlikle yinelenir, yineleme yazma yapmaz, fark ardından düzenleme isteğiyle yazılır. Aynı bilgilerle ayrıca eklenen gider ise ikinci kayıttır; iki kez alışveriş yapılmış olabilir.

### H16. Ayın giderlerini görme
Evin bir üyesi olarak ayın giderlerini ve toplamını görmek istiyorum ki durumu ikimiz de bilelim.

- **H16.1** Alt menüde "Bugün", "Görevler", "Giderler", "Ev" vardır. Uygulama yine "Bugün" ile açılır.
- **H16.2** "Giderler" içinde bulunulan ayla açılır: ayın adı, toplam ve giderler. Sıra yeniden eskiye, aynı günde son eklenen üsttedir.
- **H16.3** Her giderde kategori, tutar, tarih, ödeyen ve varsa not görünür.
- **H16.4** Önceki aylara gidilir ve geri dönülür. En geri, 12 ay önceki ay ya da daha eskiyse en eski giderin ayıdır; ileri, içinde bulunulan aydır.
- **H16.5** Toplam, o ayın bütün giderlerinin toplamıdır ve iki telefonda aynıdır.
- **H16.6** Kişilerin toplamı, farkı, sırası ya da payı hiçbir yerde görünmez. Ödeyen yalnızca giderin kendi satırında, vurgusuz yazar.
- **H16.7** Hiç gider yoksa ekran ilk gideri eklemeye çağırır ve Fifti'nin yalnızca kaydettiğini söyler. Başka ayda gider var, bu ayda yoksa yalnızca o ayın boş olduğu yazar.
- **H16.8** Uygulama açıkken ay değişirse içinde bulunulan aya bakan ekran yeni aya geçer; geçmiş bir aya bakan ekran yerinde kalır.

### H17. Gideri düzenleme ve silme
Evin bir üyesi olarak yanlış yazılan gideri düzeltmek istiyorum ki toplam doğru olsun.

- **H17.1** İki üye de her giderin bütün alanlarını değiştirebilir ve gideri silebilir. Kaydı kimin eklediği ya da değiştirdiği gösterilmez.
- **H17.2** Tarih başka aya alınırsa gider o aya geçer, iki ayın toplamı da değişir. Kişi baktığı ayda kalır ve giderin hangi aya geçtiğini kısa bir bilgiyle görür.
- **H17.3** Kaydedince yalnızca **dokunulan** alanlar yazılır ve denetlenir. Dokunulan alan, kaydederken değeri formun açıldığı andakinden farklı olandır; değiştirilip eski değerine döndürülen alan dokunulmamış sayılır. Dokunulmayan alan eşin bu arada yaptığı değişikliği ezmez, sunucuda ne varsa o kalır. Hiçbir alana dokunulmadıysa kayıt değişmez.

| Form açıkken olan | Kişinin kaydettiği | Sonuç |
| --- | --- | --- |
| Eş tutarı 100'den 150 TL'ye değiştirdi | Yalnızca not | Tutar 150 TL, yeni not |
| Eş tarihi 3 Aralık'a aldı | Yalnızca tutar | Tarih 3 Aralık, yeni tutar |
| Gider 12 aydan eski | Yalnızca kategori | Kaydedilir, tarih sınırı denetlenmez |
| Gideri ödeyen eş ayrıldı | Yalnızca tutar | Kaydedilir, ödeyen "Evden ayrılan kişi" |
| Ödeyen olarak yeni seçilen eş ayrıldı | Ödeyen | E14, gider değişmez |

- **H17.4** İki kişi aynı alanı değiştirirse son kaydedilen geçerli olur, iki telefon da onu gösterir. Yanıtı kaybolan düzenleme yinelenince yeni bir yazma olmaz, giderin güncel hâli döner. İçerik değiştiyse uygulama yeni istek kimliği üretir; bütçede de böyledir (H18.7).
- **H17.5** Silme onay ister ve geri alınamayacağını söyler. Silinen gider listeden ve toplamdan çıkar. Tutarı, kategorisi, tarihi, ödeyeni ve notu sunucudan da silinir; yalnızca kaydın ve isteğin kimliği kalır.
- **H17.6** Bu sırada diğer kişinin sildiği gider kaydedilmek istenirse E16 görünür, gider yeniden oluşmaz ve liste yenilenir. Zaten silinmiş gideri silmek hata vermez.

### H18. Aylık bütçe
Evin bir üyesi olarak aylık bir bütçe belirlemek istiyorum ki ay bitmeden ne kaldığını görelim.

- **H18.1** Bütçe boş başlar ve zorunlu değildir. Bütçe yokken yalnızca toplam ve bütçe belirleme seçeneği görünür.
- **H18.2** İki üye de bütçeyi belirler, değiştirir ve kaldırır. En az 0,01 TL, en çok 10.000.000,00 TL'dir; tutar H15.4 gibi yazılır. Kaldırmak için ayrı bir seçenek vardır, 0 yazılmaz.
- **H18.3** İçinde bulunulan ayda bütçe ve kalan (bütçe eksi toplam) görünür.
- **H18.4** Bütçe değişene kadar her ay aynıdır; artan ya da aşan tutar sonraki aya geçmez.
- **H18.5** Geçmiş aylarda bütçe ve kalan görünmez, yalnızca toplam görünür. Bugünkü bütçe geçmiş bir ayı "aşılmış" göstermez.
- **H18.6** Bütçe tam bitince ve aşılınca durum sakin bir cümleyle yazar: "Bütçenin tamamı kullanıldı." ve "Bu ay bütçenin 320,00 TL üzerinde." Kırmızı renk, uyarı işareti, kişi adı ya da öğüt yoktur. Gider ekleme engellenmez.
- **H18.7** İki kişi aynı anda değiştirirse son kaydedilen geçerli olur. Yanıtı kaybolan istek yinelenince yeni bir yazma olmaz, güncel bütçe döner; eş arada değiştirdiyse onunki kalır. İstek ekrandaki evi hedefler; geç gelen istek kişinin sonraki evinin bütçesini değiştirmez.

### H19. İki telefonda görünme, ayrılma ve ev silme
Evin bir üyesi olarak giderlerin iki telefonda da güncel olmasını ve ev değişince ne olacağını bilmek istiyorum ki kayda güvenebileyim.

- **H19.1** Gider ekleme, düzenleme, silme ve bütçe değişikliği, iki telefonda da uygulama açık ve bağlantı varken diğer telefonda 5 saniye içinde, elle yenilemeden görünür. Haber tutar, kategori ya da not taşımaz.
- **H19.2** Canlı bağlantı koptuysa sekme açılınca, uygulama öne gelince, bağlantı dönünce ve aşağı çekilince güncellenir.
- **H19.3** İstek başarısız olursa yazılanlar formda kalır, E8 ya da E9 ve yeniden deneme seçeneği görünür. Çevrimdışı gider sonraya saklanmaz.
- **H19.4** Ayrılanın ödediği giderler evde kalır, toplam değişmez, adının yerinde "Evden ayrılan kişi" yazar. Aynı kişi eve dönerse adı yeniden görünür; hesabı silinirse kaydın kişiyle bağı da silinir. Kural H14.5 ile aynıdır. Bağı silinen gider "Ortak hesap" olarak görünmez: ödeyen her zaman şu üçünden biridir ve bunlar ayırt edilir: üye, ortak hesap, evden ayrılan kişi.
- **H19.5** Ayrılan kişi evin giderlerini ve bütçesini artık okuyamaz. Bütçe evde kalır.
- **H19.6** Ayrılan kişi yeni seçilemez. Yeni giderde ya da ödeyeni değiştirilen giderde seçilen kişi form açıkken ayrıldıysa E14 görünür, kişi yeniden seçer, öbür alanlar kalır. Ödeyene dokunulmadıysa E14 çıkmaz (H17.3).
- **H19.7** Ev silinince giderler ve bütçe de geri alınamaz biçimde silinir. Ayrılma onayı giderlerin evde kaldığını, ev silme onayı giderlerin de silineceğini söyler.
- **H19.8** Eve sonradan katılan ya da geri dönen kişi, evde olmadığı zamanın giderlerini, notlarını ve aylık toplamlarını da görür; evin güncel bütçesini de görür. İki telefonda liste ve toplam aynıdır.

### H20. Ev arkadaşı evleri
Ev arkadaşımla yaşayan biri olarak bu sürümde ne yapabileceğimi bilmek istiyorum ki yanlış bir hesap beklemeyeyim.

- **H20.1** Çift, aile ve ev arkadaşı evleri aynı ekranı ve özellikleri görür.
- **H20.2** Ev arkadaşı evinde "Giderler" ekranı, giderlerin kişiler arasında bölüşülmediğini tek bir kısa cümleyle söyler. Özelliğin ne zaman geleceğine söz verilmez.

## Hata durumları
Son yazım #65 içinde kesinleşir.

| No | Durum | TR | EN | Kullanıcı ne yapabilir |
| --- | --- | --- | --- | --- |
| E16 | Gider bu sırada silinmiş | Bu gider silinmiş. | This expense has been deleted. | Güncel listeyi görür |

## Bütün hikâyeler için
- **G.9** Metinler para gönderiliyormuş ya da biri diğerine borçluymuş gibi okunmaz. "Gönder", "öde", "borç", "alacak", "hesaplaş" gibi sözler ve İngilizce karşılıkları kullanılmaz; ödeyen geçmiş zamanla sorulur ("Kim ödedi?").
- **G.10** Kişi yalnızca kendi evinin giderlerini ve bütçesini okuyabilir ve değiştirebilir (G.3, G.7). Uygulama arayüzü atlanarak da test edilir.
- **G.11** Tutar, kategori, not ve bütçe, hata takibine ya da kullanım analitiğine gönderilmez.

## Kapsam dışı
- Bölüşme, pay, denge ve "Ödendi" notu
- Tekrarlayan giderler ve hatırlatma
- Ayrıntılı katkı ekranı, kategori toplamları, grafik ve aylar arası karşılaştırma
- Fiş fotoğrafı, dosya, dışa aktarma, arama ve süzme
- Kendi kategorisini ekleme, başka para birimi, iade ve eksi tutar
- Kişiye ya da kategoriye özel bütçe, geçmiş ayların bütçesi, artanı devretme
- Yalnızca bir kişinin gördüğü gider
- Silinen gideri geri getirme, değişiklik geçmişi
- Ev adı ve tipini değiştirme (AS-9): ev tipi bu sürümde giderleri etkilemediği için bölüşmeyle birlikte ele alınır

## Açık sorular
Açık soru yok. AS-12 (sonradan katılan ya da geri dönen kişi önceki giderleri görsün mü?) 2026-12-26'da kurucu kararıyla "evet" olarak kapandı: H19.8. Bilinen riski ve öbür ayrıntılar `docs/decisions.md` dosyasındadır.
