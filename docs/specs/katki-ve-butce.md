# Katkı ve bütçe: ayın özeti (Sprint 4)

Kaynak: `docs/plan.md`, `docs/decisions.md`. İş: #96. Bu spec'i kullanan işler: #97, #98, #99, #100.

**Hedef:** Evdekiler bir ayda paranın nereye gittiğini ve evde ne kadar iş bittiğini görür. Biten işler, evin oyunlaştırma ayarına göre kişi kişi yarış ya da ortak sayı olarak görünür; para hiçbir hâlde kişi kişi görünmez.

Numaralar `docs/specs/giderler.md` dosyasından devam eder (H21, G.12, AS-13, AS-14). E8, E9 ve G.1-G.11 burada da geçerlidir.

"CTO'ya öneri" diye işaretli kurallar, CTO onaylayınca `docs/decisions.md` dosyasına yazılır. "CTO kararı" yazanlar oradadır. Kurucunun karar vereceği tek konu AS-14'tür.

## Bu ekran neyi ekliyor

| Bilgi | Bugün | Bu sprintte |
| --- | --- | --- |
| Ayın toplamı, gider listesi | "Giderler"de var | Değişmez; toplam yeni ekranda da yazar |
| Aylık bütçe ve kalan | "Giderler"de var | Değişmez, yeni ekranda yinelenmez |
| Kategori toplamları | Yok | **Yeni** |
| Ay içinde evde tamamlanan iş sayısı | Yok | **Yeni**: oyunlaştırma açıksa kişi kişi, kapalıysa ortak |
| Oyunlaştırma ayarı | Yok | **Yeni** (H25) |

**Neden para kişi kişi değil, iş sayısı olabiliyor?** Yürürlükteki karar (#64), kişilerin ödediği toplamı, farkı ve payı göstermez; oyunlaştırma açık olsa da değişmez. Emekte kurucu kararı (AS-13) seçimi eve bırakır: yarış isteyen ev açar, istemeyen ev yalnızca ortak sayıyı görür. İş sayısı eksik bir ölçüdür; kısa ve uzun iş aynı sayılır, uygulamaya yazılmayan emek görünmez. Bu yüzden yarışın dili de kimseyi suçlamaz (H23.8).

## Kavramlar

**Ayın özeti.** Tek bir ayın evce görünümü. Adında "katkı" geçmez, çünkü kişilerin payını çağrıştırır. **CTO'ya öneri:** TR "Ayın özeti", EN "Month summary"; son yazım #97 içinde.

**Kategori toplamı.** O ay içinde aynı kategoriye yazılan giderlerin kuruş cinsinden toplamı. Ay kuralı giderlerle aynıdır: giderin tarihi geçerlidir.

**Tamamlanan iş.** Geri alınmamış bir tamamlama kaydı. Yapıldığı günün ayında sayılır; o gün evin saat dilimine göredir.

**Oyunlaştırma.** Evin açık ya da kapalı olan tek ayarı; `docs/plan.md` içindeki "oyun açık mı" alanıdır. Bu sprintte yalnızca biten işlerin görünüşünü belirler.

**Yarış görünümü.** Biten işlerin iki üye için ayrı ayrı sayıldığı hâl. **Ortak görünüm:** yalnızca evin toplam sayısının yazdığı hâl.

## Hikâyeler

### H21. Ayın özetini açma
Evin bir üyesi olarak ayın özetine giderlerden ulaşmak istiyorum ki listeyi tek tek toplamam gerekmesin.

- **H21.1** Özet, "Giderler" ekranından tek dokunuşla açılır; yeni sekme eklenmez. Ayrı bir ekrandır, geri düğmesi vardır ve geri hareketi çalışır (H8.3). **CTO'ya öneri:** alt menü dört sekme kalır, Sprint 5'in ekranlarına yer kalsın.
- **H21.2** Özet, "Giderler"de bakılan ayla açılır. Aylar arasında H16.4'teki sınırlarla gezilir. Geri dönülünce "Giderler" özette en son bakılan aydadır.
- **H21.3** Evde hiç gider ya da hiç görev olmasa da özet açılır.
- **H21.4** Uygulama açıkken ay değişirse içinde bulunulan aya bakan özet yeni aya geçer, geçmiş aya bakan yerinde kalır. Ayı evin saat dilimiyle sunucu belirler; telefonun saati ya da saat dilimi sonucu değiştirmez.
- **H21.5** Çift, aile ve ev arkadaşı evleri aynı özeti görür. Ev arkadaşı evinde, giderlerin kişiler arasında bölüşülmediğini söyleyen cümle (H20.2) burada da bir kez yazar.
- **H21.6** Tek üyeli evde özet aynı kurallarla çalışır. Metinler evde ikinci bir kişi varmış gibi konuşmaz ve eksik kişiyi hatırlatmaz.

### H22. Para nereye gitti
Evin bir üyesi olarak ayın harcamasını kategorilere göre görmek istiyorum ki bütçeyi birlikte konuşabilelim.

- **H22.1** Ayın toplamı ve altında, o ay gideri olan her kategori tutarıyla görünür. Gideri olmayan kategori yazılmaz.
- **H22.2** Kategori toplamlarının toplamı ayın toplamına kuruşu kuruşuna eşittir ve "Giderler"deki toplamla aynıdır. Hesap tam sayıyla yapılır.
- **H22.3** Sıra büyük tutardan küçüğedir. Eşit tutarlarda H15.5'teki kategori sırası geçerlidir; iki telefonda sıra aynıdır.
- **H22.4** Her kategoride, ayın toplamı içindeki yerini gösteren sade bir çubuk bulunabilir. Aynı bilgi tutar olarak da yazar. Yüzde yazılmaz. **CTO'ya öneri:** yuvarlanan yüzdeler 100 etmeyebilir; tutar yeter.
- **H22.5** Hiçbir kategori "çok" ya da "fazla" diye işaretlenmez; uyarı rengi, uyarı işareti ve tasarruf öğüdü yoktur.
- **H22.6** Ödeyen bu ekranda hiç görünmez. Ortak hesaptan ödenen ve evden ayrılan kişinin ödediği giderler de kategorilerine eklenir, ayrıca belirtilmez.
- **H22.7** O ay gider yoksa bunu söyleyen tek bir cümle görünür; 0,00 TL'lik kategori satırları görünmez.

Örnek: Market 1.200,00 + 300,50 TL, Faturalar 450,00 TL, Ulaşım 450,00 TL. Toplam 2.400,50 TL. Sıra: Market 1.500,50 TL, Faturalar 450,00 TL, Ulaşım 450,00 TL.

### H23. Evde biten işler
Evin bir üyesi olarak ay içinde evde ne kadar iş bittiğini, evimizin seçtiği biçimde görmek istiyorum ki emeğimiz de para kadar görünür olsun.

- **H23.1** Hangi görünümün çıkacağı:

| Durum | Görünüm |
| --- | --- |
| Oyunlaştırma kapalı | Ortak |
| Oyunlaştırma açık, evde iki üye var | Yarış |
| Oyunlaştırma açık, evde tek üye var | Ortak (CTO kararı) |
| Oyunlaştırma açık, ama bakılan ay şu anki iki üyeden birinin eve katıldığı aydan önce | Ortak. **CTO'ya öneri:** evde olmayan kişi 0 ile yarışmış görünmez; eve dönende son katılma geçerlidir |

- **H23.2** Ortak görünümde tek bir sayı yazar (ör. "Bu ay evde 42 iş tamamlandı."). Kişi adı, kişi sayısı, sıra ya da "birlikte / tek başına" ayrımı yoktur. **CTO kararı:** bu görünümde sunucu kişi kişi sayıyı hiç döndürmez.
- **H23.3** Yarış görünümünde iki üyenin adı ve o ay tamamladığı iş sayısı, ayrıca evin toplamı yazar. Yarış yalnızca iş sayısıyladır; puan yoktur (CTO kararı).
- **H23.4** Sayma kuralı:

| Durum | Evin toplamı | Yarışta kişinin sayısı |
| --- | --- | --- |
| Bir kişinin yaptığı iş | 1 | Yapana 1 |
| Birlikte yapılan iş | 1 | İkisine de 1 (CTO kararı) |
| "Gerektiğinde" görev aynı gün üç kez yapıldı | 3 | Her biri yapana 1 |
| Geç yapılan iş | Yapıldığı ayda 1 | Aynı |
| Geri alınan tamamlama | 0; eski ayın sayısı da azalır | Aynı |
| Sonradan silinen görevin tamamlamaları | Sayılmayı sürdürür, görevin adı görünmez | Aynı |
| Evden ayrılan ya da hesabını silen kişinin tek başına yaptığı iş | Sayılmayı sürdürür | Kimseye yazılmaz |
| Şu anki üyenin, ayrılan kişiyle birlikte yaptığı iş | 1 | Yalnızca şu anki üyeye 1 |

  Örnek: Ayşe 10, Barış 7 işi tek başına, 5 işi birlikte yaptı. Toplam 22, Ayşe 15, Barış 12.
- **H23.5** Kişi sayılarının toplamı evin toplamını tutmayabilir. O ay birlikte yapılan iş varsa, bunun iki kişiye de sayıldığı kısa bir cümleyle yazar.
- **H23.6** Evden ayrılan kişi yarışta yer almaz; adı, sayısı ya da "Evden ayrılan kişi" satırı görünmez (H14.5 ile uyumlu). Tek başına yaptığı iş o ayın toplamında varsa, toplamın evden ayrılan birinin yaptıklarını da içerdiği sayı verilmeden yazar. Aynı kişi eve dönerse kayıtları yeniden onun olur ve katıldığı aydan itibaren yarışta sayılır.
- **H23.7** Sayısı büyük olan üsttedir. Eşitlikte ikisi de aynı biçimde görünür, berabere oldukları yazar ve sıra iki telefonda aynıdır. İkisi de 0 ise yarış ve beraberlik yazmaz; toplam da 0 ise H23.9 geçerlidir, değilse yalnızca toplam ve H23.6'daki cümle görünür.
- **H23.8** Dil suçlamaz (CTO kararı): önde olan söylenebilir; geride olan için "geride", "kaybetti", "az" gibi söz, uyarı rengi, aradaki fark ya da öğüt yazmaz. Bitmemiş ayda kimse "kazandı" diye anılmaz. Yapılmayan ve geciken iş sayısı, önceki ayla fark iki görünümde de yoktur.
- **H23.9** Evin toplamı 0 ise iki görünümde de bunu söyleyen aynı sakin cümle görünür; görev yapmaya çağrı yoktur.
- **H23.10** Türkçe ve İngilizce metin 0, 1 ve daha büyük sayılarda doğru okunur (ör. "1 chore", "2 chores"). Ekran, Sprint 5'in özellikleri olmadan eksiksiz çalışır.

### H24. Güncel kalma, hata ve ev değişiklikleri
Evin bir üyesi olarak özetin iki telefonda aynı ve güncel olmasını istiyorum ki ona güvenebileyim.

- **H24.1** Gider ekleme, düzenleme, silme ile görev tamamlama, geri alma ve oyunlaştırma ayarı, iki telefonda da uygulama açık ve bağlantı varken açık özette 5 saniye içinde, elle yenilemeden görünür.
- **H24.2** Haber kaçtıysa özet açılınca, uygulama öne gelince, bağlantı dönünce ve aşağı çekilince güncellenir.
- **H24.3** Giderler ve biten işler birbirini bekletmez: biri okunamazsa öbürü görünür, okunamayanın yerinde E8 ya da E9 ve yeniden deneme seçeneği durur.
- **H24.4** Yüklenirken ya da hata varken "0", 0,00 TL veya boş ay cümlesi bir an bile görünmez. Bağlantı koparsa ekrandaki son bilgi kalır, güncellenemediği yazar.
- **H24.5** Ay hızla değiştirilirse geç gelen yanıt başka bir ayın bilgisini ekrana yazmaz.
- **H24.6** Biri evden ayrılınca kategori toplamları ve evin iş sayısı değişmez; ev tek üyeli kaldığı için ortak görünüm açılır. Ayrılan kişi evin özetini artık okuyamaz; yeni bir eve geçerse yalnızca yeni evinkini görür.
- **H24.7** Eve sonradan katılan ya da geri dönen kişi, evde olmadığı ayların özetini de görür. Giderlerde bu bir kurucu kararıdır (H19.8). **CTO'ya öneri:** evin iş sayısında da aynısı geçerli olsun. Katıldığı aydan önceki aylarda kişi kişi sayı görmez (H23.1).
- **H24.8** Ev silinince özetin dayandığı kayıtlar da silinir (H13.4, H19.7); yeni bir silme metni gerekmez.

### H25. Oyunlaştırma ayarı
Evin bir üyesi olarak yarışı açıp kapatmak istiyorum ki uygulama evimizin havasına uysun.

- **H25.1** "Fifti ayarları"nda oyunlaştırmayı açıp kapatan bir seçenek vardır; ne değiştireceği yanında kısaca yazar. Evi olmayan kişide görünmez.
- **H25.2** Ayar evindir, iki telefonda aynıdır (CTO kararı). Ekran bunu söyler ve ayar yalnızca bu telefonu etkileyen görünüm ve dilden ayrı durur.
- **H25.3** İki üye de onay sorulmadan değiştirebilir (CTO kararı). Kimin değiştirdiği gösterilmez.
- **H25.4** Değişiklik bütün ayların görünüşüne uygulanır; hiçbir kayıt silinmez ya da değişmez. Yeniden açılınca sayılar eksiksiz gelir.
- **H25.5** Değişiklik diğer telefonda, açık ayarlar ekranında ve açık özette 5 saniye içinde görünür. Kapatılınca açık özetteki kişi sayıları kalkar; kaçan haberde H24.2 geçerlidir.
- **H25.6** İstek başarısız olursa seçenek sunucudaki hâline döner, E8 ya da E9 ve yeniden deneme görünür. Çevrimdışı değişiklik sonraya saklanmaz.
- **H25.7** İki kişi aynı anda değiştirirse son kaydedilen geçerlidir. Yanıtı kaybolan isteğin yinelenmesi eşin sonraki seçimini ezmez; geç gelen istek kişinin sonraki evini etkilemez (H18.7 ile aynı kural).
- **H25.8** Tek üyeli evde de değiştirilebilir; yarışın ikinci kişi katılınca görüneceği yanında yazar.
- **H25.9** Üye ayrılınca ayar evde kalır, sonradan katılan aynı ayarı görür; ev silinince silinir. Üyesi olunmayan evin ayarı okunamaz ve değiştirilemez.

## Bütün hikâyeler için
- **G.12** Kategori toplamları, evin ve kişilerin iş sayıları hata takibine, kullanım analitiğine ya da uygulama günlüğüne yazılmaz (G.11 ile aynı kural).

## Veri: ne var, ne gerekiyor

| Bilgi | Durum |
| --- | --- |
| Ayın toplamı, giderlerin kategorisi ve tutarı, ay sınırları, bugün | Var: `get_expenses` ayın bütün giderlerini döner. Kategori toplamı için yeni sunucu işi gerekmez |
| Tamamlama kayıtları (gün, yapan, geri alınma) ve üyelerin katılma zamanı | Tabloda var, ama aylık sayılar API'den alınamaz. `get_tasks` yalnızca bugünküleri ve son tamamlamayı verir. **Sunucuda yeni bir okuma gerekir** |
| Oyunlaştırma ayarı | Yok. **Ev için saklanan yeni bir ayar, okunması ve değiştirilmesi gerekir** |
| Saklanan yeni kişisel bilgi | Gerekmez |
| Canlı haber | Var: `expenses_changed`, `tasks_changed`, `household_changed`. Ayar değişince haber gitmesi **yeni sunucu işidir** |

Okuma ve ayar migration ister; o PR'ı kurucu merge eder. Nasıl yapılacağı #98 içinde kararlaştırılır.

## Kapsam dışı
- **Kişi başına ödenen tutar,** pay, fark ve sıralama; oyunlaştırma açıkken de yoktur
- **Ev arkadaşı bölüşümü:** eşit ya da yüzdeyle bölme, denge, "Ödendi" notu (ayrı sprint, kurucu kararı)
- Puanlı yarış, teşekkür, haftalık hedef, ödül, ev sağlığı (Sprint 5). Zorluk bu yüzden yarışı etkilemez
- Kişiye özel oyunlaştırma ayarı, ayın birincisi için rozet, kutlama ya da bildirim
- **Aylar arası karşılaştırma ve eğilim grafiği.** CTO'ya öneri: sonraya kalsın. Bitmemiş ayı tam bir ayla karşılaştırmak yanıltır, birkaç aylık kayıt olmadan da az şey söyler. Aylar arasında elle gezilebilir
- Pasta ya da çizgi grafik; yalnızca H22.4'teki sade çubuk vardır
- Kategoriye dokunup giderlerini süzme, kategoriye özel bütçe
- İşlerin göreve, zorluğa ya da güne göre dökümü. CTO'ya öneri: sorumlusu belli görevde döküm, dolaylı bir kişi karşılaştırmasıdır
- Bütçe kurallarında değişiklik, geçmiş ayların bütçesi
- Yıllık özet, dışa aktarma, paylaşma, bildirim

## Açık sorular

**AS-14. Oyunlaştırma başlangıçta açık mı, kapalı mı olsun?** (kurucu kararı)

| Seçenek | Artısı | Eksisi |
| --- | --- | --- |
| **A. Yeni ve mevcut evlerde kapalı (öneri)** | Kişi kişi sayı ancak ev isteyince görünür; güncelleme kimseyi şaşırtmaz | Ayarı fark etmeyen ev yarışı hiç görmez |
| B. Yeni ve mevcut evlerde açık | Oyun hemen görünür | Kişiler seçmeden karşılaştırılır; mevcut evde güncellemeyle birden belirir |
| C. Yeni evlerde açık, mevcut evlerde kapalı | Yeni ev oyunu görür, mevcut ev şaşırmaz | Yeni evde yine sorulmadan açılır; iki ayrı başlangıç kuralı olur |

Cevap yalnızca başlangıç değerini etkiler; tasarımı bekletmez, #98 başlamadan gerekir.

**Kapanan:** AS-13 (emek nasıl görünsün?) 2026-12-27'de kurucu kararıyla kapandı: oyunlaştırma açıksa kişi kişi yarış, kapalıysa evin ortak sayısı (H23, H25).
