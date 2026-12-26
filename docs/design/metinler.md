# Metinler

Bütün ekranların metinleri. Anahtarlar öneridir; frontend, ekranı yapan işle birlikte `src/i18n/tr.json` ve `en.json` dosyalarına ekler. Ekranlarda bu tabloda olmayan metin kullanılmaz.

- Dil: sade, sıcak, "sen". Hata metni kişiyi suçlamaz, ne yapılacağını söyler.
- `%{ad}` yerine değer gelir. Türkçede değere ek getirilmez (`%{home}'i` gibi), çünkü ek ada göre değişir.
- `\n` satır sonudur.
- E1-E11 numaraları `docs/specs/hesap-ve-ev.md` içindedir.

## Açılış ve ortak

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `start.title` | Fifti | Fifti | Mevcut anahtar; logo yanındaki ad |
| `start.subtitle` | Ev işleri ve ortak giderler, birlikte. | Chores and shared expenses, together. | Mevcut anahtar; giriş ekranı |
| `common.loading` | Yükleniyor | Loading | Yalnızca ekran okuyucu |
| `common.back` | Geri | Back |  |
| `common.retry` | Yeniden dene | Try again | E8 ve E9 düğmesi |
| `common.signOut` | Çıkış yap | Sign out |  |
| `common.goHome` | Evime git | Go to my home | E6 düğmesi |

## Alanlar

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `field.email.label` | E-posta | Email |  |
| `field.email.required` | E-postanı yaz. | Enter your email. | H1.2 |
| `field.email.invalid` | Bu e-posta eksik görünüyor. Örnek: ad@example.com | This email looks incomplete. Example: name@example.com | H1.2 |
| `field.email.rejected` | Bu e-posta adresi kabul edilmedi. Başka bir adres dene. | This email address wasn't accepted. Try another one. | Biçim doğru ama sunucu adresi kabul etmiyor (`email_address_invalid`) |
| `field.password.label` | Şifre | Password |  |
| `field.password.hint` | En az 8 karakter. | At least 8 characters. | Yalnızca kayıt |
| `field.password.required` | Şifreni yaz. | Enter your password. | H1.2 |
| `field.password.tooShort` | Şifre en az 8 karakter olmalı. | Your password needs at least 8 characters. | H1.3, yalnızca kayıt |
| `field.password.show` | Göster | Show |  |
| `field.password.hide` | Gizle | Hide |  |
| `field.password.showLabel` | Şifreyi göster | Show password | Yalnızca ekran okuyucu |
| `field.password.hideLabel` | Şifreyi gizle | Hide password | Yalnızca ekran okuyucu |
| `field.memberName.label` | Adın | Your name |  |
| `field.memberName.hint` | Evdeki kişi seni bu adla görür. En fazla 20 karakter. | The person you live with will see this name. Up to 20 characters. |  |
| `field.memberName.required` | Adını yaz. | Enter your name. | H1.2 |
| `field.memberName.tooLong` | Ad en fazla 20 karakter olabilir. | Your name can be up to 20 characters. |  |
| `field.homeName.label` | Evin adı | Home name |  |
| `field.homeName.hint` | En fazla 30 karakter. | Up to 30 characters. |  |
| `field.homeName.required` | Evine bir ad ver. | Give your home a name. | H4.1, H4.2 (yalnızca boşluk da buraya düşer) |
| `field.homeName.tooLong` | Ev adı en fazla 30 karakter olabilir. | A home name can be up to 30 characters. | H4.2 |
| `field.homeType.label` | Evde kim yaşıyor? | Who lives here? |  |
| `field.homeType.required` | Sana uyan seçeneği seç. | Choose the option that fits you. | H4.1 |
| `field.code.label` | Davet kodu | Invite code |  |
| `field.code.hint` | 6 karakter. Büyük ya da küçük harf fark etmez. | 6 characters. Upper or lower case both work. | H6.2 |
| `field.code.length` | Kod 6 karakter olmalı. | The code needs to be 6 characters. | H6.3; boş alan da buraya düşer |

## Giriş

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `signIn.title` | Giriş yap | Sign in |  |
| `signIn.submit` | Giriş yap | Sign in |  |
| `signIn.submitting` | Giriş yapılıyor | Signing in | Yalnızca ekran okuyucu |
| `signIn.noAccount` | Hesabın yok mu? | New to Fifti? |  |
| `signIn.goToSignUp` | Hesap aç | Create an account |  |

## Kayıt

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `signUp.title` | Hesap aç | Create an account |  |
| `signUp.submit` | Hesap aç | Create account |  |
| `signUp.submitting` | Hesap açılıyor | Creating your account | Yalnızca ekran okuyucu |
| `signUp.haveAccount` | Hesabın var mı? | Already have an account? |  |
| `signUp.goToSignIn` | Giriş yap | Sign in | E1 kutusunda da kullanılır |

## Ev seçimi

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `homeChoice.title` | Nasıl başlamak istersin? | How would you like to start? |  |
| `homeChoice.subtitle` | İkinizden biri evi kurar, diğeri kodla katılır. | One of you sets up the home, the other joins with a code. |  |
| `homeChoice.createTitle` | Ev kur | Set up a home |  |
| `homeChoice.createBody` | Evi ilk sen açıyorsan. Paylaşman için bir davet kodu hazırlarız. | If you are the first one here. You will get an invite code to share. |  |
| `homeChoice.joinTitle` | Kodla katıl | Join with a code |  |
| `homeChoice.joinBody` | Evi paylaştığın kişi sana kod gönderdiyse. | If the person you live with sent you a code. |  |

## Ev kurma

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `homeCreate.title` | Evini kur | Set up your home |  |
| `homeCreate.submit` | Evi kur | Set up home |  |
| `homeCreate.submitting` | Ev kuruluyor | Setting up your home | Yalnızca ekran okuyucu |

## Kodla katılma

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `homeJoin.title` | Eve katıl | Join a home |  |
| `homeJoin.subtitle` | Evi paylaştığın kişinin gönderdiği kodu yaz. | Enter the code from the person you live with. |  |
| `homeJoin.submit` | Eve katıl | Join home |  |
| `homeJoin.submitting` | Eve katılıyorsun | Joining the home | Yalnızca ekran okuyucu |
| `homeJoin.createInstead` | Yeni ev kur | Set up a new home | E5 düğmesi |

## Alt menü

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `tab.today` | Bugün | Today | Ekran başlığı da aynı anahtarı kullanır |
| `tab.tasks` | Görevler | Tasks | Aynı |
| `tab.home` | Ev | Home |  |

## Bugün

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `today.empty.title` | Henüz görev yok | No tasks yet | Görevler ekranında da kullanılır |
| `today.empty.body` | Ev işleri, yapılacağı gün burada görünür. | Chores show up here on the day they need doing. |  |
| `today.invite.title` | İkinci kişiyi davet et | Invite the second person | Yalnızca tek üyeliyken |
| `today.invite.body` | Davet kodun Ev sekmesinde. | Your invite code is in the Home tab. |  |

## Görevler

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `tasks.empty.body` | Evin bütün görevleri burada durur. | All of your home's tasks live here. | Başlığı `today.empty.title` |

## Ev ekranı

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `home.type.couple` | Çift | Couple | Ev kurmadaki seçenek de aynı anahtarı kullanır |
| `home.type.family` | Aile | Family | Aynı |
| `home.type.housemates` | Ev arkadaşı | Housemates | Aynı |
| `home.members` | Evdekiler | At home |  |
| `home.you` | sen | you | Kendi adının yanındaki etiket |
| `home.youLabel` | %{name}, sen | %{name}, you | Yalnızca ekran okuyucu |
| `home.waiting` | İkinci kişi bekleniyor | Waiting for the second person |  |
| `home.complete` | İkiniz de buradasınız. | You are both here. |  |
| `home.invite.title` | Davet kodu | Invite code |  |
| `home.invite.help` | Kodu evi paylaştığın kişiye gönder. Katılınca ekranı aşağı çekip yenile. | Send this code to the person you live with. Once they join, pull down to refresh. |  |
| `home.invite.codeLabel` | Davet kodu: %{code} | Invite code: %{code} | Yalnızca ekran okuyucu; kod harf harf, aralarında boşlukla verilir |
| `home.invite.validUntil` | Son geçerlilik: %{date} | Valid until: %{date} | H5.2 |
| `home.invite.share` | Kodu paylaş | Share code |  |
| `home.invite.shareMessage` | Fifti'de evimize katıl. Davet kodu: %{code}\nSon geçerlilik: %{date} | Join our home on Fifti. Invite code: %{code}\nValid until: %{date} | H5.3; paylaşım menüsüne giden metin |
| `home.invite.renew` | Kodu yenile | Get a new code |  |
| `home.invite.renewing` | Kod yenileniyor | Getting a new code | Yalnızca ekran okuyucu |
| `home.invite.renewHint` | Yenilersen eski kod artık çalışmaz. | If you get a new code, the old one stops working. | V-2 |
| `home.invite.renewed` | Yeni kodun hazır. | Your new code is ready. | Yenileme sonrası bilgi |
| `home.invite.expired` | Süresi doldu | Expired | H5.5 |
| `home.invite.expiredHelp` | Yenilersen 7 gün geçerli yeni bir kod alırsın. | Get a new code and it will work for 7 days. | H5.5 |

## Ev silme

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `homeDelete.action` | Evi sil | Delete home |  |
| `homeDelete.confirmTitle` | Ev silinsin mi? | Delete this home? |  |
| `homeDelete.confirmBody` | %{home} ve davet kodu silinir. Bu işlem geri alınamaz. Hesabın açık kalır; yeni bir ev kurabilir ya da kodla katılabilirsin. | %{home} and its invite code will be deleted. This can't be undone. You keep your account and can set up or join another home. |  |
| `homeDelete.cancel` | Vazgeç | Cancel |  |
| `homeDelete.confirm` | Evi sil | Delete home |  |
| `homeDelete.deleting` | Ev siliniyor | Deleting your home | Yalnızca ekran okuyucu |
| `homeDelete.done` | Ev silindi. | Your home was deleted. | Ev seçimi ekranında bilgi |

## Hatalar

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `error.emailTaken` | Bu e-postayla bir hesap var. Giriş yapabilirsin. | An account with this email already exists. You can sign in. | E1 |
| `error.wrongCredentials` | E-posta ya da şifre yanlış. | Incorrect email or password. | E2 |
| `error.codeInvalid` | Bu kod geçerli değil. Kodu kontrol edip yeniden dene. | This code isn't valid. Check it and try again. | E3 |
| `error.codeExpired` | Bu kodun süresi dolmuş. Evdeki kişiden yeni kod iste. | This code has expired. Ask the person who sent it for a new one. | E4 |
| `error.homeFull` | Bu evde zaten iki kişi var. | This home already has two people. | E5 |
| `error.alreadyInHome` | Zaten bir evdesin. | You're already in a home. | E6 |
| `error.tooManyAttempts` | Çok fazla deneme oldu. Biraz sonra yeniden dene. | Too many attempts. Try again later. | E7. Giriş ve kayıtta Supabase Auth'un kendi sınırı için de kullanılır |
| `error.offline` | İnternet bağlantısı yok. Bağlanıp yeniden dene. | No internet connection. Connect and try again. | E8 |
| `error.unexpected` | Bir sorun oluştu. Yeniden dene. | Something went wrong. Try again. | E9 |
| `error.renewHomeFull` | İkinci kişi eve katılmış. Yeni koda gerek kalmadı. | The second person has joined. You don't need a new code. | E11 |
| `error.deleteHomeFull` | İkinci kişi eve katıldığı için ev silinmedi. | The second person has joined, so the home wasn't deleted. | E10 |
