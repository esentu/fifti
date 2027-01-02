# Kurulum

Evi kuran kişide, kurduğu telefonda bir kez açılan üç adım. Hikâyeler: H36, H41. Tasarım: #146, kullanan iş: #149. Kurulumun ilk iki adımı `hazir-gorevler.md` içindedir; bu dosya geçişleri ve 3. adımı anlatır.

| Adım | Ekran | Geri | Atlama |
| --- | --- | --- | --- |
| 1 | `pack.title` (`hazir-gorevler.md`) | "Bugün" | `setup.skip`: 3. adım |
| 2 | `field.assignee.label` (`hazir-gorevler.md`) | 1. adım, seçim durur | `setup.skip`: 3. adım, görev eklenmez |
| 3 | `today.invite.title` | "Bugün" | `setup.done`: "Bugün" |

- Başlığın üstünde `setup.step`: "Adım 1 / 3" (`caption`, `textMuted`). 1. adım atlanınca 3. adım yine "Adım 3 / 3" yazar.
- Geri düğmesi, kenardan kaydırma ve Android geri tuşu aynı yere gider. Ev kurma formuna hiçbir yerden dönülmez; 3. adımdan 1. ve 2. adıma dönülmez.
- Atlamak ve geri dönmek onay sormaz. Alt menü üç adımda da yoktur.
- Kurulum yeniden açılmaz, yarım kaldığı hatırlatılmaz. Arka plandan dönünce aynı adım ve seçim durur; uygulama kapandıysa "Bugün" açılır (H36.5).
- Ev başka telefondan silinirse ya da kişi evden çıkarsa kurulum kapanır, ev seçimi açılır.
- **En kısa yol (H41.2):** `homeCreate.submit`, `pack.continue.*`, `assign.add.*`, `setup.done`: dört dokunuş. Son üçü hep ekranın altında, aynı yerdedir; kaydırmak gerekmez.

## 3. adım: ikinci kişiyi davet et

### Yerleşim
1. Üst satır: geri
2. `setup.step`, başlık `today.invite.title`
3. 2. adımdan gelindiyse sonuç kutusu (`hazir-gorevler.md`, "Sonuç")
4. Davet kartı
5. Oyunlaştırma kartı
6. Alt çubuk (`gorev-formu.md`): `setup.done`

Başlıkta "eşini" yazmaz; ev arkadaşı ve aile evleri de vardır (`metinler.md`, "Görev takası").

### Davet kartı
`ev-ekrani.md`deki kartın yenilemesiz hâli; kurallar H5 ile aynıdır.

| Hâl | Kart | `setup.done` |
| --- | --- | --- |
| Kod geçerli | `home.invite.title`, `home.invite.help`, kod, `home.invite.validUntil`, ana düğme `home.invite.share`, altında `setup.invite.later` (`caption`, `textMuted`, ortalı) | İkincil |
| Kişi ekran açıkken katıldı | `home.invite.title` ve kartın ortasında `setup.invite.joined`. Kart önceki yüksekliğini, ekran başlığını korur; oyunlaştırma satırı kaymaz | Ana |
| Kişi önceden katılmış | Başlık `setup.invite.complete`; kart `home.invite.title` ve `setup.invite.joined` kadar | Ana |
| Kodun süresi dolmuş (sunucu karar verir) | Kodun üstünde `home.invite.expired` (`danger`), kod `textMuted` ve seçilemez, `setup.invite.expiredHelp`. Paylaşma yok | Ana |

- Paylaşma menüsü kapatılınca mesaj çıkmaz, ekran değişmez. Paylaştıktan sonra da kişi kendisi ilerler.
- Kod başka telefondan yenilenirse yenisi kendiliğinden gelir. Kişi katılıp ayrılırsa kart süresi dolmuş hâline geçer.
- Ev bilgisi yenilenemezse son bilinen kod durur; ayrı yükleme hâli yoktur, çünkü kod ev kurma yanıtıyla gelir.

### Oyunlaştırma kartı (H36.7)
Kapalı gelen tek seçenek. Kartın tamamı dokunulur: `surface`, `outline` kenarlık, `radius.lg`. Solda `CheckCircle`, yanında `setup.game.on` (`label`), `setup.game.hint` (`caption`) ve `setup.game.shared` (`caption`, `textMuted`).

- Dokununca hemen kaydedilir, onay sorulmaz; yeniden dokununca kapanır. Kurallar `ayarlar.md`, "Oyunlaştırma" ile aynıdır.
- **Kaydediliyor:** Dairenin yerinde dönen gösterge, kart kapalı. `setup.done` ve paylaşma çalışır.
- **E8, E9:** Daire sunucudaki hâline döner; kartın içinde, yazının altında mesaj kutusu ve `common.retry`.
- **Beklemeden ilerlenirse:** İstek sürer. Başarısız olursa oyunlaştırma kapalı kalır, "Bugün"de mesaj çıkmaz; "Fifti ayarları" gerçek hâli gösterir.
- **Ayar henüz okunmadıysa:** Yeni evde kapalı görünür (AS-14). Diğer telefondan değişirse kendiliğinden değişir.
- Ödül sorulmaz. Kurulumun başka yerinde puan, hedef, ödül ya da sağlık sözü yoktur.

## Dar ekran ve büyük yazı
İçerik kayar, `setup.done` altta sabit kalır. Kod tek satırda kalır (`tema.md`, 1.3 sınırı). Oyunlaştırma dairesi ilk satırla hizalıdır.

## Ekran okuyucu
- Her adımda odak başlığa gelir, etiketi `setup.stepLabel`. 3. adımda sonuç kutusu başlıktan sonra okunur.
- 1. ve 3. adımdaki geri düğmesinin ipucu `setup.backHint`, `setup.skip` ipucu `setup.skipHint`.
- Kod `home.invite.codeLabel` ile harf harf okunur. Kişi katılınca `setup.invite.joined` bir kez duyurulur.
- Oyunlaştırma kartı `checkbox`, etiketi `setup.game.on`, ipucu iki açıklama; kaydederken `settings.game.saving`, bitince `settings.game.on` ya da `settings.game.off` duyurulur.
