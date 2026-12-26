# Kayıt

Hikâye: H1. Giriş ekranından açılır.

## Yerleşim
1. Üst satır: geri
2. Başlık `signUp.title`
3. Ad alanı, yardım `field.memberName.hint`
4. E-posta alanı
5. Şifre alanı, yardım `field.password.hint`
6. Mesaj kutusu yeri
7. Ana düğme `signUp.submit`
8. `signUp.haveAccount` ve metin düğmesi `signUp.goToSignIn`

Şifre ikinci kez sorulmaz; "Göster" düğmesi bu işi görür.

## Alanlar
| Alan | Klavye | Otomatik doldurma |
| --- | --- | --- |
| Ad | sözcük başları büyük, "ileri" | `autoComplete="given-name"`, `textContentType="givenName"` |
| E-posta | giriş ekranındaki gibi | giriş ekranındaki gibi |
| Şifre | gizli, "git" | `autoComplete="new-password"`, `textContentType="newPassword"` |

## Durumlar
- **Boş:** Alanlar boş, yardım metinleri görünür. Giriş ekranında yazılan e-posta buraya taşınır.
- **Alan hatası:** `field.memberName.required`, `field.memberName.tooLong`, `field.email.required`, `field.email.invalid`, `field.email.rejected`, `field.password.required`, `field.password.tooShort`.
- **Yükleniyor:** Ana düğme, etiketi `signUp.submitting`.
- **Hata:** E1 mesaj kutusunda, düğmesi girişe götürür ve yazılan e-postayı taşır. E7 (Supabase Auth'un kendi sınırı; H6.7 değildir), E8, E9 mesaj kutusunda.
- **Başarılı:** Ev seçimine gider. Geri hareketi kayda dönmez.

## Klavye açıkken
Ortak kurallar geçerli. Üç alan ve düğme küçük telefonda sığmaz; ekran odaktaki alana kayar.

## Ekran okuyucu
Sıra yerleşimle aynı. Yardım metinleri alanın ipucu olarak okunur, ayrıca durak olmaz.
