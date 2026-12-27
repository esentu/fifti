# Katkı ve bütçe: ayın özeti (Sprint 4)

Kaynak: `docs/plan.md`, `docs/decisions.md`. İş: #96. Bu spec'i kullanan işler: #97, #98, #99, #100.

**Hedef:** Evdekiler bir ayda paranın nereye gittiğini ve evde ne kadar iş bittiğini, birbirleriyle karşılaştırılmadan görür.

Numaralar `docs/specs/giderler.md` dosyasından devam eder (H21, G.12, AS-13). E8, E9 ve G.1-G.11 burada da geçerlidir.

"CTO'ya öneri" diye işaretli kurallar, CTO onaylayınca `docs/decisions.md` dosyasına yazılır. Kurucunun karar vereceği tek konu AS-13'tür.

## Bu ekran neyi ekliyor

| Bilgi | Bugün | Bu sprintte |
| --- | --- | --- |
| Ayın toplamı, gider listesi | "Giderler"de var | Değişmez; toplam yeni ekranda da yazar |
| Aylık bütçe ve kalan | "Giderler"de var | Değişmez, yeni ekranda yinelenmez |
| Kategori toplamları | Yok | **Yeni** |
| Ay içinde evde tamamlanan iş sayısı | Yok | **Yeni** (AS-13) |

**Neden kişi kişi değil?** Yürürlükteki karar (#64), kişilerin ödediği toplamı, farkı ve payı göstermez; bu ekran da göstermez. Emekte de aynı kaygı var: iki kişilik evde "sen 12, o 5" yazısı bir sıralamadır. Üstelik eksik bir ölçüdür; beş dakikalık işle iki saatlik iş aynı sayılır, uygulamaya yazılmayan emek hiç görünmez. Bu yüzden katkı, evin ortak sayısı olarak gösterilir.

## Kavramlar

**Ayın özeti.** Tek bir ayın evce görünümü. Adında "katkı" geçmez, çünkü kişilerin payını çağrıştırır. **CTO'ya öneri:** TR "Ayın özeti", EN "Month summary"; son yazım #97 içinde.

**Kategori toplamı.** O ay içinde aynı kategoriye yazılan giderlerin kuruş cinsinden toplamı. Ay kuralı giderlerle aynıdır: giderin tarihi geçerlidir.

**Tamamlanan iş.** Geri alınmamış bir tamamlama kaydı. Yapıldığı günün ayında sayılır; o gün evin saat dilimine göredir.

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
Evin bir üyesi olarak ay içinde evde ne kadar iş bittiğini görmek istiyorum ki emeğimiz de para kadar görünür olsun.

Bu hikâye AS-13'teki A seçeneğine göre yazıldı.

- **H23.1** O ay evde tamamlanan iş sayısı tek bir sayı olarak görünür (ör. "Bu ay evde 42 iş tamamlandı.").
- **H23.2** Kişi adı, kişi başına sayı, pay, sıra ya da "birlikte / tek başına" ayrımı görünmez. Sunucunun yanıtında da kişi bilgisi bulunmaz.
- **H23.3** Sayma kuralı:

| Durum | Sayı |
| --- | --- |
| Birlikte yapılan iş | 1; iki kişi olması iki saymaz |
| "Gerektiğinde" görev aynı gün üç kez yapıldı | 3 |
| Geç yapılan iş | Düştüğü ayda değil, yapıldığı ayda 1 |
| Geri alınan tamamlama | 0; ay değiştikten sonra geri alınırsa eski ayın sayısı azalır |
| Sonradan silinen görevin tamamlamaları | Sayılmayı sürdürür, görevin adı görünmez |
| Evden ayrılan ya da hesabını silen kişinin tamamlamaları | Sayılmayı sürdürür, ayrıca belirtilmez |

- **H23.4** Yapılmayan, geciken ya da kaçan iş sayısı, hedef ve önceki ayla fark yazmaz. Puan, seri ve ödülden söz edilmez; ekran Sprint 5'in özellikleri olmadan eksiksiz çalışır.
- **H23.5** Sayı 0 ise bunu söyleyen sakin bir cümle görünür; suçlama ya da görev yapmaya çağrı yoktur.
- **H23.6** Türkçe ve İngilizce metin 0, 1 ve daha büyük sayılarda doğru okunur (ör. "1 chore", "2 chores").

### H24. Güncel kalma, hata ve ev değişiklikleri
Evin bir üyesi olarak özetin iki telefonda aynı ve güncel olmasını istiyorum ki ona güvenebileyim.

- **H24.1** Gider ekleme, düzenleme, silme ile görev tamamlama ve geri alma, iki telefonda da uygulama açık ve bağlantı varken açık özette 5 saniye içinde, elle yenilemeden görünür.
- **H24.2** Haber kaçtıysa özet açılınca, uygulama öne gelince, bağlantı dönünce ve aşağı çekilince güncellenir.
- **H24.3** Giderler ve biten işler birbirini bekletmez: biri okunamazsa öbürü görünür, okunamayanın yerinde E8 ya da E9 ve yeniden deneme seçeneği durur.
- **H24.4** Yüklenirken ya da hata varken "0", 0,00 TL veya boş ay cümlesi bir an bile görünmez. Bağlantı koparsa ekrandaki son bilgi kalır, güncellenemediği yazar.
- **H24.5** Ay hızla değiştirilirse geç gelen yanıt başka bir ayın bilgisini ekrana yazmaz.
- **H24.6** Biri evden ayrılınca toplamlar ve iş sayısı değişmez. Ayrılan kişi evin özetini artık okuyamaz; yeni bir eve geçerse yalnızca yeni evinkini görür.
- **H24.7** Eve sonradan katılan ya da geri dönen kişi, evde olmadığı ayların özetini de görür. Giderlerde bu bir kurucu kararıdır (H19.8). **CTO'ya öneri:** iş sayısında da aynısı geçerli olsun; sayı görev adı ya da kişi taşımaz ve iki telefon aynı kalır.
- **H24.8** Ev silinince özetin dayandığı kayıtlar da silinir (H13.4, H19.7); yeni bir silme metni gerekmez.

## Bütün hikâyeler için
- **G.12** Kategori toplamları ve iş sayısı hata takibine, kullanım analitiğine ya da uygulama günlüğüne yazılmaz (G.11 ile aynı kural).

## Veri: ne var, ne gerekiyor

| Bilgi | Durum |
| --- | --- |
| Ayın toplamı, giderlerin kategorisi ve tutarı, ay sınırları, bugün | Var: `get_expenses` ayın bütün giderlerini döner. Kategori toplamı için yeni sunucu işi gerekmez |
| Tamamlama kayıtları (gün, geri alınma) | Tabloda var, ama aylık sayı API'den alınamaz. `get_tasks` yalnızca bugünküleri ve son tamamlamayı verir. **Sunucuda yeni bir okuma gerekir** |
| Yeni tablo ya da saklanan yeni kişisel bilgi | Gerekmez |
| Canlı haber | Var: `expenses_changed`, `tasks_changed`, `household_changed` yeter |

Yeni okuma bir migration ister; o PR'ı kurucu merge eder. Nasıl yapılacağı #98 içinde kararlaştırılır.

## Kapsam dışı
- **Kişi başına** ödenen tutar, iş sayısı, pay, fark ve sıralama
- **Ev arkadaşı bölüşümü:** eşit ya da yüzdeyle bölme, denge, "Ödendi" notu (ayrı sprint, kurucu kararı)
- Puan, teşekkür, haftalık hedef, ödül, ev sağlığı (Sprint 5)
- **Aylar arası karşılaştırma ve eğilim grafiği.** CTO'ya öneri: sonraya kalsın. Bitmemiş ayı tam bir ayla karşılaştırmak yanıltır, birkaç aylık kayıt olmadan da az şey söyler. Aylar arasında elle gezilebilir
- Pasta ya da çizgi grafik; yalnızca H22.4'teki sade çubuk vardır
- Kategoriye dokunup giderlerini süzme, kategoriye özel bütçe
- İşlerin göreve, zorluğa ya da güne göre dökümü. CTO'ya öneri: sorumlusu belli görevde döküm, dolaylı bir kişi karşılaştırmasıdır
- Bütçe kurallarında değişiklik, geçmiş ayların bütçesi
- Yıllık özet, dışa aktarma, paylaşma, bildirim

## Açık sorular

**AS-13. Emek bu ekranda nasıl görünsün?** (kurucu kararı)

| Seçenek | Artısı | Eksisi |
| --- | --- | --- |
| **A. Yalnızca evin toplam sayısı (öneri)** | Emek görünür olur, kimse sıralanmaz; #64 kararıyla uyumlu | "Ben ne kadar yaptım?" sorusuna cevap vermez; küçük bir veritabanı değişikliği ister |
| B. Kişi kişi sayı | Yükün nasıl dağıldığı görünür | Rekabet ve suçlama hissi; kolay ve zor iş aynı sayılır; giderlerdeki kararla çelişir |
| C. Bu sprintte emek yok, yalnızca kategoriler | En küçük iş, veritabanı değişmez | Ekran yalnızca parayı anlatır; emek Sprint 5'e kalır |

Tasarım A'ya göre başlar ve H23 bölümü tek başına çıkarılabilir olur. C seçilirse H23 ve #98 düşer. B seçilirse spec ve tasarım yeniden ele alınır.
