# Kodla katılma

Hikâye: H6. Ev seçiminden açılır.

## Yerleşim
1. Üst satır: geri
2. Başlık `homeJoin.title`, altında `homeJoin.subtitle`
3. Kod alanı, yardım `field.code.hint`
4. Mesaj kutusu yeri
5. Ana düğme `homeJoin.submit`

Evin adı ya da üyeleri bu ekranda hiçbir durumda gösterilmez (H6.8).

## Kod alanı
- Altı ayrı kutu değil, **tek metin alanı**: yapıştırma ve ekran okuyucu sorunsuz çalışır.
- Yazı `heading`, harf aralığı 4, ortalı, `minHeight` 60.
- Klavye: harf ve rakam, `autoCapitalize="characters"`, düzeltme ve otomatik doldurma kapalı, "git".
- `maxLength` konmaz: kenarında boşlukla yapıştırılan kodun son karakteri kesilirdi. Uzunluk, kenar boşlukları atıldıktan sonra denetlenir.
- Ekran açılınca odak buradadır; ekranın tek işi budur.

## Durumlar
- **Boş:** Alan boş.
- **Alan hatası:** 6 karakter değilse `field.code.length`; istek gönderilmez.
- **Yükleniyor:** Ana düğme, etiketi `homeJoin.submitting`.
- **Hata, alanın altında:** E3, E4. Kod silinmez, odak alana döner.
- **Hata, mesaj kutusunda:** E5 (düğmesi `homeJoin.createInstead`, ev kurmayı açar), E6 (düğmesi `common.goHome`), E7, E8, E9.
- **E7:** Düğme kapanmaz ve geri sayım gösterilmez; sınırı sunucu yönetir.
- **Yinelenen istek:** Katılma sunucuda tamamlandıysa hata gösterilmez, ev ekranı açılır (E.4).
- **Başarılı:** Ev ekranı iki üyeyle açılır; geri hareketi bu forma dönmez.

## Klavye açıkken
Klavye ekranla birlikte açılır; başlık, alan ve düğme küçük telefonda da (375x667) birlikte sığmalıdır.

## Ekran okuyucu
Alan etiketi `field.code.label`, ipucu yardım ya da hata metni.
