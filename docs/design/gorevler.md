# Görevler

Alt menünün ikinci sekmesi: evin bütün görevleri. Hikâyeler: H9.1, H9.5, H10. Kullanan işler: #25 (yalnızca boş hâl), #31.

## Yerleşim
1. Başlık satırı: `tab.tasks` (`title`), sağda metin düğmesi `task.add`; "Bugün"dekiyle aynı
2. Mesaj kutusu yeri
3. Tek kart, içinde görev satırları
4. **Hazır görevler girişi** (H40.2, #148): "Ayın özeti" girişi gibi tek satırlık kart; `pack.open` (`label`), altında `pack.openHint` (`caption`, `textMuted`), sağda "›". `hazir-gorevler.md` açılır. Listenin altındadır; her gün bakılan satırları aşağı itmez. Liste alınana kadar ve boş hâlde görünmez

**Satır:** Tamamı dokunulur, görev formunu düzenleme hâlinde açar; sağda "›". En az 44px, satırlar arası 1px `divider`.
- Başlık (`label`)
- Tekrar (`caption`, `textMuted`): `task.repeat.daily`, `task.repeat.weeklyOn`, `task.repeat.monthlyOn` ya da `task.repeat.asNeeded`
- Sorumlu işareti ve adı, "Bugün"deki gibi; takas edilmiş seferde "Sen (takas)"
- Gün (`caption`): geciktiyse `task.overdue`, değilse `task.next`. "Gerektiğinde" görevde yoktur.

**Sıra:** Gecikenler, sıradaki güne göre öbürleri, en sonda "Gerektiğinde"; eşitlikte başlığa göre. Buradan görev tamamlanmaz; tamamlama yeri "Bugün"dür.

Tarih, bugünse `date.today`, yarınsa `date.tomorrow`, değilse "31 Aralık Perşembe" / "Thursday, December 31". Bugünün hangi gün olduğu sunucudan gelir.

## Durumlar
- **Boş:** Boş durum kartı: `today.empty.title`, `tasks.empty.body`, ana düğme `today.empty.packs`, altında ikincil düğme `today.empty.add` (H40.1). Başlık satırındaki `task.add` görünmez. #25'te kart düğmesizdir. Davet kartı yalnızca "Bugün"dedir.
- **Yükleniyor, bağlantı yok, yenileme:** "Bugün"deki gibi.
- **Ekledikten sonra:** Mesaj kutusunda `task.added` (H9.5) ya da `task.addedAsNeeded`.
- **Hazır görevlerden sonra:** Aynı yerde `hazir-gorevler.md`, "Sonuç". Hepsi zaten listedeyse de bilgi kutusudur.
- **Düzenledikten sonra:** `task.saved` ya da `task.savedAsNeeded`. **Sildikten sonra:** `taskDelete.done`.
- **Görev bu sırada silinmiş (E12):** Hata kutusu üstte, liste yenilenmiş.

Bilgi kutuları ekrandan çıkınca kalkar.

## Ekran okuyucu
Satır tek düğme olarak okunur: başlık, tekrar, sorumlu, gün; ipucu `task.edit`. "›" gizlenir. Hazır görevler girişi tek düğmedir: `pack.open`, ipucu `pack.openHint`.
