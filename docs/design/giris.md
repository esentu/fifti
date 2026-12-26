# Giriş

Hikâye: H2. Oturum yokken ilk açılan ekran.

## Yerleşim
1. 56px logo ve yanında `start.title`; altında `start.subtitle` (`textMuted`)
2. Başlık `signIn.title`
3. E-posta alanı
4. Şifre alanı (yardım metni yok)
5. Mesaj kutusu yeri
6. Ana düğme `signIn.submit`
7. `signIn.noAccount` ve metin düğmesi `signIn.goToSignUp`

"Şifremi unuttum" ve başka giriş yöntemi yoktur.

## Alanlar
| Alan | Klavye | Otomatik doldurma |
| --- | --- | --- |
| E-posta | `email-address`, büyük harf ve düzeltme kapalı, "ileri" | `autoComplete="email"`, `textContentType="username"` |
| Şifre | gizli, "git" | `autoComplete="current-password"`, `textContentType="password"` |

## Durumlar
- **Boş:** Alanlar boş. Klavye kendiliğinden açılmaz.
- **Alan hatası:** `field.email.required`, `field.email.invalid`, `field.email.rejected`, `field.password.required`. Şifre uzunluğu burada denetlenmez.
- **Yükleniyor:** Ana düğme, etiketi `signIn.submitting`.
- **Hata:** E2, E7 (Supabase Auth'un kendi deneme sınırı; H6.7'deki kod denemesi kuralı değildir), E8, E9 mesaj kutusunda. E2 hangi alanın yanlış olduğunu söylemez; alanların kenarlığı kırmızı olmaz.
- **Başarılı:** Evi olan "Bugün" ekranına (H8.1), olmayan ev seçimine gider. Geri hareketi girişe dönmez.

## Klavye açıkken
Ortak kurallar geçerli. Küçük telefonda logo ve alt başlık yukarı kayabilir; etiketli alanlar görünür kalır.

## Ekran okuyucu
Sıra yerleşimle aynı. `signIn.noAccount` ve yanındaki düğme ayrı okunur.
