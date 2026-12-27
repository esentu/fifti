# Giderler

Alt menünün üçüncü sekmesi: evin bir aydaki giderleri ve toplamı. Hikâyeler: H16, H18.3-H18.6, H19, H20. Kullanan işler: #67 (liste), #69 (bütçe, canlı haber, ev arkadaşı cümlesi).

Ekran tek soruya cevap verir: bu ay evde ne harcadık? Kim ne kadar ödedi sorusuna cevap vermez.

## Yerleşim
1. Başlık satırı: `tab.expenses` (`title`), sağda metin düğmesi `expense.add`; "Görevler"dekiyle aynı
2. **Ay satırı** (`ortak-bilesenler.md`): solda "‹", ortada ay adı (`heading`, ortalı), sağda "›". Düğmeler 44x44, `link` renginde. Gidilecek ay yoksa düğme yerinde kalır, `textMuted` olur ve kapanır. Geçmiş ayda altında ortalı metin düğmesi `expenses.backToThisMonth`.
3. Mesaj kutusu yeri
4. **Özet kartı**
5. **Giriş satırı:** `summary.title`, "Ayın özeti"ni bakılan ayla açar. Görünümü ve ne zaman göründüğü `ayin-ozeti.md` içinde (#97)
6. **Liste kartı** ya da boş durum kartı

### Özet kartı

| Ne zaman | İçerik, sırayla |
| --- | --- |
| Bütçe yok | `expenses.total` (`caption`, `textMuted`), toplam (`title`); metin düğmesi `budget.set` |
| Bütçe var, para kaldı | Toplam; çubuk; `budget.left` ve `budget.amount` satırları; metin düğmesi `budget.change` |
| Bütçe tam bitti | Aynı, `budget.left` satırının yerinde `budget.usedUp` (`body`) |
| Bütçe aşıldı | Aynı, `budget.left` satırının yerinde `budget.over` (`body`) |
| Geçmiş ay | Yalnızca toplam. Bütçe, kalan, çubuk ve düğme yoktur (H18.5) |

- **Satır:** solda ad (`textMuted`), sağda tutar (`label`).
- **Çubuk:** 8px yüksek, `radius.pill`; zemin `divider`, dolu kısım `primary`. Kullanılan payı gösterir, dolunca dolu kalır. Süstür; aynı bilgi altında yazar.
- **Bitince ve aşılınca hiçbir renk değişmez.** Kırmızı, sarı, uyarı işareti, mesaj kutusu, kişi adı ve öğüt yoktur. Gider ekleme açık kalır.
- **Ev arkadaşı evinde** kartın en altında, her ayda `expenses.notSplit` (`caption`, `textMuted`). Öbür evlerde yoktur (H20.2).

### Liste kartı
Giderler güne göre toplanır, en yeni gün üsttedir. Gün adı (`captionStrong`, `textMuted`, başlık rolü): "26 Aralık Cumartesi". Aynı günde son eklenen üsttedir. Günün toplamı yazmaz.

**Satır:** Tamamı dokunulur ve formu açar; en az 44px, satırlar arası 1px `divider`.
- Sol: kategori (`label`), varsa not (`caption`), ödeyen (`caption`, `textMuted`)
- Sağ: tutar (`label`, bölünmez) ve "›"

**Ödeyen vurgusuzdur (H16.6):** `expense.paidBy.*` metni, renk ve üye işareti olmadan. Kişi toplamı, sayısı, payı, süzgeci ya da sırası bu ekranda ve başka hiçbir yerde yoktur.

| Ödeyen | Metin |
| --- | --- |
| Kendin | `expense.paidBy.me` |
| Diğer üye | `expense.paidBy.other` |
| Ortak hesap | `expense.paidBy.shared` |
| Evden ayrılan | `expense.paidBy.former` |

## Para, ay ve tarih

| | TR | EN |
| --- | --- | --- |
| Tutar | 1.250,50 TL | 1,250.50 TL |
| Ay | Aralık 2026 | December 2026 |
| Gün | 26 Aralık Cumartesi | Saturday, December 26 |

- Kuruş her zaman iki basamaktır. Simge "TL"dir ve iki dilde de sondadır; "₺" gösterilmez. Eksi tutar hiçbir yerde görünmez.
- Tutar kuruştan tam sayıyla yazılır; ondalık sayıya çevrilmez.
- Gün, sunucudan gelen saatsiz tarihtir; telefonun saat dilimine çevrilmez.
- Listede yıl yazmaz, ay adında zaten vardır. Formda ve mesajlarda gün bu yıldan değilse yıl da yazar: "26 Aralık 2025 Cuma" / "Friday, December 26, 2025".

## Durumlar
- **Uygulama açılınca** içinde bulunulan ay görünür. Sekme değişip dönülünce kişinin baktığı ay kalır. "Ayın özeti"nden dönülünce orada en son bakılan ay açıktır.
- **Yükleniyor:** Başlık ve ay satırı görünür, altında dönen gösterge. Toplam 0,00 TL ya da boş durum bir an bile görünmez. Daha önce açılmış aya dönünce eldeki liste hemen görünür, arkada yenilenir.
- **`expense.add`:** Bugünün tarihi sunucudan ilk kez gelene kadar görünmez.
- **Bağlantı yok, ay hiç alınmadı:** Mesaj kutusunda E8 ya da E9, düğmesi `common.retry`. Özet ve boş durum görünmez; ay satırı çalışır.
- **Bağlantı yok, ay ekranda:** Liste ve toplam kalır, üstte mesaj kutusu ve `common.retry`.
- **Yenileme:** Aşağı çekme. Diğer telefondaki değişiklik kendiliğinden gelir (H19.1).
- **Hiç gider yok:** Giriş satırının altında boş durum kartı: `expenses.empty.title`, `expenses.empty.body`, ana düğme `expenses.empty.add`. Başlık satırındaki `expense.add` görünmez.
- **Bu ayda yok, başka ayda var:** Kart, düğmesiz: `expenses.emptyMonth.title`. Açıklaması yoktur.
- **Ay değişti (H16.8):** İçinde bulunulan aya bakan ekran yeni aya geçer; geçmiş aya bakan yerinde kalır.
- **Gider bu sırada silinmiş (E16):** Hata kutusu üstte, liste yenilenmiş.

**Formdan sonra** bilgi kutusu, ekrandan çıkınca ya da ay değişince kalkar:

| İşlem | Açık kalan ay | Metin |
| --- | --- | --- |
| Ekleme | Giderin ayı (H15.9) | `expense.added` |
| Düzenleme | Baktığı ay | `expense.saved` |
| Tarihi başka aya alma | Baktığı ay (H17.2) | `expense.savedMoved` |
| Silme | Baktığı ay | `expenseDelete.done` |
| Bütçe kaydetme, kaldırma | Baktığı ay | `budget.saved`, `budget.removed` |

Yinelenen bütçe isteğinde mesaj sunucudaki bütçeye göre seçilir (H18.7).

## Büyük yazı ve küçük telefon
Sabit bir yazı katı yoktur; düzeni sığma belirler (`fit-words.ts`).

- **Gider satırı:** Sol taraftaki en uzun kelime, tutar yanındayken kalan yere sığmıyorsa tutar alta, sola yaslı iner; "›" sağda kalır. Her satır kendi içeriğine göre karar verir. `fit-words.ts` genişliği bilerek fazla tahmin eder; telefonun yazısı büyütülmemişken satır yalnızca gerçekten sığmıyorsa iner.
- **Özetteki ad ve tutar:** Yan yana sığmıyorsa alt alta gelir.
- **Tutar bölünmez:** Rakamın ortasından kesilmez, "TL" de alta düşmez; tutar "TL" ile birlikte tek kelime sayılır ve satıra sığana kadar büyür. Cümle içindeki (`budget.over`) ve formda anlaşılan tutar da böyledir; orada bütün cümle aynı boydadır. Toplamda kartın iç boşluğu, satırda "›" da hesaba katılır.
- Toplam normal boyda da sığmazsa (320 genişlikte 10 milyon TL dolayı) `heading` stiline iner.
- Sınanacaklar: yazı 1, 1,235, 2 ve 3,1 kat; satırda 25.000,00 ve 1.000.000,00 TL, toplamda 22.000.000,00 TL; "Household items", "Ev ihtiyaçları".
- Ay adı iki düğme arasında iki satıra inebilir: "Aralık" / "2026".

## Ekran okuyucu
- "‹" ve "›" etiketleri `expenses.previousMonth`, `expenses.nextMonth`. Ay değişince yeni ay ve toplam duyurulur, odak düğmede kalır.
- Özet kartı sırayla: toplam, kalan ya da cümlesi, bütçe. Çubuk gizlenir.
- Gider satırı tek düğmedir: kategori, tutar, gün, ödeyen, not; ipucu `expense.edit`. "›" gizlenir.
- Diğer telefondan gelen değişiklik duyurulmaz.
