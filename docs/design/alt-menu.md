# Alt menü

Hikâyeler: H8, H16.1. Evi olan kullanıcının dört ana ekranını birbirine bağlar. Kullanan işler: #25, #67 (dördüncü sekme).

## Sekmeler

| Sıra | Metin | Ekran | İşaret |
| --- | --- | --- | --- |
| 1 | `tab.today` | `bugun.md` | Daire içinde onay |
| 2 | `tab.tasks` | `gorevler.md` | Üç satırlık liste |
| 3 | `tab.expenses` | `giderler.md` | Fiş |
| 4 | `tab.home` | `ev-ekrani.md` | Çatılı ev |

- Dört sekme eşit genişliktedir; yazı her zaman görünür, işaret tek başına kullanılmaz.
- Menü dört ana ekranda sabittir, içerikle kaymaz. Açılış, giriş, ev seçimi, kurulum, hazır görevler ve formlarda yoktur.
- Sayı rozeti yoktur. Tek nokta, yanıt bekleyen takas isteğidir (#126): başka sekme seçiliyken "Bugün" işaretinin sağ üstünde 10px `link` renginde daire, çevresinde 2px `surface`. Yazıyı ve işareti kaydırmaz. "Bugün" seçiliyken görünmez; orada kart ya da haber çubuğu vardır (`gorev-takasi.md`). İstek yanıtlanınca ya da kapanınca kalkar. Gönderenin bekleyen isteği ve sonuçlar nokta göstermez.

## Görünüm
- Zemin `surface`, üstte 1px `divider`. En az `size.tabBar` yüksek; altına telefonun güvenli alanı eklenir.
- Her sekmenin tamamı dokunulur. İçinde ortalı: 24px işaret, altında `spacing.xs` boşlukla yazı (`captionStrong`).
- **Seçili:** İşaretin arkasında 56x28 `primary` hap (`radius.pill`), işaret `onPrimary`, yazı `text`.
- **Seçili değil:** Hap yok, işaret ve yazı `textMuted`.
- **Basılıyken:** Saydamlık 0.6.
- Hap, seçimi renkten bağımsız olarak da gösterir. Mercan ve sarı menüde kullanılmaz.
- Yazının büyüme sınırı telefonun genişliğine göredir: o dildeki en uzun sekme adı bir sekmeye tek satırda sığana kadar, en çok 1.5 kat (`fit-words.ts`). Dört yazı da aynı sınırı kullanır, boyları farklı olmaz. İngilizcede 320 genişlikte 1,1-1,2, 375'te yaklaşık 1,3 kat olur; Türkçede biraz daha fazla. Sekme yükseklikle uyum sağlar, yazı kesilmez.
- İşaretler `View` ile çizilir, ek paket ya da görüntü gerekmez (24x24 alan, çizgi 2px):
  - Bugün: 20px daire çizgisi, içinde 45° döndürülmüş iki kenarlı onay işareti
  - Görevler: üç satır; her satırda 4px nokta ve 14x2 çizgi, satır arası 3px
  - Giderler: 16x20 çerçeve, köşesi 3px; içinde 8x2 iki çizgi, arası 3px. Para, kart ya da simge çizilmez: Fifti para taşımaz
  - Ev: 22 geniş, 10 yüksek dolu üçgen; altında 16x10 dolu gövde

## Davranış
- Açılışta, girişte, kurulum bitince ve eve katılınca "Bugün" seçilidir (H8.1, H36.3).
- Sekme değişince önceki ekranın kaydırma yeri korunur. Seçili sekmeye yeniden dokununca ekran başa kayar.
- Android geri tuşu: "Görevler", "Giderler" ve "Ev" ekranından "Bugün"e döner, "Bugün"de uygulamadan çıkar.
- Çıkış, ev silme ve evden ayrılma dört sekmeyi birlikte kapatır; geri hareketi bunlara dönmez (H8.5).
- Dört ana ekranda geri düğmesi yoktur, menü yerine geçer.

## Uygulama için gerekenler
Alt güvenli alanı menü ekler. `Screen` sekme içinde kendi alt güvenli alanını eklememelidir, yoksa altta çift boşluk kalır.

## Ekran okuyucu
- Kapsayıcı `accessibilityRole="tablist"`, sekmeler `tab`, `accessibilityState={{ selected }}`. Etiket sekme metnidir; işaret gizlenir. Nokta varken etiket `swap.tabLabel`; nokta belirince `swap.arrived` bir kez duyurulur.
- Sekme değişince odak yeni ekranın başlığına gelir.
