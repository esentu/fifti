# Aylık bütçe

"Giderler"deki `budget.set` ya da `budget.change` ile açılır; gider formu gibi kurulur, alt menüsü yoktur. Hikâye: H18. Kullanan iş: #69. Kalan, bitme ve aşılma "Giderler"dedir (`giderler.md`).

## Yerleşim
1. Üst satır: `common.cancel`
2. Başlık `budget.title`, altında `budget.subtitle` (`textMuted`)
3. Tutar alanı, etiketi `field.budget.label`; yazım, yardım ve hatalar gider formundaki gibi
4. Yalnızca bütçe varken, `xl` boşlukla: ikincil düğme `budget.remove`, altında `budget.removeHint` (`caption`, `textMuted`)
5. Alt çubuk: mesaj kutusu yeri ve ana düğme `budget.save`

Odak tutardadır. Bütçe varsa tutar yazılı gelir.

## Durumlar
- **Alan hatası:** `field.budget.required`; yazım ve sınır hataları `field.amount.*`. 0 yazılırsa `field.budget.tooSmall`: kaldırma düğmesini söyler.
- **Yükleniyor:** Basılan düğme; etiketi `budget.saving` ya da `budget.removing`. Öbür düğme ve alan kapanır.
- **Başarılı:** Ekran kapanır; "Giderler"de `budget.saved` ya da `budget.removed`. Yinelenen istekte mesaj sunucudaki bütçeye göre seçilir (H18.7).
- **Kaldırma onay sormaz:** Gider silinmez, bütçe yeniden yazılabilir.
- **E8, E9:** Alt çubukta; yazılan kalır.
- **Diğer kişi bu sırada değiştirdiyse:** Açık alan değişmez; kaydedilirse son kaydedilen geçerli olur.
- **Değiştirmeden kaydetme:** İstek gitmez, ekran kapanır.
- **Boş durum:** Bütçe yokken alan boştur.

## Ekran okuyucu
Sıra yerleşimle aynı. `budget.removeHint`, düğmenin ardından düz metin olarak okunur.
