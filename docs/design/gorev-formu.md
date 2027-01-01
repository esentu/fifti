# Görev formu

Görev ekleme ve düzenleme aynı ekrandır. Alt menüsü yoktur. Hikâyeler: H8.3, H9, H10.2-H10.6, H12.1. Kullanan iş: #31; son tamamlama bölümü #32.

## Yerleşim
1. Üst satır: solda metin düğmesi `common.cancel`
2. Başlık `taskForm.addTitle` ya da `taskForm.editTitle`
3. Başlık alanı `field.taskTitle.label`, yardım `field.taskTitle.hint`
4. Seçenek kutuları `field.repeat.label`, 2 sütun: `task.repeat.daily`, `weekly`, `monthly`, `asNeeded`
5. Yalnızca haftada bir: seçenek kutuları `field.weekday.label`, 4 sütun, pazartesiden başlar; görünen metin `weekday.short.*`, okunan `weekday.long.*`
6. Yalnızca ayda bir: seçenek kutuları `field.monthDay.label`, 1-31. 29, 30 ya da 31 seçiliyken altında `field.monthDay.shortMonths`
7. Seçenek listesi `field.assignee.label`: `task.assignee.together`, `task.assignee.me`, varsa diğer kişinin adı. Tek üyeliyken `together` satırının içinde `task.assignee.togetherLater` (`caption`)
8. Seçenek kutuları `field.difficulty.label`, 3 sütun: `task.difficulty.easy`, `medium`, `hard`. Oyunlaştırma açıkken her kutuda adın altında puanı (`points.count.*`, `caption`; seçilide `onPrimary`): 5, 10, 20 (H26.1, #110). Ekran okuyucu "Orta, 10 puan" okur. Zorluk değişince hedef ya da eski puanlar hakkında uyarı çıkmaz
9. Yalnızca düzenlemede: kart `taskForm.last.title`, kart `swap.form.title` (`gorev-takasi.md`; oyunlaştırma kapalıyken de), sonra `xl` boşlukla `taskDelete.action`
10. Alt çubuk: mesaj kutusu yeri ve ana düğme `taskForm.add` ya da `taskForm.save`

**Alt çubuk:** Düğme formun dibinde kaybolmasın diye ekranın altında sabittir; `background` zemin, üstte 1px `divider`, güvenli alanın üstünde. Klavye açılınca klavyenin üstüne çıkar: başlığı yazan kişi düğmeyi görür (#31). Düğmeye basınca klavye kapanır.

## Ön seçimler (H9.2)
Haftada bir, bugünün hafta günü, "Birlikte", orta. Ayda bir seçilince bugünün ayın kaçı olduğu seçili gelir. Bugünü sunucu verir. Tekrar değişip geri dönülürse önceki gün seçimi korunur.

Yalnızca başlık yazıp düğmeye basmak yeterlidir.

## Klavye
- Eklemede ekran açılınca odak başlık alanındadır; düzenlemede klavye kendiliğinden açılmaz.
- Cümle başı büyük, tuş "bitti": klavyeyi kapatır, formu göndermez. Kişi ön seçimleri görmeden görev eklemiş olmaz.

## Durumlar
- **Alan hatası:** `field.taskTitle.required`, `field.taskTitle.tooLong`; ekran alana kayar.
- **Yükleniyor:** Ana düğme, etiketi `taskForm.adding` ya da `taskForm.saving`; alanlar kapanır, `common.cancel` açık kalır.
- **Ekleme başarılı:** Form kapanır, açıldığı ekranda (`Bugün` ya da `Görevler`) `task.added` görünür: "Eklendi. İlk gün: 31 Aralık Perşembe."
- **Düzenleme başarılı:** Form kapanır; "Bugün" ya da "Görevler"de `task.saved`.
- **Tekrar ya da gün değişti (yalnızca düzenlemede):** `taskForm.ruleChange` (`caption`), kaydetmeden önce (H10.3). Haftada bir ve ayda birde gün seçiminin, her günde tekrar kutularının altındadır. "Gerektiğinde"de görünmez, çünkü günü yoktur. İlk değerlere dönülünce kalkar.
- **E8, E9:** Alt çubuktaki mesaj kutusunda; seçimler kalır. Aynı düğme aynı istek kimliğiyle yineler, ikinci görev oluşmaz (H9.8).
- **E12:** Form kapanır, açıldığı ekranda hata görünür, liste yenilenir.
- **E14:** Sorumlu listesinin altında hata; ayrılan kişi listeden kalkar, seçim boşalır ve kişi yeniden seçer. Diğer alanlar kalır. Ayrıldığı form açıkken öğrenilirse hata hemen yazar, "Kaydet" beklenmez. Seçmeden basarsa E14 metni yine görünür.
- **Vazgeç ve geri hareketi:** Sormadan çıkar, kaydetmez.
- **Boş durum:** Yoktur.
- **Düzenlenen görev yüklenemiyorsa:** Form, listedeki bilgiyle açılır; ayrı yükleme hâli yoktur.

## Son tamamlama (H12.1)
Kart, ne olduğunu her zaman söyler:

| Durum | İçerik |
| --- | --- |
| Hiç tamamlanmamış | `taskForm.last.none` |
| 24 saat içinde | Kimin yaptığı, tarih ve saat; ikincil düğme `task.undo` |
| 24 saatten eski | Kimin yaptığı, tarih ve saat; düğme kapalı, altında `taskForm.last.expired` |

- **Oyunlaştırma açıkken:** Kimin yaptığı `task.points.label` ile yazar; puansızsa altında `task.points.limit`. 24 saat içinde, diğer kişinin tek başına yaptığı işte `task.undo` üstünde ikincil düğme `thanks.action`; edilince yerinde `thanks.sent` (`caption`, `textMuted`). Teşekkürü alan kişide `thanks.received` ayrı satırda yazar. Hatalar kartın içindedir; kurallar `bugun.md`, "Puan ve teşekkür".
- Geri alma hemen yapılır, formdaki kaydedilmemiş değişiklikleri etkilemez. Kart bir önceki tamamlamaya ya da `none` metnine geçer, içinde bilgi kutusu `task.undone` görünür.
- E8, E9 ve E13 kartın içinde hata kutusundadır. E13'ten sonra düğme kapanır.
- Diğer kişi bu arada geri aldıysa hata gösterilmez (H12.4).
- Tarih ve saat **evin saat dilimindedir**, telefonunkinde değil; yolculukta "Bugün" ile farklı gün görünmez. `formatDate` evin dilimiyle (`timezone`) çağrılır.
- Sürenin dolduğuna sunucu karar verir.

## Silme (H10.4)
Telefonun uyarı penceresi: `taskDelete.confirmTitle`, `taskDelete.confirmBody`, düğmeler `common.cancel` (iptal türü) ve `taskDelete.action` (silme türü). Yükleniyor etiketi `taskDelete.deleting`. Başarılıysa form kapanır, açıldığı ekranda `taskDelete.done`. Zaten silinmişse sonuç aynıdır. E8, E9 silme düğmesinin üstünde.

## Ekran okuyucu
- Odak başlığa gelir; eklemede sonra başlık alanına geçer.
- Kutular ve liste `radiogroup`, seçenekler `radio`. Ayın günleri `field.monthDay.dayLabel` ile okunur.
- Tekrar değişince açılan gün seçimi odağı almaz; sıradaki öğedir.
