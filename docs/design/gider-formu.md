# Gider formu

Gider ekleme ve düzenleme aynı ekrandır; görev formuyla aynı kurulur (`gorev-formu.md`): üst satırda `common.cancel`, altta sabit çubuk, alt menü yok. Hikâyeler: H15, H17, H19.3-H19.6. Kullanan iş: #67.

Tutarı yazıp kategoriye dokunmak yeterlidir.

## Yerleşim
1. Üst satır: `common.cancel`
2. Başlık `expenseForm.addTitle` ya da `expenseForm.editTitle`
3. **Tutar**, `field.amount.label`
4. **Kategori:** seçenek kutuları `field.category.label`, 2 sütun; bir kelime sığmazsa 1. Sıra: `expense.category.groceries`, `rent`, `bills`, `diningOut`, `household`, `transport`, `children`, `fun`, `other`
5. **Ödeyen:** seçenek listesi `field.payer.label`: `expense.payer.me`, varsa diğer kişinin adı, `expense.payer.shared` (satırın içinde `expense.payer.sharedHint`)
6. **Tarih**, `field.expenseDate.label`
7. **Not:** metin alanı `field.note.label`, yardım `field.note.hint`
8. Yalnızca düzenlemede, `xl` boşlukla: silme düğmesi `expenseDelete.action`
9. Alt çubuk: mesaj kutusu yeri ve ana düğme `expenseForm.add` ya da `expenseForm.save`

**Seçili gelenler:** Ödeyen "Ben", tarih bugün. Kategori seçili gelmez, not boştur.

**Notun yardımı** kimin göreceğini söyler: evdeki herkes, sonradan katılan da. Bu bilgi her zaman görünür (H15.6): alan hatalıysa hata yardımın yerine geçmez, üstünde yazar (`ortak-bilesenler.md`, "Metin alanı"). Uyarı gibi durmaz; ayrı kutu ya da onay yoktur.

## Tutar
- Metin alanı; yazı `heading`, sağ içte sabit "TL" (`textMuted`, okunmaz). Klavye `decimal-pad`. Eklemede odak buradadır.
- Yazılan metne dokunulmaz: yazarken nokta eklenmez, imleç oynamaz.
- Yazım anlaşılınca yardımın yerinde `field.amount.understood` görünür: "Kaydedilecek tutar: 1.250,00 TL". Anlaşılmıyorsa yardım `field.amount.hint` durur; yazarken hata çıkmaz.
- Düzenlemede tutar, uygulamanın dilinde binlik ayracı olmadan gelir: "1250,50" / "1250.50".

| Hata (düğmeye basınca) | Metin |
| --- | --- |
| Boş | `field.amount.required` |
| Anlaşılmayan yazım | `field.amount.invalid` |
| 0 | `field.amount.tooSmall` |
| Sınırın üstü | `field.amount.tooLarge` |

## Tarih
Yeni paket gerekmez: seçenek kutuları ve ay satırıyla yapılır.

1. Seçenek kutuları, 3 sütun; bir kelime sığmazsa 1: `date.todayOption`, `date.yesterdayOption`, `date.otherOption`
2. Altında seçili gün her zaman yazar (`caption`): "26 Aralık Cumartesi".
3. **"Başka gün"** seçilince altta açılır: ay satırı (`ortak-bilesenler.md`) ve o ayın günleri. Günler, görev formundaki ayın günleri gibi dizilir (320 genişlikte 5 sütun). Rakamlar en çok 2 kat büyür; en büyük yazıda liste tek sütuna inmez. Başta seçili günün ayı açıktır.
   - Yalnızca seçilebilen günler vardır; içinde bulunulan ay bugünde biter. Altında `field.expenseDate.hint`.
   - Ay değişince seçim değişmez; yeni güne dokununca değişir. Seçili gün başka aydaysa hiçbir kutu dolu değildir, 2. satır hangisi olduğunu söyler.
   - Ay satırı en eski seçilebilir ayda ve bu ayda durur.
4. "Bugün"e ya da "Dün"e dokununca bölüm kapanır.

- Seçilen gün tarihiyle tutulur: form gece yarısı açık kalırsa "Bugün" seçimi "Dün"e geçer, tarih değişmez.
- Düzenlemede bugün ya da dün değilse "Başka gün" açık gelir. Gider 12 aydan eskiyse en eski seçilebilir ay açılır; tarihe dokunulmadıysa kayıt eski tarihiyle kalır.
- **Sınır hatası (H15.7):** `field.expenseDate.outOfRange`, tarih bölümünün altında; ekran oraya kayar.

## Durumlar
- **Alan hatası:** Tutar, `field.category.required`, `field.note.tooLong`. Hepsi gösterilir, ekran ilkine kayar.
- **Yükleniyor:** Ana düğme, etiketi `expenseForm.adding` ya da `expenseForm.saving`; alanlar kapanır, `common.cancel` açık kalır.
- **Başarılı:** Form kapanır; "Giderler"de ne olduğu `giderler.md` içinde.
- **Hiçbir alana dokunulmadan kaydetme:** Form kapanır, mesaj gösterilmez.
- **E8, E9:** Alt çubukta; yazılanlar kalır, aynı düğme aynı istek kimliğiyle yineler. "Vazgeç"ten sonra liste yenilenir; istek sunucuda tamamlanmışsa gider orada görünür.
- **E16:** Form kapanır, "Giderler"de hata görünür, liste yenilenir.
- **Diğer telefondaki değişiklik** açık formu değiştirmez. Kaydedince yalnızca dokunulan alanlar yazılır (H17.3); eşin değişikliği kaydettikten sonra listede görünür.
- **Vazgeç ve geri hareketi:** Sormadan çıkar, kaydetmez.
- **Boş durum:** Yoktur.

## Ödeyen evden ayrılmışsa
- **Eski gider:** Listenin başında, seçili `expense.payer.former` satırı durur; ayrılanın adı yazmaz. Başka biri seçilebilir, kaydetmeden önce geri dönülebilir. Dokunulmazsa olduğu gibi kalır.
- **Yeni seçilen kişi form açıkken ayrıldıysa (E14):** `error.memberLeft` listenin altında; kişi listeden kalkar, seçim boşalır, öbür alanlar kalır. Seçmeden basarsa aynı metin yine görünür.
- Yeni giderde `expense.payer.former` hiç görünmez.

## Silme
Telefonun uyarı penceresi: `expenseDelete.confirmTitle`, `expenseDelete.confirmBody`, düğmeler `common.cancel` (iptal türü) ve `expenseDelete.action` (silme türü). Yükleniyor etiketi `expenseDelete.deleting`. Zaten silinmişse sonuç aynıdır, hata yoktur. E8, E9 silme düğmesinin üstünde.

## Ekran okuyucu
- Kutular ve ödeyen listesi `radiogroup`, seçenekler `radio`. Ayın günleri tam tarihle okunur: "26 Aralık Cumartesi".
- Anlaşılan tutar her tuşta duyurulmaz; alanın ipucudur ve alandan çıkınca bir kez duyurulur.
- "Başka gün" açılınca odak kutuda kalır, sıradaki öğe ay satırıdır. Seçili gün değişince duyurulur.
