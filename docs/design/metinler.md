# Metinler

Bütün ekranların metinleri. Anahtarlar öneridir; frontend, ekranı yapan işle birlikte `src/i18n/tr.json` ve `en.json` dosyalarına ekler. Ekranlarda bu tabloda olmayan metin kullanılmaz.

- Dil: sade, sıcak, "sen". Hata metni kişiyi suçlamaz, ne yapılacağını söyler.
- `%{ad}` yerine değer gelir. Türkçede değere ek getirilmez (`%{home}'i` gibi), çünkü ek ada göre değişir.
- `\n` satır sonudur.
- E1-E11 numaraları `docs/specs/hesap-ve-ev.md`, E12-E14 `gorevler-ve-bugun.md`, E15 `evden-ayrilma.md`, E16 `giderler.md`, E17-E18 `gorev-takasi.md` içindedir.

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
| `common.cancel` | Vazgeç | Cancel |  |
| `date.today` | bugün | today | `%{date}` yerine gelir |
| `date.tomorrow` | yarın | tomorrow | Aynı |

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
| `tab.expenses` | Giderler | Expenses | Aynı |
| `tab.home` | Ev | Home |  |

## Bugün

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `today.empty.title` | Henüz görev yok | No tasks yet | Görevler ekranında da kullanılır |
| `today.empty.body` | Ev işleri, yapılacağı gün burada görünür. | Chores show up here on the day they need doing. |  |
| `today.invite.title` | İkinci kişiyi davet et | Invite the second person | Yalnızca tek üyeliyken |
| `today.invite.body` | Davet kodun Ev sekmesinde. | Your invite code is in the Home tab. |  |
| `today.empty.packs` | Hazır görevlerden seç | Choose from ready-made tasks | H40.1; "Görevler"de de ana düğme |
| `today.empty.add` | Kendin ekle | Add your own | İkinci düğme; "Görevler"de de kullanılır (#31). #146 ile değişti, öncesinde "İlk görevi ekle" / "Add your first task" |
| `today.remaining` | Kalan iş: %{count} | Left to do: %{count} | Gecikenler ve bugünün işleri |
| `today.section.overdue` | Gecikenler | Overdue |  |
| `today.section.due` | Bugünün işleri | Due today |  |
| `today.section.asNeeded` | Gerektiğinde | As needed |  |
| `today.section.done` | Bugün tamamlananlar | Done today |  |
| `today.dueOn` | Günü: %{date} | Due %{date} | Geciken satırda; tarih "24 Aralık Perşembe" / "Thursday, December 24" |
| `today.nothing.title` | Bugün yapılacak iş yok | Nothing to do today | H11.8 |
| `today.nothing.next` | Sıradaki: %{task}, %{date} | Next up: %{task}, %{date} | H11.8 |
| `today.allDone.title` | Bugünlük hepsi bitti | All done for today | H11.8 |
| `today.allDone.body` | Elinize sağlık. | Nice work. |  |

## Görevler

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `tasks.empty.body` | Evin bütün görevleri burada durur. | All of your home's tasks live here. | Başlığı `today.empty.title` |
| `task.add` | Görev ekle | Add task | Başlık satırındaki düğme |
| `task.edit` | Görevi düzenle | Edit task |  |
| `task.repeat.daily` | Her gün | Every day | Formda ve listede |
| `task.repeat.weekly` | Haftada bir | Once a week | Formda |
| `task.repeat.monthly` | Ayda bir | Once a month | Formda |
| `task.repeat.asNeeded` | Gerektiğinde | As needed | Formda ve listede |
| `task.repeat.weeklyOn` | Haftada bir, %{day} | Weekly on %{day} | Listede; `%{day}` `weekday.long.*` |
| `task.repeat.monthlyOn` | Ayda bir, ayın %{day}. günü | Monthly on day %{day} | Listede |
| `task.next` | Sıradaki gün: %{date} | Next: %{date} | H10.1 |
| `task.overdue` | Gecikti: %{date} | Overdue since %{date} | "Görevler" listesinde |
| `task.assignee.together` | Birlikte | Together |  |
| `task.assignee.me` | Ben | Me | Formda |
| `task.assignee.you` | Sen | You | Listelerde |
| `task.assignee.togetherLater` | İkinci kişi katılınca ikinizin olur. | It will belong to both of you once the second person joins. | H9.7 |
| `task.difficulty.easy` | Kolay | Easy |  |
| `task.difficulty.medium` | Orta | Medium |  |
| `task.difficulty.hard` | Zor | Hard |  |
| `task.choose.me` | Ben yaptım | I did it | H11.3 |
| `task.choose.together` | Birlikte yaptık | We did it together | H11.3 |
| `task.choose.togetherLater` | İkinci kişi katılınca kullanabilirsin. | You can use this once the second person joins. | H11.4 |
| `task.done.me` | Sen yaptın | Done by you |  |
| `task.done.other` | %{name} yaptı | Done by %{name} |  |
| `task.done.together` | Birlikte yapıldı | Done together | Üyelerden biri sonradan ayrılmış olsa da aynı |
| `task.formerMember` | Evden ayrılan kişi | someone who left the home | `task.done.other` içinde `%{name}` yerine (H14.5) |
| `task.undo` | Geri al | Undo | H12.1 |
| `task.undone` | Geri alındı. | Undone. | Duyuru ve formda bilgi |
| `task.completeLabel` | Tamamla: %{task} | Mark as done: %{task} | Yalnızca ekran okuyucu |
| `task.undoLabel` | Geri al: %{task} | Undo: %{task} | Yalnızca ekran okuyucu |
| `task.points.label` | %{done}, %{points} | %{done}, %{points} | "Sen yaptın, 10 puan"; `%{points}` `points.count.*`. Formda, "Gerektiğinde" alt satırında ve ekran okuyucuda |
| `task.points.limit` | Bugünlük puan sınırı doldu | Today's point limit is reached | H26.3; puansız tamamlamada puanın yerinde |
| `thanks.action` | Teşekkür et | Say thanks | H28.1 |
| `thanks.actionLabel` | Teşekkür et: %{task} | Say thanks: %{task} | Yalnızca ekran okuyucu |
| `thanks.sending` | Teşekkür gönderiliyor | Sending your thanks | Yalnızca ekran okuyucu |
| `thanks.sent` | Teşekkür ettin | You said thanks | H28.4 |
| `thanks.received` | Teşekkür aldın | Thanks received | H28.4; "Sen yaptın" yerine |
| `thanks.expired` | Bu işe artık teşekkür edilemiyor. | It's too late to say thanks for this one. | H28.3; süre dokunurken dolduysa |
| `task.added` | Eklendi. İlk gün: %{date}. | Added. First day: %{date}. | H9.5 |
| `task.addedAsNeeded` | Eklendi. Bugün ekranında, "Gerektiğinde" bölümünde. | Added. Find it on the Today screen, under "As needed". | H9.5 |
| `task.saved` | Kaydedildi. Sıradaki gün: %{date}. | Saved. Next: %{date}. |  |
| `task.savedAsNeeded` | Kaydedildi. | Saved. |  |

## Hazır görevler

Puan yalnızca oyunlaştırma açıkken, `swap.difficulty` ile satırın ayrıntısında yazar. Sayı 0 için ayrı anahtar vardır; 0 hiçbir düğmede ve sonuçta yazmaz.

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `pack.open` | Hazır görevler | Ready-made tasks | "Görevler"in altındaki giriş (H40.2) |
| `pack.openHint` | Listeden seçip birden ekle. | Pick from a list and add them together. | Girişin açıklaması |
| `pack.title` | Görevleri seç | Choose your tasks | Ekran başlığı; kurulumda ve "Görevler"den açılınca aynı |
| `pack.subtitle` | Evine uyanları işaretle. Adını, gününü, tekrarını ve zorluğunu sonra Görevler'den değiştirebilirsin. | Pick what fits your home. You can change the name, day, repeat and difficulty later in Tasks. | H37.7 |
| `pack.task.detail` | %{repeat} · %{difficulty} | %{repeat} · %{difficulty} | "Haftada bir, çarşamba · Orta". Oyunlaştırma açıkken `%{difficulty}` yerine `swap.difficulty`: "Orta, 10 puan" |
| `pack.listed` | Listede | On your list | H37.5; seçilemeyen satırda, adın yanında |
| `pack.selectAll` | Hepsini seç | Select all | H37.2; paket başlığında |
| `pack.clearAll` | Hepsini bırak | Clear all | H37.2; pakette seçilebilen her görev seçiliyken |
| `pack.allListed` | Hepsi listede | All on your list | Paketin bütün görevleri listedeyken düğmenin yerinde |
| `pack.groupLabel` | %{action}: %{pack} | %{action}: %{pack} | Yalnızca ekran okuyucu; hepsini seç ve hepsini bırak |
| `pack.selected.one` | %{count} görev seçili | %{count} task selected | Yalnızca ekran okuyucu; hepsini seçince ya da bırakınca duyurulur. Sayı 1 |
| `pack.selected.other` | %{count} görev seçili | %{count} tasks selected | Aynı; sayı 0, 2 ve üstü |
| `pack.continue.none` | Devam et | Continue | Seçim 0 iken; düğme kapalı |
| `pack.continue.one` | %{count} görevle devam et | Continue with %{count} task | Sayı 1 |
| `pack.continue.other` | %{count} görevle devam et | Continue with %{count} tasks | Sayı 2 ve üstü |
| `pack.noneSelected` | Devam etmek için en az bir görev seç. | Choose at least one task to continue. | H37.2, G.8; kapalı düğmenin nedeni |
| `pack.nothingLeft` | Hazır görevlerin hepsi zaten listende. | All of these tasks are already on your list. | Seçilebilecek görev kalmadıysa `pack.noneSelected` yerine |
| `assign.subtitle` | Dokunmazsan "Birlikte" kalır. | Tasks stay "Together" unless you change them. | 2. adım; başlığı `field.assignee.label` |
| `assign.later` | İkinci kişi katılınca ona da görev verebilirsin. | Once the second person joins, you can give them tasks too. | H38.2; yalnızca tek üyeliyken, `assign.subtitle` ardından |
| `assign.groupLabel` | Kim yapacak: %{task} | Who will do it: %{task} | Yalnızca ekran okuyucu |
| `assign.listed` | Artık listede, yeniden eklenmeyecek. | It's on your list now and won't be added again. | H37.6; sorumlu kutularının yerinde |
| `assign.pickAgain` | Yeniden seç | Choose again | E14; ayrılan kişinin kutusunun yerinde |
| `assign.add.none` | Görevleri ekle | Add tasks | Eklenecek görev kalmadıysa; düğme kapalı |
| `assign.add.one` | %{count} görevi ekle | Add %{count} task | Sayı 1 |
| `assign.add.other` | %{count} görevi ekle | Add %{count} tasks | Sayı 2 ve üstü |
| `assign.adding` | Görevler ekleniyor | Adding your tasks | Yalnızca ekran okuyucu |
| `assign.nothingLeft` | Seçtiklerinin hepsi artık listede. Geri dönüp başka görev seçebilirsin. | Everything you chose is on your list now. You can go back and choose other tasks. | H37.6, G.8; kapalı düğmenin nedeni |
| `assign.safeRetry` | Görevler iki kez eklenmez. | Your tasks won't be added twice. | H38.8; E8 ve E9 metninin ardından |
| `pack.added.one` | %{count} görev eklendi. | %{count} task added. | H38.10; sayı 1 |
| `pack.added.other` | %{count} görev eklendi. | %{count} tasks added. | Sayı 2 ve üstü |
| `pack.skipped.one` | %{count} görev zaten listedeydi. | %{count} was already on your list. | `pack.added.*` ardından; atlanan 1. Atlanan yoksa yazmaz |
| `pack.skipped.other` | %{count} görev zaten listedeydi. | %{count} were already on your list. | Atlanan 2 ve üstü |
| `pack.noneAdded.one` | Yeni görev eklenmedi, seçtiğin görev zaten listede. | Nothing new was added. The task you chose is already on your list. | Eklenen 0, atlanan 1; bilgi kutusu, hata değil |
| `pack.noneAdded.other` | Yeni görev eklenmedi, seçtiklerin zaten listede. | Nothing new was added. The tasks you chose are already on your list. | Eklenen 0, atlanan 2 ve üstü |

## Hazır görevlerin adları

Zorluk, tekrar ve gün `docs/specs/hazir-paketler-ve-kurulum.md` içindedir. Ad, ekleyenin o anki dilinde kaydedilir (H38.11).

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `pack.basics.title` | Temel ev işleri | Everyday basics | Paket adı |
| `pack.task.dishes` | Bulaşık | Do the dishes |  |
| `pack.task.cooking` | Yemek yapma | Cook dinner |  |
| `pack.task.trash` | Çöpü çıkarma | Take out the trash |  |
| `pack.task.laundry` | Çamaşır | Do the laundry |  |
| `pack.task.groceries` | Market alışverişi | Grocery shopping |  |
| `pack.task.vacuum` | Evi süpürme | Vacuum the house |  |
| `pack.task.bathroom` | Banyo temizliği | Clean the bathroom |  |
| `pack.cleaning.title` | Düzenli temizlik | Regular cleaning | Paket adı |
| `pack.task.dusting` | Toz alma | Dust the house |  |
| `pack.task.ironing` | Ütü | Do the ironing |  |
| `pack.task.kitchen` | Mutfak temizliği | Clean the kitchen |  |
| `pack.task.floors` | Yerleri silme | Mop the floors |  |
| `pack.task.sheets` | Çarşafları değiştirme | Change the bed sheets |  |
| `pack.task.fridge` | Buzdolabı temizliği | Clean the fridge |  |
| `pack.task.windows` | Camları silme | Clean the windows |  |
| `pack.kids.title` | Çocuklu ev | Home with kids | Paket adı |
| `pack.task.toys` | Oyuncakları toplama | Tidy up the toys |  |
| `pack.task.bedtime` | Çocuğu uykuya hazırlama | Get the kids ready for bed |  |
| `pack.task.lunchBox` | Beslenme hazırlama | Pack the lunch box |  |
| `pack.task.kidsLaundry` | Çocuk çamaşırı | Do the kids' laundry |  |
| `pack.task.kidsRoom` | Çocuk odasını toplama | Tidy the kids' room |  |
| `pack.petsPlants.title` | Evcil hayvan ve bitkiler | Pets and plants | Paket adı |
| `pack.task.petFood` | Mama ve su verme | Feed the pet |  |
| `pack.task.dogWalk` | Köpeği gezdirme | Walk the dog |  |
| `pack.task.litter` | Kedi kumunu temizleme | Clean the litter box |  |
| `pack.task.plants` | Çiçekleri sulama | Water the plants |  |

## Kurulum

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `setup.step` | Adım %{step} / %{total} | Step %{step} of %{total} | H36.2; başlığın üstünde |
| `setup.stepLabel` | %{title}. Adım %{step}, toplam %{total} | %{title}. Step %{step} of %{total} | Yalnızca ekran okuyucu; başlığın etiketi |
| `setup.skip` | Şimdilik geç | Skip for now | H36.2; 1. ve 2. adım |
| `setup.skipHint` | Görev eklenmez, davet adımı açılır. | No tasks are added. Opens the invite step. | Yalnızca ekran okuyucu |
| `setup.backHint` | Bugün ekranını açar. | Opens the Today screen. | Yalnızca ekran okuyucu; 1. ve 3. adımdaki "Geri" |
| `setup.invite.complete` | Artık iki kişisiniz | Now there are two of you | 3. adım, kişi ekran açılmadan katıldıysa başlık; öbür hâlde `today.invite.title` |
| `setup.invite.later` | Kodu sonra Ev sekmesinden de paylaşabilirsin. | You can also share the code later from the Home tab. | H36.6 |
| `setup.invite.joined` | %{name} eve katıldı. Koda gerek kalmadı. | %{name} joined your home. You don't need the code anymore. | H36.6 |
| `setup.invite.expiredHelp` | Ev sekmesinden yeni bir kod alabilirsin. | You can get a new code from the Home tab. | H36.6; kodun süresi dolduysa |
| `setup.game.on` | Oyunlaştırmayı aç | Turn on game mode | H36.7; kapalı gelir |
| `setup.game.hint` | Açarsan işler puan kazandırır; haftalık hedef, ödül ve ev sağlığı görünür. | When it's on, chores earn points and you see a weekly goal, a reward and home health. | H36.7 |
| `setup.game.shared` | Evdeki herkes için geçerlidir. Sonra Fifti ayarlarından değiştirebilirsin. | It applies to everyone at home. You can change it later in Fifti settings. | H25.2 |
| `setup.done` | Bugün'e geç | Go to Today | H36.3; 3. adım |

## Görev formu

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `taskForm.addTitle` | Yeni görev | New task |  |
| `taskForm.editTitle` | Görevi düzenle | Edit task |  |
| `taskForm.add` | Görevi ekle | Add task |  |
| `taskForm.adding` | Görev ekleniyor | Adding the task | Yalnızca ekran okuyucu |
| `taskForm.save` | Kaydet | Save |  |
| `taskForm.saving` | Kaydediliyor | Saving | Yalnızca ekran okuyucu |
| `field.taskTitle.label` | Ne yapılacak? | What needs doing? |  |
| `field.taskTitle.hint` | En fazla 50 karakter. | Up to 50 characters. |  |
| `field.taskTitle.required` | Göreve bir ad ver. | Give the task a name. | H9.3 |
| `field.taskTitle.tooLong` | Görev adı en fazla 50 karakter olabilir. | A task name can be up to 50 characters. | H9.3 |
| `field.repeat.label` | Ne sıklıkta? | How often? |  |
| `field.weekday.label` | Hangi gün? | Which day? |  |
| `field.monthDay.label` | Ayın hangi günü? | Which day of the month? |  |
| `field.monthDay.dayLabel` | Ayın %{day}. günü | Day %{day} | Yalnızca ekran okuyucu |
| `field.monthDay.shortMonths` | Bu günün olmadığı aylarda ayın son gününe gelir. | In months without this day, it falls on the last day. | H9.4; 29, 30, 31 |
| `field.assignee.label` | Kim yapacak? | Who will do it? |  |
| `field.difficulty.label` | Ne kadar zor? | How hard is it? | Oyunlaştırma kapalıyken puandan söz edilmez (H9.6); açıkken kutularda `points.count.*` (H26.1) |
| `taskForm.ruleChange` | Yeni gün düzeni bugünden başlar. | The new schedule starts today. | H10.3 |
| `taskForm.last.title` | Son tamamlama | Last completed |  |
| `taskForm.last.none` | Henüz tamamlanmadı. | Not completed yet. |  |
| `taskForm.last.expired` | 24 saatten uzun oldu, artık geri alınamaz. | It has been more than 24 hours, so this can't be undone. | H12.1 |
| `weekday.long.mon` | pazartesi | Monday |  |
| `weekday.long.tue` | salı | Tuesday |  |
| `weekday.long.wed` | çarşamba | Wednesday |  |
| `weekday.long.thu` | perşembe | Thursday |  |
| `weekday.long.fri` | cuma | Friday |  |
| `weekday.long.sat` | cumartesi | Saturday |  |
| `weekday.long.sun` | pazar | Sunday |  |
| `weekday.short.mon` | Pzt | Mon |  |
| `weekday.short.tue` | Sal | Tue |  |
| `weekday.short.wed` | Çar | Wed |  |
| `weekday.short.thu` | Per | Thu |  |
| `weekday.short.fri` | Cum | Fri |  |
| `weekday.short.sat` | Cmt | Sat |  |
| `weekday.short.sun` | Paz | Sun |  |

## Görev takası

Diğer kişiden "diğer kişi" ya da adıyla söz edilir; "eşin" yazılmaz, ev arkadaşı ve aile evleri de vardır.

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `swap.action` | Takas öner | Suggest a swap | H33; panelde ve formda |
| `swap.title` | Takas öner | Suggest a swap | Ekran başlığı |
| `swap.subtitle` | Bu işi, diğer kişinin bir işiyle bir seferliğine değiştirebilirsin. | You can trade this chore for one of the other person's, just this once. |  |
| `swap.yours` | Senin işin | Your chore |  |
| `swap.pick` | Hangi işle değişsin? | Which chore would you like instead? |  |
| `swap.empty.title` | Şu an değişilecek iş yok | Nothing to swap with right now | H33.2 |
| `swap.empty.body` | Diğer kişinin takasa uygun bir işi olunca burada görünür. | When the other person has a chore that can be swapped, it shows up here. |  |
| `swap.summary` | Takasın özeti | Your swap |  |
| `swap.you` | Sen yapacaksın | You'll do | Takas ikilisi |
| `swap.other` | %{name} yapacak | %{name} will do | Takas ikilisi |
| `swap.difficulty` | %{difficulty}, %{points} | %{difficulty}, %{points} | "Zor, 20 puan"; oyunlaştırma kapalıyken yalnızca zorluk |
| `swap.once` | Yalnızca bu sefer için geçerli; görevlerin sorumlusu değişmez. Kalıcı değişiklik için görevi düzenle. | This is just for this time; the chores stay assigned as they are. To change that for good, edit the task. | H33.3 |
| `swap.onceShort` | Yalnızca bu sefer için. | Just this once. | Karşılama kartı |
| `swap.seen` | %{name} isteği Fifti'yi açınca görür. | %{name} will see it when they open Fifti. | H34.2 |
| `swap.lastDay` | Yanıt için son gün: %{date}. | Last day to answer: %{date}. | H34.5; `date.today`, `date.tomorrow` ya da tarih |
| `swap.lastDayHint` | Sonra kendiliğinden kapanır. | After that it closes by itself. | Özette ve gönderenin kartında `swap.lastDay` ardından |
| `swap.left.one` | Bu hafta %{count} takas hakkın var | You have %{count} swap left this week | H33.5 |
| `swap.left.other` | Bu hafta %{count} takas hakkın var | You have %{count} swaps left this week | H33.5 |
| `swap.leftHint` | Gönderilen her istek bir hak kullanır, geri çeksen de. | Each request you send uses one, even if you take it back. | H33.4 |
| `swap.send` | İsteği gönder | Send request |  |
| `swap.sending` | İstek gönderiliyor | Sending your request | Yalnızca ekran okuyucu |
| `swap.sent` | İstek gönderildi. Yanıt gelene kadar Bugün ekranının altında durur. | Request sent. It stays at the bottom of the Today screen until there's an answer. |  |
| `swap.request` | Takas isteği | Swap request | Karşılama kartı |
| `swap.accept` | Kabul et | Accept | H34.1 |
| `swap.accepting` | Takas kabul ediliyor | Accepting the swap | Yalnızca ekran okuyucu |
| `swap.decline` | Bu sefer olmasın | Not this time | H34.1 |
| `swap.declining` | Yanıtın gönderiliyor | Sending your answer | Yalnızca ekran okuyucu |
| `swap.buttonLabel` | %{action}: %{mine}, %{theirs} | %{action}: %{mine}, %{theirs} | Yalnızca ekran okuyucu; kabul, ret ve geri çekme |
| `swap.accepted` | Takas tamam. İki iş bu seferlik yer değiştirdi. | It's a swap. The two chores have traded places, just this once. | İki kişide de; kartta, çubukta ve mesaj kutusunda |
| `swap.declined` | Tamam, görevler olduğu gibi kaldı. | Okay, the chores stay as they were. | Yanıtlayan görür |
| `swap.closed` | Bu istek kapandı. Görevler olduğu gibi kaldı. | This request is closed. The chores stay as they were. | Kişi yanıtlamadan kapandıysa ya da diğer kişi evden ayrıldıysa |
| `swap.failed` | Takas bu sefer olmadı. | The swap didn't work out this time. | H34.4; gönderene bir kez |
| `swap.arrived` | Takas isteği geldi | You have a swap request | Haber çubuğu |
| `swap.show` | Göster | Show | Haber çubuğu |
| `swap.ok` | Tamam | OK | Haber çubuğu |
| `swap.tabLabel` | %{tab}, takas isteği var | %{tab}, swap request waiting | Yalnızca ekran okuyucu; sekmedeki nokta |
| `swap.pending` | Yanıt bekleyen takas | Swap waiting for an answer | Gönderenin kartı |
| `swap.withdraw` | İsteği geri çek | Take back request | H33.6 |
| `swap.withdrawing` | İstek geri çekiliyor | Taking back your request | Yalnızca ekran okuyucu |
| `swap.withdrawn` | İstek geri çekildi. | Request taken back. | Gönderenin kartında |
| `task.assignee.swapped` | %{who} (takas) | %{who} (swap) | H34.3; "Sen (takas)" |
| `swap.form.title` | Takas | Swap | Görev formundaki kart; gönderenin kapanan kartının başlığı |
| `swap.form.body` | Bu sefer yapamayacaksan diğer kişinin bir işiyle değiştirebilirsin. | If you can't do it this time, you can trade it for one of the other person's chores. |  |
| `swap.form.mine` | Bu seferi takasla sende. | It's yours this time, through a swap. |  |
| `swap.form.theirs` | %{name} bu seferi takasla aldı. | %{name} has it this time, through a swap. |  |
| `swap.form.returns` | Sonraki seferde eski hâline döner. | It goes back to normal next time. | H35.1 |
| `swap.form.pendingHint` | Tekrarı, günü, sorumlusu ya da zorluğu değişirse istek kapanır. | If you change how often, which day, who does it or how hard it is, the request closes. | H35.4 |
| `swap.reason.single` | İkinci kişi katılınca kullanabilirsin. | You can use this once the second person joins. | H33.7 |
| `swap.reason.together` | Bu iş zaten ikinizin. | This one already belongs to both of you. | H33.2 |
| `swap.reason.asNeeded` | Belirli bir günü olmadığı için takas edilemez. | It has no set day, so it can't be swapped. | H33.2 |
| `swap.reason.overdue` | Günü geçtiği için takas edilemez. Diğer kişi yine tamamlayabilir. | Its day has passed, so it can't be swapped. The other person can still do it. | H33.2 |
| `swap.reason.pending` | Bu iş yanıt bekleyen bir takasta. | This chore is in a swap that's waiting for an answer. | H33.2 |
| `swap.reason.swapped` | Bu seferi zaten takas edildi. | It's already been swapped this time. | H33.2 |
| `swap.reason.unknown` | Takas bilgisi şu an alınamadı. | Can't check swaps right now. |  |
| `swap.reason.unsaved` | Önce değişikliklerini kaydet. | Save your changes first. |  |

## Görev silme

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `taskDelete.action` | Görevi sil | Delete task |  |
| `taskDelete.confirmTitle` | Görev silinsin mi? | Delete this task? |  |
| `taskDelete.confirmBody` | %{task} bütün listelerden kalkar. Bu işlem geri alınamaz. | %{task} will be removed from every list. This can't be undone. | H10.4 |
| `taskDelete.deleting` | Görev siliniyor | Deleting the task | Yalnızca ekran okuyucu |
| `taskDelete.done` | Görev silindi. | Task deleted. |  |

## Giderler

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `expenses.previousMonth` | Önceki ay | Previous month | Yalnızca ekran okuyucu |
| `expenses.nextMonth` | Sonraki ay | Next month | Yalnızca ekran okuyucu |
| `expenses.backToThisMonth` | Bu aya dön | Back to this month | Geçmiş ayda |
| `expenses.total` | Evin toplamı | Home total | H16.5 |
| `expenses.notSplit` | Giderler kişiler arasında bölüşülmez; yalnızca evin toplamı görünür. | Expenses aren't split between people; only the home total is shown. | H20.2; yalnızca ev arkadaşı evinde (#69) |
| `expenses.empty.title` | Henüz gider yok | No expenses yet | H16.7 |
| `expenses.empty.body` | Ev için harcadıklarınızı yazın, ayın toplamını birlikte görün. Fifti yalnızca kaydeder, para taşımaz. | Write down what you spend on your home and see the month's total together. Fifti only keeps a record; it never moves money. | H16.7 |
| `expenses.empty.add` | İlk gideri ekle | Add your first expense |  |
| `expenses.emptyMonth.title` | Bu ayda gider yok | No expenses in this month | H16.7; içinde bulunulan ayda da geçmiş ayda da |
| `expense.add` | Gider ekle | Add expense | Başlık satırındaki düğme |
| `expense.edit` | Gideri düzenle | Edit expense | Satırın ekran okuyucu ipucu |
| `expense.paidBy.me` | Sen ödedin | Paid by you |  |
| `expense.paidBy.other` | %{name} ödedi | Paid by %{name} |  |
| `expense.paidBy.shared` | Ortak hesaptan ödendi | Paid from the joint account |  |
| `expense.paidBy.former` | Evden ayrılan kişi ödedi | Paid by someone who left the home | H19.4 |
| `expense.added` | Eklendi: %{date}. | Added: %{date}. | H15.9 |
| `expense.saved` | Kaydedildi. | Saved. |  |
| `expense.savedMoved` | Kaydedildi. Bu gider artık şu ayda: %{month}. | Saved. This expense is now in %{month}. | H17.2; "Kasım 2026" / "November 2026" |

## Gider formu

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `expenseForm.addTitle` | Yeni gider | New expense |  |
| `expenseForm.editTitle` | Gideri düzenle | Edit expense |  |
| `expenseForm.add` | Gideri ekle | Add expense |  |
| `expenseForm.adding` | Gider ekleniyor | Adding the expense | Yalnızca ekran okuyucu |
| `expenseForm.save` | Kaydet | Save |  |
| `expenseForm.saving` | Kaydediliyor | Saving | Yalnızca ekran okuyucu |
| `field.amount.label` | Tutar | Amount |  |
| `field.amount.hint` | Örnek: 1250,50 | Example: 1250.50 | Virgül ve nokta iki dilde de anlaşılır (H15.4) |
| `field.amount.understood` | Kaydedilecek tutar: %{amount} | Will be saved as: %{amount} | H15.4; yazım anlaşılınca yardımın yerinde |
| `field.amount.required` | Tutarı yaz. | Enter the amount. | H15.3 |
| `field.amount.invalid` | Bu tutarı anlayamadık. Örnek: 1250,50 | We couldn't read this amount. Example: 1250.50 | H15.4 |
| `field.amount.tooSmall` | Tutar en az %{min} olmalı. | The amount needs to be at least %{min}. | H15.3; 0,01 TL |
| `field.amount.tooLarge` | Tutar en çok %{max} olabilir. | The amount can be up to %{max}. | H15.3: 1.000.000,00 TL; bütçede 10.000.000,00 TL |
| `field.category.label` | Ne için? | What was it for? |  |
| `field.category.required` | Bir kategori seç. | Choose a category. | H15.2 |
| `expense.category.groceries` | Market | Groceries |  |
| `expense.category.rent` | Kira ve aidat | Rent and fees |  |
| `expense.category.bills` | Faturalar | Bills |  |
| `expense.category.diningOut` | Yeme içme | Eating out |  |
| `expense.category.household` | Ev ihtiyaçları | Household items |  |
| `expense.category.transport` | Ulaşım | Transport |  |
| `expense.category.children` | Çocuk | Children |  |
| `expense.category.fun` | Eğlence | Fun |  |
| `expense.category.other` | Diğer | Other |  |
| `field.payer.label` | Kim ödedi? | Who paid? | G.9: geçmiş zaman |
| `expense.payer.me` | Ben | Me | Formda |
| `expense.payer.shared` | Ortak hesap | Joint account | Formda |
| `expense.payer.sharedHint` | Evin ortak parasından ödendiyse. | If it came from money you share. |  |
| `expense.payer.former` | Evden ayrılan kişi | Someone who left the home | Yalnızca eski giderde (H19.4) |
| `field.expenseDate.label` | Ne zaman? | When? |  |
| `date.todayOption` | Bugün | Today | Tarih kutusu |
| `date.yesterdayOption` | Dün | Yesterday | Aynı |
| `date.otherOption` | Başka gün | Another day | Aynı |
| `field.expenseDate.hint` | Bugüne kadarki günleri seçebilirsin. | You can choose any day up to today. | "Başka gün" açıkken |
| `field.expenseDate.outOfRange` | %{date} ile bugün arasında bir gün seç. | Choose a day between %{date} and today. | H15.7; en eski gün, yılıyla |
| `field.note.label` | Not | Note |  |
| `field.note.hint` | İstersen ekle, en fazla 50 karakter. Evdeki herkes görür, sonradan katılan da. | Optional, up to 50 characters. Everyone in the home can see it, including anyone who joins later. | H15.6, H19.8; hata varken de görünür |
| `field.note.tooLong` | Not en fazla 50 karakter olabilir. | A note can be up to 50 characters. | H15.6 |

## Gider silme

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `expenseDelete.action` | Gideri sil | Delete expense |  |
| `expenseDelete.confirmTitle` | Gider silinsin mi? | Delete this expense? |  |
| `expenseDelete.confirmBody` | %{category}, %{amount}. Listeden ve toplamdan çıkar. Bu işlem geri alınamaz. | %{category}, %{amount}. It will be removed from the list and the total. This can't be undone. | H17.5 |
| `expenseDelete.deleting` | Gider siliniyor | Deleting the expense | Yalnızca ekran okuyucu |
| `expenseDelete.done` | Gider silindi. | Expense deleted. |  |

## Bütçe

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `budget.set` | Aylık bütçe belirle | Set a monthly budget | Bütçe yokken |
| `budget.change` | Bütçeyi değiştir | Change budget |  |
| `budget.amount` | Bütçe | Budget | Satır adı, yanında tutar |
| `budget.left` | Kalan | Left | Aynı (H18.3) |
| `budget.usedUp` | Bütçenin tamamı kullanıldı. | The whole budget has been used. | H18.6 |
| `budget.over` | Bu ay bütçenin %{amount} üzerinde. | This month is %{amount} over the budget. | H18.6 |
| `budget.title` | Aylık bütçe | Monthly budget |  |
| `budget.subtitle` | Evin ortak bütçesi. Değiştirene kadar her ay aynı kalır. | Your home's shared budget. It stays the same every month until you change it. | H18.4 |
| `field.budget.label` | Bir ay için ne kadar? | How much for a month? |  |
| `field.budget.required` | Bütçeyi yaz. | Enter the budget. |  |
| `field.budget.tooSmall` | Bütçe en az %{min} olmalı. İstemiyorsan bütçeyi kaldırabilirsin. | The budget needs to be at least %{min}. If you don't want one, you can remove it. | H18.2; bütçe yokken `field.amount.tooSmall` |
| `budget.save` | Kaydet | Save |  |
| `budget.saving` | Bütçe kaydediliyor | Saving the budget | Yalnızca ekran okuyucu |
| `budget.remove` | Bütçeyi kaldır | Remove budget | H18.2 |
| `budget.removeHint` | Giderler ve toplam kalır. | Your expenses and total stay. |  |
| `budget.removing` | Bütçe kaldırılıyor | Removing the budget | Yalnızca ekran okuyucu |
| `budget.saved` | Bütçe kaydedildi. | Budget saved. |  |
| `budget.removed` | Bütçe kaldırıldı. | Budget removed. |  |

## Ayın özeti

Toplam, kategori ve boş ay metinleri "Giderler" ve "Gider formu" bölümlerindeki anahtarlardır.

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `summary.title` | Ayın özeti | Month summary | "Giderler"deki giriş ve ekran başlığı (H21) |
| `summary.chores` | Evde tamamlanan işler | Chores done at home | H23.1; kartın adı |
| `summary.choresCount.one` | %{count} iş | %{count} chore | H23.10; sayı 1 |
| `summary.choresCount.other` | %{count} iş | %{count} chores | H23.10; sayı 2 ve üstü |
| `summary.noChores` | Bu ayda tamamlanan iş yok | No chores completed in this month | H23.9; sayı 0, geçmiş ayda da |
| `summary.race.title` | Puan yarışı | Points race | Yarış görünümünün adı (H27) |
| `summary.race.leading` | %{name} önde | %{name} is in the lead | H23.7; içinde bulunulan ay |
| `summary.race.finishedAhead` | %{name} ayı önde bitirdi | %{name} finished the month ahead | Bitmiş ay |
| `summary.race.tied` | Şu an berabere | It's a tie right now | İçinde bulunulan ay |
| `summary.race.finishedTied` | Ay berabere bitti | The month ended in a tie | Bitmiş ay |
| `summary.race.together` | Birlikte yaptığınız işler ikinize de sayılır. | Chores you did together count for both of you. | H23.5; yalnızca şu anki iki üyenin birlikte yaptığı iş varsa |
| `summary.race.thanks` | Her teşekkür 2 puandır. | Each thank-you is worth 2 points. | H28.2; o ay şu anki iki üyeden birinin puanında teşekkür varsa |
| `summary.race.former` | Evin toplamında, evden ayrılan birinin yaptığı işler de var. | The home total also includes chores done by someone who left the home. | H23.6 |
| `summary.notUpdated` | Özet güncellenemedi. Ekranda son alınan bilgiler var. | Couldn't update the summary. You're seeing the last information we received. | H24.4; E8 ve E9'da, bilgi ekrandayken |

## Evin haftası

Yalnızca oyunlaştırma açıkken görünür (H32.1).

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `week.title` | Evin haftası | Your home's week | Şerit ve ekran başlığı (H29.2) |
| `week.progress` | %{points} / %{goal} puan | %{points} / %{goal} points | Hedef varken; puan hedefi geçince de aynı |
| `week.progressLabel` | %{points} puan, hedef %{goal} | %{points} points, goal %{goal} | Yalnızca ekran okuyucu |
| `points.count.one` | %{count} puan | %{count} point | H32.10; sayı 1 |
| `points.count.other` | %{count} puan | %{count} points | Sayı 0, 2 ve üstü |
| `week.daysLeft` | %{count} gün kaldı | %{count} days left | Bugün dahil; pazartesi 7, cumartesi 2 |
| `week.lastDay` | Haftanın son günü | Last day of the week | Pazar |
| `week.short.reached` | Hedef tamam | Goal reached | Yalnızca şeritte (H29.5) |
| `week.short.reward` | Ödül açıldı | Reward ready | Yalnızca şeritte; "Yaptık" denene kadar (H30.5) |
| `week.unavailable` | Şu an gösterilemiyor | Can't show this right now | Yalnızca şeritte; puan bilgisi hiç alınamadıysa |
| `week.goal.title` | Haftanın hedefi | Weekly goal | Kartın adı |
| `week.goal.reached` | Haftanın hedefi tamam | You reached the weekly goal | H29.5; tek kişiye de iki kişiye de uyar |
| `week.goal.reachedBody` | Birlikte başardınız. | You did it together. | İki üye |
| `week.goal.reachedBodySingle` | Eline sağlık. | Nice work. | Tek üye (H29.10) |
| `week.goal.startsMonday` | Yeni hedef pazartesi başlıyor. | A new goal starts on Monday. | H29.7, H29.8; yalnızca gelecek haftanın planı 0'dan büyükse |
| `week.goal.none` | Bu hafta hedef yok. | There's no goal this week. | H29.7; tekrarlı görev var ama gelecek haftaya da gün düşmüyorsa |
| `week.goal.needsTasks` | Hedef, tekrarlayan görevlerden oluşur. | The goal is built from repeating tasks. | H29.7; tekrarlı görev yokken |
| `week.goal.together` | Birlikte yaptığınız iş hedefe bir kez sayılır. | A chore you do together counts once toward the goal. | H26.2; iki üye ve hedef varken |
| `week.notUpdated` | Haftanın bilgileri güncellenemedi. Ekranda son alınanlar var. | Couldn't update the week. You're seeing the last information we received. | H32.9; E8 ve E9'da |
| `week.gameOff` | Evde oyunlaştırma kapatıldı. Fifti ayarlarından yeniden açılabilir. | Game mode was turned off for your home. You can turn it back on in Fifti settings. | "Evin haftası" ya da ödül formu açıkken kapatılırsa, "Bugün"de |
| `health.title` | Ev sağlığı | Home health | H31; kartın adı |
| `health.value` | %{value} / 100 | %{value} / 100 | H31.1 |
| `health.valueLabel` | 100 üzerinden %{value} | %{value} out of 100 | Yalnızca ekran okuyucu |
| `health.waiting.one` | %{count} iş bekliyor | %{count} chore is waiting | H31.5; sayı 1 |
| `health.waiting.other` | %{count} iş bekliyor | %{count} chores are waiting | Sayı 2 ve üstü |
| `health.none` | Bekleyen iş yok | Nothing is waiting | 100 iken |
| `health.empty` | Tekrarlayan bir görev eklenince burada görünür. | It shows up here once there is a repeating task. | H31.4 |

## Ödül

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `reward.title` | Haftanın ödülü | Reward of the week | Kartın ve formun adı |
| `reward.prompt` | Hedefe ulaşınca birlikte ne yapmak istersiniz? | What would you like to do together when you reach the goal? | İki üye, ödül yokken |
| `reward.promptSingle` | Hedefe ulaşınca ne yapmak istersin? | What would you like to do when you reach the goal? | Tek üye |
| `reward.add` | Ödül seç | Choose a reward |  |
| `reward.change` | Ödülü değiştir | Change reward |  |
| `reward.waiting` | Hedefe ulaşınca açılır. | It opens when you reach the goal. | H30.4 |
| `reward.opened` | Ödülünüz açıldı | Your reward is ready | H30.4; iki üye |
| `reward.openedSingle` | Ödülün açıldı | Your reward is ready | Tek üye |
| `reward.done` | Yaptık | We did it | H30.5 |
| `reward.doneSingle` | Yaptım | I did it | Tek üye |
| `reward.doneLabel` | %{action}: %{reward} | %{action}: %{reward} | Yalnızca ekran okuyucu; `%{action}` düğmenin yazısı |
| `reward.doing` | Ödül kaldırılıyor | Clearing the reward | Yalnızca ekran okuyucu |
| `reward.confirmTitle` | Bu ödül tamam mı? | All done with this reward? | H30.5 |
| `reward.confirmBody` | %{reward}\nEkrandan kalkar. Bu işlem geri alınamaz. | %{reward}\nIt will be cleared from the screen. This can't be undone. |  |
| `reward.nextWeek` | Yeni ödül pazartesi seçilebilir. | You can choose a new reward on Monday. | H30.1, H30.7 |
| `reward.subtitle` | Ödül ikinizin; birlikte konuşup seçin. Hedefe ulaşana kadar ikiniz de değiştirebilirsiniz. | This reward is for both of you, so talk it over and choose together. Either of you can change it until you reach the goal. | H30.2; iki üye |
| `reward.subtitleSingle` | Hedefe ulaşana kadar değiştirebilirsin. | You can change it until you reach the goal. | Tek üye |
| `field.reward.label` | Ödül ne olsun? | What should the reward be? |  |
| `field.reward.hint` | En fazla 50 karakter. | Up to 50 characters. |  |
| `field.reward.required` | Bir ödül yaz ya da önerilerden seç. | Write a reward or pick a suggestion. | H30.1 |
| `field.reward.tooLong` | Ödül en fazla 50 karakter olabilir. | A reward can be up to 50 characters. | H30.1 |
| `reward.ideas` | Birkaç öneri | A few ideas |  |
| `reward.idea.movie` | Film gecesi | Movie night | Para ya da alışveriş içermez (H30.3) |
| `reward.idea.breakfast` | Uzun kahvaltı | Long breakfast | Aynı |
| `reward.idea.walk` | Uzun yürüyüş | Long walk | Aynı; "birlikte" demez, tek üyeye de uyar |
| `reward.idea.games` | Oyun akşamı | Game night | Aynı |
| `reward.save` | Kaydet | Save |  |
| `reward.saving` | Ödül kaydediliyor | Saving the reward | Yalnızca ekran okuyucu |
| `reward.remove` | Ödülü kaldır | Remove reward | H30.2 |
| `reward.removing` | Ödül kaldırılıyor | Removing the reward | Yalnızca ekran okuyucu |
| `reward.saved` | Ödül kaydedildi. | Reward saved. |  |
| `reward.removed` | Ödül kaldırıldı. | Reward removed. |  |
| `reward.locked` | Hedefe ulaşıldı, bu haftanın ödülü artık değişmez. | The goal has been reached, so this week's reward can't be changed anymore. | H30.4; form açıkken ulaşıldıysa |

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
| `home.invite.title` | Davet kodu | Invite code |  |
| `home.invite.help` | Kodu evi paylaştığın kişiye gönder. Katılınca burada görünür. | Send this code to the person you live with. They will show up here once they join. | Canlı eşitlemeyle (#32) değişir; öncesinde "Katılınca ekranı aşağı çekip yenile." kalır |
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
| `homeDelete.confirmBody` | %{home}, davet kodu, bütün görevler, giderler ve bütçe silinir. Bu işlem geri alınamaz. Hesabın açık kalır; yeni bir ev kurabilir ya da kodla katılabilirsin. | %{home}, its invite code, all its tasks, expenses and budget will be deleted. This can't be undone. You keep your account and can set up or join another home. | H13.4, H19.7 (#67) |
| `homeDelete.cancel` | Vazgeç | Cancel |  |
| `homeDelete.confirm` | Evi sil | Delete home |  |
| `homeDelete.deleting` | Ev siliniyor | Deleting your home | Yalnızca ekran okuyucu |
| `homeDelete.done` | Ev silindi. | Your home was deleted. | Ev seçimi ekranında bilgi |

## Ev yönetimi

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `home.invite.full` | Eviniz tamam, ikiniz de buradasınız. Yeni koda gerek yok. | Your home is complete, you're both here. No new code needed. | H13.2 |
| `home.manage` | Evi yönet | Manage home |  |
| `homeLeave.action` | Evden ayrıl | Leave home |  |
| `homeLeave.hint` | Diğer kişi, görevler ve giderler evde kalır. | The other person, the tasks and the expenses stay. | H19.7 (#67) |
| `homeLeave.closed` | Şu an evde tek kişisin. Çıkmak istersen evi silebilirsin. | You're the only one here right now. To leave, you can delete the home. | H13.2 |
| `homeLeave.confirmTitle` | Evden ayrılmak istiyor musun? | Leave this home? |  |
| `homeLeave.confirmBody` | %{name}, görevler ve giderler evde kalır. Sen bu evi artık göremezsin; dönmek istersen yeni bir davet kodu gerekir. Hesabın açık kalır. | %{name}, the tasks and the expenses stay. You won't be able to see this home anymore; to come back, you'll need a new invite code. You keep your account. | H14.1, H19.7 (#67) |
| `homeLeave.confirmReward` | Evin ödülleri silinir. | The home's rewards will be deleted. | H32.5; evde bekleyen ya da açılmış ödül varsa `confirmBody` sonuna eklenir, oyunlaştırma kapalıyken de |
| `homeLeave.leaving` | Evden ayrılıyorsun | Leaving the home | Yalnızca ekran okuyucu |
| `homeLeave.done` | Evden ayrıldın. | You left the home. | Ev seçimi ekranında bilgi |
| `homeDelete.hint` | Ev, bütün görevler ve giderler kalıcı olarak silinir. | The home, all its tasks and all its expenses are deleted for good. | H19.7 (#67) |
| `homeDelete.closed` | Evde iki kişi varken ev silinemez. İstersen evden ayrılabilirsin. | A home with two people can't be deleted. You can leave it instead. | H13.2 |

## Fifti ayarları

| Anahtar | TR | EN | Not |
| --- | --- | --- | --- |
| `settings.title` | Fifti ayarları | Fifti settings | Yalnızca "Ayarlar" yazılmaz; telefonunkiyle karışır |
| `settings.name.save` | Kaydet | Save | Alanın metinleri kayıttaki `field.memberName` |
| `settings.name.saving` | Kaydediliyor | Saving | Yalnızca ekran okuyucu |
| `settings.name.saved` | Adın kaydedildi. | Your name was saved. | Bilgi kutusu |
| `settings.home.title` | Ev ayarı | Home setting | Oyunlaştırma bölümünün başlığı; evi olmayan kişide yok |
| `settings.home.subtitle` | Evin ortak ayarı. Değiştirirsen evdeki herkeste değişir. | Shared by your home. If you change it, it changes for everyone at home. | H25.2 |
| `settings.game.label` | Oyunlaştırma | Game mode | H25.1 |
| `settings.game.on` | Açık | On |  |
| `settings.game.onHint` | İşler puan kazandırır. Haftalık hedef, ödül, teşekkür, ev sağlığı ve puan yarışı görünür. | Chores earn points. You see the weekly goal, reward, thank-yous, home health and the points race. | H26-H31 |
| `settings.game.off` | Kapalı | Off |  |
| `settings.game.offHint` | Bunların hiçbiri görünmez. İşler kaydedilmeye devam eder; yeniden açınca puanları da gelir. | None of these are shown. Chores are still recorded, and their points appear if you turn it back on. | H32.1, H32.2 |
| `settings.game.single` | Puan yarışı ve teşekkür, ikinci kişi katılınca görünür. | The points race and thank-yous appear once the second person joins. | H25.8; yalnızca tek üyeliyken |
| `settings.game.saving` | Oyunlaştırma kaydediliyor | Saving game mode | Yalnızca ekran okuyucu |
| `settings.phone` | Bu telefon | This phone | Görünüm ve dil bölümünün başlığı |
| `settings.subtitle` | Yalnızca bu telefondaki Fifti'yi değiştirir. | These only change Fifti on this phone. | Yalnızca görünüm ve dilin üstünde; ad her yerde değişir (#51) |
| `settings.sameAsPhone` | Telefonla aynı | Same as phone | Görünüm ve dil |
| `settings.appearance.label` | Görünüm | Appearance |  |
| `settings.appearance.light` | Açık | Light |  |
| `settings.appearance.dark` | Koyu | Dark |  |
| `settings.language.label` | Dil | Language |  |
| `settings.language.tr` | Türkçe | Türkçe | Çevrilmez |
| `settings.language.en` | English | English | Çevrilmez |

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
| `error.taskDeleted` | Bu görev silinmiş. | This task has been deleted. | E12 |
| `error.undoExpired` | Bu iş tamamlanalı 24 saatten uzun oldu, artık geri alınamaz. | This was completed more than 24 hours ago, so it can't be undone. | E13 |
| `error.memberLeft` | Diğer kişi evden ayrılmış. Seçimini kontrol et. | The other person has left the home. Check your choice. | E14 |
| `error.lastMember` | Evde artık yalnızca sen varsın. Çıkmak istersen evi silebilirsin. | You're the only one left in this home. To leave, you can delete it. | E15 |
| `error.expenseDeleted` | Bu gider silinmiş. | This expense has been deleted. | E16 |
| `error.swapLimit` | Bu hafta 2 takas açtın. Pazartesi yeniden açabilirsin. | You've opened 2 swaps this week. You can open more on Monday. | E17 |
| `error.swapChanged` | Bu takas artık geçerli değil. Liste yenilendi. | This swap is no longer available. The list has been updated. | E18 |
