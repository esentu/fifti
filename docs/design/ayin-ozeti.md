# Ayın özeti

"Giderler"den açılır: evin bir aydaki harcaması kategorilere göre ve evde tamamlanan iş sayısı. Hikâyeler: H21-H24 (`docs/specs/katki-ve-butce.md`). Tasarım işi: #97. Kullanan işler: #99, #100.

Ekran iki soruya cevap verir: para nereye gitti, evde ne kadar iş bitti? Kimin ödediğine ve kimin yaptığına cevap vermez. Kişi adı, üye işareti, pay, fark, yüzde, uyarı rengi ve öğüt hiçbir durumda yoktur.

**Ad:** TR "Ayın özeti", EN "Month summary".

## Giriş: "Giderler"
Özet kartının hemen altında, liste ya da boş durum kartının üstünde ayrı bir **giriş satırı** durur.

- Tek satırlık kart: zemin `surface`, kenarlık `outline`, `radius.lg`, iç boşluk `md`, `minHeight` 52. Solda `summary.title` (`label`), sağda "›" (`heading`, `textMuted`). Tamamı dokunulur.
- Bütçe düğmesiyle karışmasın diye özet kartının içine konmaz.
- Geçmiş ayda ve hiç gider yokken de görünür (H21.3).
- Bugünün tarihi sunucudan ilk kez gelene kadar görünmez (`expense.add` ile aynı kural). Tarih geldiyse, bakılan ay okunamasa da mesaj kutusunun altında görünür; iş sayısı yine açılabilir. Ay yüklenirken gizlenir, içerikle birlikte gelir.
- Bakılan ayla açılır. Dönünce "Giderler" özette en son bakılan aydadır (H21.2).

## Yerleşim
Yığın ekranıdır: alt menüsü yoktur, geri düğmesi ve geri hareketi çalışır.

1. Üst satır: geri düğmesi
2. Başlık `summary.title` (`title`)
3. **Ay satırı** ve geçmiş ayda `expenses.backToThisMonth`; "Giderler"dekiyle aynı bileşen ve aynı sınırlar
4. Mesaj kutusu yeri
5. **Para kartı**
6. **İş kartı**

2-5 arası `lg`, iki kart arası `md`. Kartlar: `surface`, `divider` kenarlık, `radius.lg`, iç boşluk `md`.

### Para kartı
1. `expenses.total` (`caption`, `textMuted`), altında toplam (`title`)
2. `md` boşlukla kategori satırları, aralarında `md`:
   - Solda `expense.category.*` (`body`), sağda tutar (`label`, bölünmez)
   - `xs` boşlukla altında **çubuk**
3. Ev arkadaşı evinde kartın en altında, her ayda ve bir kez: `expenses.notSplit` (`caption`, `textMuted`). Gider yokken de yazar; yüklenirken ve hata varken yazmaz.

- **Çubuk:** "Giderler"deki bütçe çubuğuyla aynı: 8px, `radius.pill`, zemin `divider`, dolu kısım `primary`. Dolu kısım kategori tutarı / ayın toplamı; en az 8px genişlikte çizilir ki küçük tutar da görünsün. Bütün kategorilerde aynı renktir.
- **Sıra:** Büyük tutardan küçüğe; eşitse formdaki kategori sırası (H22.3). Gideri olmayan kategori yazılmaz.
- Satırlar dokunulmaz; "›" yoktur.

### İş kartı
1. `summary.chores` (`caption`, `textMuted`)
2. `summary.choresCount` (`title`): "42 iş" / "42 chores". Sayı 0 ise yerinde `summary.noChores` (`body`)

Sayı tek başına durur: hedef, önceki ay, geciken iş, puan ya da açıklama yoktur. Metinde "bu ay" geçmez; geçmiş ayda da doğru okunur.

**AS-13:** Kart en alttadır ve ekranın başka hiçbir yeri ona başvurmaz. C seçilirse kart, `summary.chores*` ve `summary.noChores` düşer; giriş, yerleşim ve öbür metinler değişmez.

## Durumlar
İki kart birbirini beklemez; her birinin durumu ayrıdır (H24.3).

| Durum | Görünen |
| --- | --- |
| Dolu | İki kart |
| O ay gider yok | Para kartında `expenses.total`, altında `expenses.emptyMonth.title` (`body`). 0,00 TL ve kategori satırı yok |
| O ay iş yok | İş kartında `summary.noChores` |
| İkisi de yok | İki kart, ikisinde de kendi cümlesi. Logo, düğme ve çağrı yok |
| Yükleniyor | Kartların adı görünür (`expenses.total`, `summary.chores`), altında ortalı dönen gösterge |
| Bir bölüm okunamadı | O kartta ad, altında E8 ya da E9 kutusu ve `common.retry`. Öbür kart olağan görünür; düğme yalnızca bu bölümü okur |
| İkisi de okunamadı | Kart yok; mesaj kutusu yerinde tek kutu (biri E8 ise E8) ve `common.retry`, ikisini de okur. Ay satırı çalışır |
| Yenilenemedi, bilgi ekranda | Kartlar kalır; mesaj kutusu yerinde `summary.notUpdated` ve `common.retry`. E8 ve E9'da aynı metin |
| Tek üyeli ev | Aynı ekran; davet ya da ikinci kişiden söz edilmez |
| Ev arkadaşı evi | Aynı ekran, para kartında `expenses.notSplit` |

- Yüklenirken ya da hata varken 0, 0,00 TL ve boş ay cümleleri bir an bile görünmez (H24.4).
- **Yenileme:** Aşağı çekme. Diğer telefondaki değişiklik kendiliğinden gelir; gösterge ve mesaj çıkmaz, animasyon yoktur.

## Ay değiştirme
- Yeni ayın adı hemen yazar. Eldeki ay hemen görünür ve arkada yenilenir; ilk kez açılan ayda kartlar "yükleniyor" olur. Önceki ayın sayıları yeni ayın adı altında kalmaz.
- Geç gelen yanıt yalnızca kendi ayına yazılır (H24.5). Ay değişince mesaj kutusu kalkar.
- Ay dönerse içinde bulunulan aya bakan ekran yeni aya geçer, geçmiş aya bakan yerinde kalır (H21.4).

## Büyük yazı ve küçük telefon
Kurallar "Giderler"deki gibidir (`giderler.md`, `fit-words.ts`):

- Kategori adı ve tutar yan yana sığmıyorsa o satırda tutar adın altına, sola yaslı iner; çubuk en altta kalır. Her satır kendi içeriğine göre karar verir.
- Tutar bölünmez. Toplam normal boyda sığmazsa `heading` stiline iner.
- "42 iş" boşluktan alt satıra geçebilir, sayı bölünmez.
- Sınanacaklar: 320 genişlik; yazı 1, 1,235, 2 ve 3,1 kat; toplamda 22.000.000,00 TL; "Ev ihtiyaçları", "Household items"; dokuz kategorinin hepsi.

## Ekran okuyucu
- Giriş satırı tek düğmedir, etiketi `summary.title`. "›" gizlenir.
- Açılınca odak başlığa gelir. Sıra yerleşimle aynıdır.
- Para kartında ad ve toplam tek öğedir: "Evin toplamı, 4.800,00 TL". Her kategori satırı tek öğedir: "Market, 1.245,50 TL". Çubuk gizlenir.
- İş kartı tek öğedir: "Evde tamamlanan işler, 42 iş".
- Ay düğmeleri `expenses.previousMonth`, `expenses.nextMonth`. Ay değişince yeni ay, bilgiler gelince toplam ve iş sayısı bir kez duyurulur; odak düğmede kalır.
- Dönen göstergenin etiketi `common.loading`; iki kart birlikte yüklenirken bir kez duyurulur. Mesaj kutusu görününce okunur.
- Diğer telefondan gelen değişiklik duyurulmaz.

## Açık ve koyu tema
Yalnızca var olan tokenlar kullanılır, yeni token yoktur. Metinler `text` ve `textMuted`, ikisi de `surface` üstünde 4,5'in üzerindedir (`tema.md`). Çubuk süstür; aynı bilgi tutar olarak yazar.
