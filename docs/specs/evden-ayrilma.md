# Ev yönetimi ve evden ayrılma (Sprint 2)

Kaynak: #26, #9'daki telefon denemesi, `docs/decisions.md`. İş: #27. Bu spec'i kullanan işler: #28, #30, #26, #33.

**Hedef:** Evdeki kişi sayısı ne olursa olsun evin yönetildiği bir yer vardır ve yanlış eve katılan kişi çıkabilir.

Numaralar `docs/specs/gorevler-ve-bugun.md` dosyasından devam eder. Bu spec, `docs/specs/hesap-ve-ev.md` içindeki H5.6 ve H7.1'in "görünmez" kuralının yerine geçer.

## Hikâyeler

### H13. Ev yönetimi
Evin bir üyesi olarak evle ilgili işlemleri her zaman aynı yerde bulmak istiyorum ki neyi yapıp yapamayacağımı bileyim.

- **H13.1** Alt menüdeki "Ev" ekranında davet kodu, "Evden ayrıl" ve "Evi sil" evdeki kişi sayısından bağımsız olarak bulunur.
- **H13.2** O anda kullanılamayan işlem kapalıdır ve nedeni yanında yazar:

| İşlem | Tek üye | İki üye |
| --- | --- | --- |
| Davet kodu | Görünür, paylaşılır, yenilenir (H5) | Kod gösterilmez; evin dolu olduğu ve yeni koda gerek olmadığı yazar |
| Evden ayrıl | Kapalı; evde tek kişi olduğu, çıkmak için evi silebileceği yazar | Açık |
| Evi sil | Açık (H7) | Kapalı; evde iki kişi varken silinemediği, evden ayrılabileceği yazar |

- **H13.3** Sunucu, iki üyeli evi silme isteğini reddetmeyi sürdürür (H7.6, E10). Kimse diğerinin de içinde olduğu evi tek başına silemez.
- **H13.4** Ev silinince görevleri ve tamamlama kayıtları da silinir. Silme yine geri alınamaz; onay metni görevlerin de silineceğini söyler.

### H14. Evden ayrılma
İki kişilik evin bir üyesi olarak evden ayrılmak istiyorum ki yeni bir ev kurabileyim ya da başka bir eve katılabileyim.

- **H14.1** Ayrılmadan önce onay istenir. Onay metni şunları söyler: diğer kişi ve görevler evde kalır; ayrılan kişi bu evi artık göremez; dönmek için yeni davet kodu gerekir. Vazgeçilirse hiçbir şey değişmez.
- **H14.2** Ayrılan kişi "Ev kur / Kodla katıl" ekranına geçer ve ikisini de yapabilir. Hesabı açık kalır. Evin adını, üyelerini, görevlerini ve kodunu artık okuyamaz.
- **H14.3** Kalan kişi evde kalır, tek üyeli hâli görür ve yeni davet kodu alabilir. Ayrılanın bildiği eski kod çalışmaz.
- **H14.4** Ayrılanın sorumlu olduğu görevler silinmez, sorumlusu "Birlikte" olur. Gün, dönem ve gecikme değişmez.
- **H14.5** Ayrılanın tamamlama kayıtları evde kalır, tamamlanmış görev yeniden açılmaz. Adının yerinde "Evden ayrılan kişi" yazar. Sunucuda kaydın kime ait olduğu tutulur; aynı kişi eve yeniden katılırsa adı yeniden görünür. Hesap silinirse bu bağ da silinir.
- **H14.6** Son üye evden ayrılamaz, yalnızca evi silebilir; sunucu da ayrılma isteğini reddeder (E15). Üyesiz ev hiçbir durumda kalmaz.
- **H14.7** İki üye aynı anda ayrılmak isterse yalnızca ilki ayrılır. Diğeri E15 görür ve tek üyeli evde kalır.
- **H14.8** Yanıtı kaybolan ayrılma yinelenince hata görünmez, kişi "Ev kur / Kodla katıl" ekranına geçer. İstek belirli bir evi hedefler; geç gelen bir yineleme kişinin bu arada kurduğu ya da katıldığı evi etkilemez.
- **H14.9** Bağlantı yoksa ya da istek başarısızsa üyelik değişmiş sayılmaz; E8 ya da E9 ve yeniden deneme seçeneği görünür.

## Hata durumları

| No | Durum | TR | EN | Kullanıcı ne yapabilir |
| --- | --- | --- | --- | --- |
| E15 | Ayrılmak isteyen kişi evde tek kalmış | Evde tek kişi kaldın. Çıkmak için evi silebilirsin. | You're the only one left in this home. To leave, you can delete it. | Evi siler ya da kalır |

## Kapsam dışı
- Diğer kişiyi evden çıkarma
- Giderlerin ayrılmadan sonra ne olacağı; gider sprintinde ele alınır
- **Uygulama içinden hesap silme (AS-7).** Ertelendi: giriş kaydını sunucuda yetkili bir işlemle silmeyi, kimliği yeniden doğrulamayı ve ayrı güvenlik testlerini gerektirir, haftaya sığmaz. Mağaza şartıdır ve yayın öncesi listede durur; yayından önce ayrı hikâyeyle yapılır.
- Ev adı ve tipini değiştirme (AS-9): ev tipi para modunu etkiler, giderlerle birlikte ele alınır
- Uygulama içinde dil seçimi (AS-8): sonraki bir sprint

## Açık sorular
1. **Ayrılanın kayıtlarıyla bağı (gizlilik, H14.5).** Kişi evden ayrılınca tamamlama kayıtlarının kime ait olduğu sunucuda tutulsun mu?
   - Tutulursa kişi eve dönünce kayıtları yine onun olur. Kalan kişi adını görmez; bağ ancak hesap silinince kalkar.
   - Tutulmazsa daha az kişisel veri kalır, ama yanlışlıkla ayrılıp dönen kişinin kayıtları kalıcı olarak adsız olur.
   - **Öneri:** Tutulsun. H14.5 bu öneriye göre yazıldı; yanıt farklı olursa yalnızca H14.5 ve #30 değişir.
