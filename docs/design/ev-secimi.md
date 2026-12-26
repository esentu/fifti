# Ev seçimi

Akışın 2. adımı: oturum var, ev yok. Hikâyeler: H3, H4, H6; #57 (ayarlar düğmesi), #61 (başka telefondan katılma).

## Yerleşim
1. Üst satır: solda metin düğmesi `settings.title` (`ayarlar.md`), sağda `common.signOut`; "Ev" ekranıyla aynı. Sığmazsa ikincisi alt satıra iner.
2. Bilgi kutusu yeri (yalnızca ev silindikten ya da evden ayrıldıktan sonra)
3. 32px logo, başlık `homeChoice.title`, altında `homeChoice.subtitle`
4. Kart: `homeChoice.createTitle` + `homeChoice.createBody`
5. Kart: `homeChoice.joinTitle` + `homeChoice.joinBody`

İki kart eşit ağırlıktadır. Kart: `surface` zemin, `outline` kenarlık, `radius.lg`, tamamı dokunulur, sağda "›". Başlık `heading`, açıklama `body` ve `textMuted`.

Alt başlık ve kart metinleri, iki kişinin de ayrı ev kurmasını önlemek için kimin neyi seçeceğini söyler.

## Durumlar
- **Boş:** Ekranın kendisi boş durumdur.
- **Yükleniyor ve hata:** Ev bilgisi açılış ekranında alınır (`acilis.md`). Aşağıdaki okuma sessizdir, hatası gösterilmez.
- **Ev silindikten ya da evden ayrıldıktan sonra:** Bilgi kutusunda `homeDelete.done` ya da `homeLeave.done`. Başka ekrana gidip dönünce görünmez.
- **Başka telefondan eve katılma:** Kişi aynı hesapla başka telefondan eve katılır ya da ev kurarsa "Bugün" kendiliğinden açılır. Ev kurma, kodla katılma ve ayarlar ekranında da öyledir; yazılanlar bırakılır.
- **Fifti ayarları:** Aynı ayarlar ekranı açılır; geri dönünce bu ekrana gelinir.
- **Çıkış:** Onay sormaz, bağlantı olmasa da çalışır, giriş ekranını açar.

## Klavye açıkken
Metin alanı yoktur.

## Ekran okuyucu
Her kart tek düğme olarak okunur: etiket başlık, ipucu açıklama. "›" gizlenir.
