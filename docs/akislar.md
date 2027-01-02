# Akışlar ve değişiklik haritası

Fifti bugün nasıl çalışıyor ve bir şeyi değiştirmek için nereye bakılır? Diyagramlar koddan çıkarıldı. Kuralların tamamı [docs/specs](specs) altında, nedenleri [docs/decisions.md](decisions.md) dosyasındadır.

**Kurucular için**
1. [Ekran haritası](#1-ekran-haritası)
2. [Hesap ve ev](#2-hesap-ve-ev)
3. [Bir görevin yolculuğu](#3-bir-görevin-yolculuğu)
4. [Bir giderin yolculuğu](#4-bir-giderin-yolculuğu)

**Ekip için**

5. [Tablolar ve ilişkileri](#5-tablolar-ve-ilişkileri)
6. [Telefon, sunucu ve canlı haber](#6-telefon-sunucu-ve-canlı-haber)
7. [Neyi değiştireceksem nereye bakarım](#7-neyi-değiştireceksem-nereye-bakarım)

Diyagramlarda düz kutu bir ekran ya da adım, eşkenar dörtgen bir sorudur. "Sunucu", iki telefonun ortak bilgisinin durduğu yerdir. Yazı küçük gelirse diyagramın üstündeki ↔ düğmesi büyütür.

---

## 1. Ekran haritası

### Uygulama açılınca

```mermaid
flowchart TD
  A["Açılış ekranı"] --> B{"Bu telefonda<br/>giriş yapılmış mı?"}
  B -->|Hayır| C["Giriş yap"]
  B -->|Evet| D{"Kişinin evi<br/>var mı?"}
  D -->|Hayır| E["Ev seçimi"]
  D -->|Evet| F["Bugün"]
  E & F ~~~ Z["&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;"]:::bos
  classDef bos fill:none,stroke:none
```

İnternet yoksa açılış ekranında hata, "Yeniden dene" ve "Çıkış yap" görünür. Giriş açık kalır.

### Evi olmayan kişi

```mermaid
flowchart TD
  G["Giriş yap"] <--> H["Hesap aç"]
  G -->|evi varsa| B["Bugün"]
  G -->|evi yoksa| S["Ev seçimi"]
  H --> S
  S --> K["Ev kur"]
  S --> J["Kodla katıl"]
  S <--> A["Fifti ayarları:<br/>ad, görünüm, dil"]
  K --> B
  J --> B
  B ~~~ Z["&nbsp;<br/>&nbsp;<br/>&nbsp;"]:::bos
  classDef bos fill:none,stroke:none
```

"Ev kur" ve "Kodla katıl" ekranlarından geri dönülür. Ev seçiminden "Çıkış yap" ile girişe dönülür.

### Evi olan kişi

Alt menüdeki dört sekme "Bugün", "Görevler", "Giderler" ve "Ev"dir; birinden öbürüne her zaman geçilir.

```mermaid
flowchart TD
  B["Bugün"] -->|ekle ya da düzenle| F["Görev formu"]
  T["Görevler"] -->|ekle ya da düzenle| F
  F -->|biter ya da<br/>vazgeçilir| X["Açıldığı sekme"]
```

```mermaid
flowchart TD
  B["Bugün: görev paneli"] -->|Takas öner| S["Takas öner:<br/>karşı işi seç"]
  F["Görev formu:<br/>Takas kartı"] -->|Takas öner| S
  S --> O["Takasın özeti"]
  O -->|gönderilir| X["Açıldığı yer"]
  S -->|vazgeçilir| X
```

```mermaid
flowchart TD
  B["Bugün"] <-->|hafta şeridi, oyun<br/>açıkken| H["Evin haftası"]
  H -->|seç ya da değiştir| O["Ödül formu"]
  O -->|biter ya da<br/>vazgeçilir| H
  H <-->|bu ay| A["Ayın özeti"]
```

```mermaid
flowchart TD
  G["Giderler:<br/>bakılan ay"] -->|ekle ya da düzenle| F["Gider formu"]
  G <-->|önceki ve sonraki ay| O["Başka bir ay"]
  F -->|biter ya da<br/>vazgeçilir| G
  G -->|belirle ya da değiştir,<br/>yalnızca bu ayda| P["Aylık bütçe"]
  P -->|biter ya da<br/>vazgeçilir| G
  G <-->|bakılan ay<br/>ikisinde aynı| A["Ayın özeti"]
```

```mermaid
flowchart TD
  E["Ev"] <--> A["Fifti ayarları:<br/>ad, oyunlaştırma,<br/>görünüm, dil"]
  E -->|Çıkış yap| G["Giriş yap"]
  E -->|Evden ayrıl<br/>ya da Evi sil| S["Ev seçimi"]
  A & G & S ~~~ Z["&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;"]:::bos
  classDef bos fill:none,stroke:none
```

Evde tek kişi varken "Bugün"de bir davet kartı durur; dokununca "Ev" sekmesi açılır. Eş ekran açıkken ayrılırsa kart, satırlar kaymasın diye liste yeniden kurulunca gelir.

"Fifti ayarları" iki yerde de aynı ekrandır; "Geri" açıldığı yere döner. Oyunlaştırma evin ayarı olduğu için evi olmayan kişide görünmez.

"Evin haftası" ya da ödül formu açıkken oyunlaştırma kapatılırsa "Bugün" açılır ve nedeni yazar.

Kişi başka telefonundan bir eve katılır ya da ev kurarsa, evi olmayan kişinin hangi ekranı açık olursa olsun "Bugün" kendiliğinden açılır. Başka telefonundan evden çıkarsa ev seçimi açılır.

---

## 2. Hesap ve ev

### Ev kurma

```mermaid
flowchart TD
  A["Ev seçimi: Ev kur"] --> B["Evin adını yaz,<br/>kim yaşıyor seç"]
  B --> C["Ev kurulur,<br/>davet kodu hazırlanır"]
  C --> D["Bugün açılır"]
  D --> E["Ev sekmesi:<br/>Kodu paylaş"]
```

Kod 6 karakterdir ve 7 gün geçerlidir. "Kodu yenile" yeni kod verir; eski kod o anda çalışmaz olur.

### Kodla katılma

```mermaid
flowchart TD
  A["Ev seçimi:<br/>Kodla katıl"] --> B["6 karakterlik<br/>kodu yaz"]
  B --> C{"Sunucu kodu<br/>kabul etti mi?"}
  C -->|Hayır| D["Nedeni yazar,<br/>kod ekranda kalır"]
  D --> B
  C -->|Evet| E["Bugün açılır"]
  D & E ~~~ Z["&nbsp;<br/>&nbsp;<br/>&nbsp;"]:::bos
  classDef bos fill:none,stroke:none
```

Sunucu şu sırayla bakar ve ilk takıldığı nedeni yazar:

1. "Zaten bir evdesin."
2. "Çok fazla deneme oldu."
3. "Bu kod geçerli değil."
4. "Bu evde zaten iki kişi var."
5. "Bu kodun süresi dolmuş."

- Sınır 15 dakikada 5 yanlış denemedir. Hem kişi hem internet bağlantısı başına sayılır; aynı ev internetindeki iki telefonun denemeleri toplanır. Sınırdayken doğru kod da kabul edilmez.
- Bir kez kullanılmış kod, evde yeniden yer açılsa da geçerli sayılmaz.
- Katılınca evdeki kişinin açık ekranı kendiliğinden iki kişilik olur.

### Evden ayrılma

Yalnızca evde iki kişi varken açıktır. Tek kişiyken düğme kapalı durur ve nedeni yazar.

```mermaid
flowchart TD
  A["Ev: Evden ayrıl"] --> B{"Emin misin?"}
  B -->|Vazgeç| C["Hiçbir şey değişmez"]
  B -->|Evden ayrıl| D{"Eş bu sırada<br/>ayrılmış mı?"}
  D -->|Evet| E["Ayrılamaz: evde<br/>yalnızca o kalmış"]
  D -->|Hayır| F["Ev seçimi açılır"]
  E & F ~~~ Z["&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;"]:::bos
  classDef bos fill:none,stroke:none
```

- Ev, görevler, giderler ve bütçe kalan kişide kalır. Ayrılana verilmiş görevler "Birlikte" olur. Yaptığı işlerin ve ödediği giderlerin kaydı kalır, adının yerinde "Evden ayrılan kişi" yazar.
- Evin ödülleri silinir. Ödül varsa onay penceresi bunu söyler, oyunlaştırma kapalıyken de. Ödül olup olmadığı bilinmiyorsa önce okunur; okunamazsa onay açılmaz, hata yazar.
- Kalan kişi davet kodunu "Süresi doldu" olarak görür. Birini çağırmak için "Kodu yenile"ye basması gerekir.
- Ayrılan kişi yeni kodla aynı eve dönerse kayıtlarda adı yeniden görünür.
- Dönen ya da sonradan katılan kişi, evin eski giderlerini, notlarını ve bütçesini de görür.

### Ev silme

Yalnızca evde tek kişi varken açıktır. İki kişiyken düğme kapalı durur ve nedeni yazar.

```mermaid
flowchart TD
  A["Ev: Evi sil"] --> B{"Emin misin?"}
  B -->|Vazgeç| C["Hiçbir şey değişmez"]
  B -->|Evi sil| D{"Bu sırada ikinci<br/>kişi katılmış mı?"}
  D -->|Evet| E["Ev silinmez, iki<br/>kişilik ev görünür"]
  D -->|Hayır| F["Ev, kod, görevler,<br/>giderler ve bütçe<br/>silinir"]
  F --> G["Ev seçimi açılır"]
  G ~~~ Z["&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;"]:::bos
  classDef bos fill:none,stroke:none
```

Silme geri alınamaz. Kişinin hesabı açık kalır.

---

## 3. Bir görevin yolculuğu

### Ekleme

```mermaid
flowchart TD
  A["Bugün ya da Görevler:<br/>Görev ekle"] --> B["Ne yapılacak? yaz"]
  B --> C["İstersen değiştir:<br/>tekrar, gün,<br/>kim, zorluk"]
  C --> D["Görevi ekle"]
  D --> E["İlk günü söylenir"]
  E --> F["Eşin telefonunda<br/>da görünür"]
```

Hiçbir şey değiştirilmezse görev haftada bir, bugünün gününde, "Birlikte" ve orta zorlukta eklenir.

### Bugüne düşme ve gecikme

Haftada bir ve ayda bir görevler:

```mermaid
flowchart TD
  A["Sırada: yalnızca<br/>Görevler'de görünür"] -->|günü gelir| B["Bugünün işleri"]
  B -->|yapılır| D["Bugün tamamlananlar"]
  B -->|gün biter,<br/>yapılmamıştır| C["Gecikenler"]
  C -->|yapılır| D
  C -->|sonraki günü gelir| B
  D -->|gün biter| A
```

- Yeni eklenen görevin günü bugünse doğrudan "Bugünün işleri"ne girer.
- Geç yapmak sonraki günü kaydırmaz: perşembe işi cumartesi yapılırsa sıradaki gün yine perşembedir.
- Aynı görev listede iki kez birikmez.
- **Her gün** görevi her gün yeniden gelir, "gecikti" olmaz.
- **Gerektiğinde** görevi "Bugün"de kendi bölümünde hep durur ve günde birkaç kez yapılabilir.
- Görevin tekrarı ya da günü değişirse yeni düzen bugünden başlar, eski gecikme silinir.
- Gün gece yarısı değişir. Saat dilimi, evi kuran telefondan ev kurulurken alınır; iki telefonda da aynıdır.

### Tamamlama

```mermaid
flowchart TD
  A["Daireye dokun:<br/>hazır seçimle biter"] --> C{"İş hâlâ<br/>bekliyor mu?"}
  B["Satıra dokun: Ben yaptım<br/>ya da Birlikte yaptık"] --> C
  C -->|Evet| D["Kaydedilir"]
  C -->|Eş önce yapmış| E["Eşin yaptığı yazar"]
  C -->|Gün değişmiş| F["Kaydedilmez,<br/>liste yenilenir"]
  D & E & F ~~~ Z["&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;"]:::bos
  classDef bos fill:none,stroke:none
```

- Dairenin hazır seçimi: görev "Birlikte" ise "Birlikte yaptık", bir kişininse "Ben yaptım". Evde tek kişi varsa hep "Ben yaptım".
- Biten satır yerinden oynamaz. "Bugün tamamlananlar" bölümüne liste yeniden kurulunca geçer (ör. sekme değişince).
- İnternet yoksa satırda hata ve "Yeniden dene" çıkar. Yeniden denemek ikinci kayıt açmaz.
- "Birlikte yaptık" denirken eş evden ayrılmışsa iş kaydedilmez ve nedeni yazar.
- Görev bu sırada silinmişse satır kalkar ve "Bu görev silinmiş." yazar.

### Geri alma

İki kişi de her tamamlamayı 24 saat içinde geri alabilir.

```mermaid
flowchart TD
  A["Aynı gün:<br/>Bugün, Geri al"] --> C{"24 saat<br/>doldu mu?"}
  B["Gün değiştiyse: görevi aç,<br/>Son tamamlama, Geri al"] --> C
  C -->|Evet| D["Geri alınamaz"]
  C -->|Hayır| E["Kayıt kalkar"]
  E --> F{"Yeni dönemi<br/>başlamış mı?"}
  F -->|Hayır| G["Görev yeniden<br/>yapılacak olur"]
  F -->|Evet| H["Yalnızca eski<br/>kayıt silinmiş olur"]
  G & H ~~~ Z["&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;"]:::bos
  classDef bos fill:none,stroke:none
```

Dönem, görevin bir gününden sonraki gününe kadar geçen süredir. "Gerektiğinde" görevinin dönemi yoktur; yalnızca seçilen kayıt kalkar.

### Puan ve teşekkür

Yalnızca oyunlaştırma açıkken görünür.

```mermaid
flowchart TD
  A["Eşin tek başına<br/>yaptığı iş"] --> B{"24 saat<br/>doldu mu?"}
  B -->|Evet| C["Düğme yok"]
  B -->|Hayır| D["Teşekkür et"]
  D --> E["İki telefonda da<br/>görünür, işin<br/>puanına 2 eklenir"]
```

- Tamamlanan satırda işin puanı yazar: kolay 5, orta 10, zor 20. Görev formunda her zorluğun yanında puanı vardır. "Gerektiğinde" görev günde iki kez puanlıdır; sonrakinde sınırın dolduğu yazar.
- Teşekkür "Bugün"deki satırdan ya da görev formundaki "Son tamamlama"dan edilir. Kendi işine ve birlikte yapılana edilmez, geri alınamaz; iş geri alınırsa o da kalkar.
- "Bugün" açıkken eşten gelen işte düğme, satırlar kaymasın diye liste yeniden kurulunca çıkar. Uygulama öne gelince kişi ekrana dokunmadıysa liste ilk güncel veriyle bir kez daha kurulur.
- Oyunlaştırma kapatılınca puan ve teşekkür hemen kalkar. "Bugün" açıkken açılırsa liste yeniden kurulunca gelir.

### Takas

Evde iki kişi varken, oyunlaştırma kapalıyken de.

```mermaid
flowchart TD
  A["Kendi işini ve eşinin<br/>bir işini seç"] --> B["İstek eşin<br/>uygulamasında görünür"]
  B --> C{"Eş ne dedi?"}
  C -->|Kabul| D["İki iş bu seferlik<br/>yer değiştirir"]
  C -->|Bu sefer olmasın| E["Hiçbir şey<br/>değişmez"]
  C -->|Yanıt yok,<br/>gün bitti| E
  D --> F["Sonraki sefer eski<br/>sorumlusundadır"]
```

- İstek "Bugün"deki görev panelinden ya da görev formundaki "Takas" kartından açılır. Gönderilmeden önce özeti ve kalan hak görünür. Yapılamıyorsa düğme kapalıdır ve nedeni yazar.
- Eş isteği "Bugün"ün üstündeki kartta tek dokunuşla yanıtlar; başka sekmedeyken "Bugün"de nokta görünür. Gönderenin isteği "Bugün"ün altında durur ve onaysız geri çekilir.
- "Bugün" açıkken gelen istek ve sonuç, satırlar kaymasın diye alttaki haber çubuğunda yazar. Kart, liste yeniden kurulunca gelir; kapanan kart da o zaman kalkar. "İstek gönderildi" kutusu istek kapanınca kalkar, yeri o zamana kadar boş durur (çok büyük yazıda yalnızca kutu ekranın üstünde kaldıysa). "Bugün" kapalıyken gelen sonuç, açılışta üstte bir kez yazar.
- Takas edilen iş listelerde yeni sorumlusuyla, "Sen (takas)" diye görünür. Görev formu kalıcı sorumluyu gösterir.
- Yalnızca iki görevin sıradaki seferi değişir. "Birlikte", "gerektiğinde" ve gecikmiş işler ile zaten takasta olanlar seçilemez.
- Kişi haftada en çok 2 istek açar; ret, geri çekme ve düşme hakkı geri vermez. Ayrılıp dönmek sayıyı sıfırlamaz.
- İstek, iki günden önce gelenin sonunda düşer. Görev silinir, yapılır ya da başlığı dışında değişirse hemen düşer.
- Kabul edilmiş takas geri alınmaz. Görevlerden biri değişirse onunki biter, öbürü sürer. Zorluk ve başlık değişikliği takası bitirmez.
- Puan işi yapanındır; takas puanı, hedefi ve ev sağlığını değiştirmez.
- Biri evden ayrılınca istekler ve takaslar kalkar; evde kalana ayrıca sonuç gösterilmez.

### Evin haftası

Yalnızca oyunlaştırma açıkken görünür. Hedef, ödül ve sağlık evindir; kişilere bölünmez.

```mermaid
flowchart TD
  A["Pazartesi: haftanın<br/>hedefi belli olur"] --> B["Yapılan işlerin<br/>puanı toplanır"]
  B --> C{"Hedefe<br/>ulaşıldı mı?"}
  C -->|Hayır| D["Ödül sonraki<br/>haftaya kalır"]
  C -->|Evet| E["Ödül açılır"]
  E --> F["Yaptık: ödül<br/>ekrandan kalkar"]
```

- "Bugün"deki şerit puanı, hedefi ve kalan günü yazar; dokununca "Evin haftası" açılır. Davet kartı ya da takas isteği varken ya da hiç görev yokken şerit en alttadır; yeri yalnızca liste yeniden kurulunca değişir.
- Hedef, o haftaya düşen tekrarlı görevlerin puanının %80'idir. Yeni evde ilk hedef pazartesi başlar.
- Ödülü iki kişi de yazar, değiştirir ve kaldırır; son kaydedilen kalır. Hedefe ulaşılınca o haftanın ödülü değişmez, yenisi pazartesi seçilir. Ödülde tutar ya da bağlantı alanı yoktur.
- İş geri alınınca hedefin altına inilirse ödül yeniden bekler. "Yaptık" onay sorar, geri alınamaz.
- Ev sağlığı, tekrarlı görevlerden ne kadarının beklemediğini gösterir.

### Eşin telefonuna haber

```mermaid
%%{init: {"sequence": {"actorMargin": 12, "width": 110, "diagramMarginX": 4}}}%%
sequenceDiagram
  participant S as Sen
  participant F as Sunucu
  participant E as Eşin
  S->>F: Bulaşığı yaptım
  F-->>S: Kaydedildi
  F-->>E: Bir şey değişti
  E->>F: Yeni listeyi ver
  F-->>E: Güncel liste
```

- Haberin içinde görev adı ya da kişi bilgisi yoktur; yalnızca "yenile" der.
- Uygulama kapalıysa ya da arka plandaysa haber gelmez; açılınca liste yenilenir. Telefon bildirimi henüz yoktur.
- Ekleme, düzenleme, silme, geri alma, teşekkür, katılma, ayrılma ve ad değiştirme de aynı yolla duyurulur.

---

## 4. Bir giderin yolculuğu

Fifti yalnızca kaydeder; para göndermez, almaz ve kimin ne kadar ödediğini karşılaştırmaz.

### Ekleme

```mermaid
flowchart TD
  A["Giderler:<br/>Gider ekle"] --> B["Tutarı yaz,<br/>kategori seç"]
  B --> C["İstersen değiştir:<br/>kim ödedi, gün, not"]
  C --> D["Gideri ekle"]
  D --> E["Günü söylenir,<br/>o ay açılır"]
```

- Hiçbir şey değiştirilmezse gider bugüne ve ekleyen kişiye yazılır. "Ortak hesap", ikinizin ortak parasından ödendi demektir; yalnızca bir etikettir.
- Tutar virgülle de noktayla da yazılır; anlaşılan tutar alanın altında görünür. Anlaşılmayan yazım tahmin edilmez.
- Gün en geç bugün, en eski 12 ay önceki ayın ilk günüdür.
- Notu evdeki herkes ve eve sonradan katılan da görür.

### Yanıt gelmezse

```mermaid
flowchart TD
  A["Gideri ekle"] --> B{"Sunucudan<br/>yanıt geldi mi?"}
  B -->|Evet| C["Gider listede"]
  B -->|Hayır| D["Hata yazar,<br/>yazılanlar kalır"]
  D --> E["İstersen değiştir,<br/>yeniden bas"]
  E --> F{"İlk istek<br/>kaydedilmiş mi?"}
  F -->|Hayır| C
  F -->|Evet| G["Yalnızca değişenler<br/>üstüne yazılır"]
  G --> C
```

İkinci gider oluşmaz ve son yazılanlar kalır. Gider bu arada silindiyse yeniden oluşmaz, "Bu gider silinmiş." yazar.

### Aylar

- "Giderler" içinde bulunulan ayla açılır: ayın toplamı ve gün gün giderler. Kişilerin toplamı hiçbir yerde yazmaz.
- Oklarla 12 ay geriye, daha eski gider varsa onun ayına kadar gidilir. "Bu aya dön" geri getirir.
- Ay değişince bu aya bakan ekran yeni aya geçer, geçmiş bir aya bakan ekran yerinde kalır.

### Düzenleme ve silme

```mermaid
flowchart TD
  A["Gidere dokun"] --> B["Değiştir, Kaydet"]
  A --> C["Gideri sil"]
  B --> D{"Eş bu sırada<br/>silmiş mi?"}
  D -->|Evet| E["Bu gider silinmiş.<br/>Liste yenilenir"]
  D -->|Hayır| F["Yalnızca değişen<br/>alanlar yazılır"]
  C --> G{"Emin misin?"}
  G -->|Gideri sil| H["Listeden ve<br/>toplamdan çıkar"]
  G -->|Vazgeç| I["Hiçbir şey değişmez"]
  E & F & H & I ~~~ Z["&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;"]:::bos
  classDef bos fill:none,stroke:none
```

- İki kişi de her gideri düzenler ve siler. Farklı alanları değiştirirlerse ikisinin yazdığı da kalır; aynı alanda son kaydedilen geçerlidir.
- Günü başka aya alınan gider o aya geçer. Bakılan ay değişmez, giderin hangi aya geçtiği yazar.
- Ödeyen evden ayrıldıysa "Evden ayrılan kişi" yazar; ona dokunmadan öbür alanlar değiştirilebilir. Silme geri alınamaz.

### Aylık bütçe

```mermaid
flowchart TD
  A["Giderler:<br/>Aylık bütçe belirle"] --> B["Tutarı yaz, Kaydet"]
  B --> C{"Ayın toplamı<br/>bütçeyi buldu mu?"}
  C -->|Hayır| D["Kalan yazar"]
  C -->|Tam bitti| E["Bütçenin tamamı<br/>kullanıldı."]
  C -->|Aştı| F["Ne kadar üzerinde<br/>olduğu yazar"]
```

- İsteğe bağlıdır ve evindir; iki kişi de belirler, değiştirir, "Bütçeyi kaldır" ile kaldırır. Değişene kadar her ay aynıdır, artan sonraki aya geçmez.
- Yalnızca içinde bulunulan ayda görünür. Geçmiş ayda yalnızca toplam vardır.
- Bitince ya da aşılınca renk değişmez, gider eklemek engellenmez.
- İki kişi değiştirirse son kaydedilen geçerlidir. Yanıtı kaybolan istek yinelenince eşin arada yazdığı kalır; tutar değiştirildiyse yeni tutar yazılır.
- Ev arkadaşı evinde kartın altında giderlerin kişiler arasında bölüşülmediği yazar.

### Ayın özeti

```mermaid
flowchart TD
  A["Giderler:<br/>Ayın özeti"] --> B["Ayın toplamı ve<br/>kategoriler"]
  A --> C{"Oyunlaştırma açık,<br/>iki kişi de o ay<br/>evde miydi?"}
  C -->|Hayır| D["Evin ortak<br/>iş sayısı"]
  C -->|Evet| E["Puan yarışı: iki kişinin<br/>puanı, iş sayısı ve<br/>evin toplamı"]
```

- "Giderler"de bakılan ayla açılır; dönünce "Giderler" özette en son bakılan aydadır. "Evin haftası"ndan içinde bulunulan ayla açılır ve oraya döner. Kategoriler büyük tutardan küçüğedir. Kimin ödediği hiçbir durumda yazmaz.
- Oyunlaştırma "Fifti ayarları"ndadır, evindir ve kapalı başlar. İki kişi de değiştirir, dokununca kaydedilir ve öbür telefonda kendiliğinden görünür. Kapatılınca puanlar ve kişi sayıları hemen kalkar, kayıtlar silinmez.
- Yarışta çok puanı olan öndedir, iş sayısı sırayı etkilemez. Alınan teşekkürler de puana girer.
- Birlikte yapılan iş iki kişiye de, evin toplamında bir kez sayılır. Evden ayrılanın adı ve sayısı yazmaz; yalnızca toplamda onun işlerinin de olduğu yazar.
- Giderler ve işler ayrı okunur: biri okunamazsa öbürü görünür. İkisi de okunamazsa tek hata kutusu çıkar.

### Eşin telefonunda

- Eklenen, değişen, silinen gider ve bütçe öbür telefonda 5 saniye içinde kendiliğinden görünür. Eş ayrılınca, dönünce ya da adını değiştirince satırlardaki ad da yenilenir.
- Açık formda yazılanlar değişmez. Kaydedince yalnızca kişinin değiştirdiği alanlar yazılır.
- Haber kaçarsa sekme açılınca, uygulama öne gelince, bağlantı dönünce ya da aşağı çekince güncellenir.

---

## 5. Tablolar ve ilişkileri

Buradan sonrası ekip içindir. Sütunların tamamı [supabase/migrations](../supabase/migrations) içindedir.

### Kişi ve ev

```mermaid
erDiagram
  profiles ||--o| household_members : "en çok bir üyelik"
  households ||--|{ household_members : "1 ya da 2 üye"
  households ||--o| household_invites : "tek kod"
  profiles {
    uuid id
    text display_name
  }
  household_members {
    uuid id
    uuid household_id
    uuid user_id
    int slot
  }
  households {
    uuid id
    text name
    text type
    text timezone
    bool game_enabled
  }
```

`household_invites` kodu, bitiş zamanını (`expires_at`) ve kullanıldığı anı (`used_at`) tutar. `profiles.id`, Supabase Auth'taki `auth.users.id` değeridir; satır kayıtta kendiliğinden oluşur. `game_enabled` evin oyunlaştırma ayarıdır, yeni ve eski evlerde kapalı başlar; yazılmış istek kimlikleri `game_setting_requests` tablosundadır, kimin değiştirdiği tutulmaz. Yanlış kod denemeleri ayrıca `join_attempts` tablosunda, hesap ve IP ile en çok yaklaşık 1 gün durur.

### Görev ve tamamlama

```mermaid
erDiagram
  profiles |o--o{ task_completions : "yapan"
  tasks ||--o{ task_completions : "kayıtları"
  households ||--o{ tasks : "görevleri"
  household_members |o--o{ tasks : "sorumlu"
  tasks {
    uuid id
    text repeat
    date start_date
    uuid assignee_member_id
    timestamp deleted_at
  }
  task_completions {
    uuid id
    date period_start
    uuid done_by
    uuid done_with
    timestamp undone_at
    text difficulty
    uuid thanked_by
    timestamp thanked_at
  }
```

- **Kim neyi okur:** `profiles`, `households` ve `household_members` `public` şemasındadır; RLS yalnızca kişinin kendi evini gösterir. Öbür tablolar `private` şemasındadır, API'den ulaşılmaz. Uygulama doğrudan yalnızca `profiles`'tan evi olmayan kişinin kendi adını okur; gerisini fonksiyonla alır.
- `assignee_member_id` boşsa görev "Birlikte"dir; üyelik silinince kendiliğinden boşalır.
- `done_by`, `done_with` ve `thanked_by` üyeliğe değil hesaba bağlıdır; kişi ayrılsa da kalır, hesap silinince boşalır.
- Silinen görev (`deleted_at`) ve geri alınan kayıt (`undone_at`) satır olarak durur. Ev silinince hepsi gider.
- Ayın biten iş sayısı saklanmaz; `get_month_chores` kayıtlardan hesaplar. Kişi kişi sayı yalnızca yarış görünümünde döner: ayar açık, iki üye var ve bakılan ay ikisinin de katıldığı aydan önce değil. Yoksa yalnızca evin toplamı döner.
- **Puan saklanmaz.** `chore_points` işin puanını kayıttaki `difficulty` ile hesaplar (tamamlandığı andaki zorluk) ve "gerektiğinde" günde 2 sınırını uygular; `thanks_points` teşekkürün 2 puanını verir. Kişi puanı yalnızca `point_events` görünümünden toplanır: geri alınmamış her iş için yapan kişi başına bir satır. Evin puanı `chore_points` toplamıdır, her iş bir kez.
- Teşekkür kaydın üstündedir (`thanked_at`, `thanked_by`); bu yüzden iş başına en çok birdir ve geri almayla birlikte kalkar. `backfilled`, puandan önceki kayıttır: zorluğu görevden dolduruldu, teşekkür edilemez.
- Oyunlaştırma kapalıyken `completion_json` puan ve teşekkür (`game`) döndürmez, `thank_completion` reddeder.
- Görevin durumu (`overdue`, `due`, `done` ...) saklanmaz; `private.tasks_json` her okumada hesaplar.

### Takas

```mermaid
erDiagram
  households ||--o{ swap_requests : "istekleri"
  profiles ||--o{ swap_requests : "açan"
  swap_requests |o--o{ swap_turns : "önerilen iki sefer"
  tasks ||--o{ swap_turns : "seferleri"
  household_members ||--o{ swap_turns : "o günün sorumlusu"
  swap_requests {
    uuid id
    uuid requester_user_id
    uuid request_id
    date week_start
    text status
    date expires_on
    bool unseen
  }
  swap_turns {
    uuid task_id
    date day
    uuid assignee_member_id
    uuid request_id
  }
```

- **`tasks.assignee_member_id` takasla değişmez.** `swap_turns`, görevin tek bir gününe ayrı sorumlu yazar; `task_turn` sıradaki seferin gününü, sorumlusunu ve takas engelini hesaplar. Gün geçince satır kendiliğinden etkisizdir.
- `request_id` doluysa sefer yalnızca öneridir. Kabulde boşalır ve iki sefer birbirinden bağımsız olur; ret, geri çekme ve düşmede satırlar silinir. `(task_id, day)` anahtarı aynı seferin iki takasa girmesini önler.
- **Düşme için zamanlanmış iş yoktur.** Okuma `expires_on` günü geçmiş isteği düşmüş sayar; satırı `settle_swaps` kapatır. O da takas yazan her fonksiyonda ve her tamamlamada çalışır.
- **Görev değişince düşmeyi tablo tetikleyicileri sağlar:** `tasks` güncellemesi (başlık dışında), `task_completions` ekleme, `household_members` silme. Göreve yazan yeni bir yol da bunları atlayamaz, ama evi önce kilitlemelidir.
- Kapanan istekte görev bilgisi kalmaz. Satır haftalık sınır ve yineleme için açıldığı haftadan sonraki haftanın sonuna, sonucunu gönderen görmediyse görene kadar durur; sonra evdeki ilk işlemde silinir.
- Açan kişi hesaba bağlıdır, üyeliğe değil; böylece ayrılıp dönenin sayısı sürer. Hesap silinince istekleri de silinir.
- Takas `tasks` ve `task_completions` tablolarına yazmaz; haftanın planı, puan ve sağlık etkilenmez.

### Hafta, hedef ve ödül

```mermaid
erDiagram
  households ||--o| weeks : "içinde bulunulan hafta"
  weeks ||--o{ week_plan : "pazartesi planı"
  tasks ||--o{ week_plan : "düşen günleri"
  households ||--o{ rewards : "ödülleri"
  households ||--o{ reward_requests : "istekler"
  weeks {
    uuid household_id
    date week_start
    bool reached
    bool reward_done
  }
  week_plan {
    uuid task_id
    date day
    date doable_until
    int points
  }
  rewards {
    uuid id
    text title
    date opened_week
  }
```

```mermaid
flowchart TD
  A["Görev, tamamlama<br/>ya da ayar değişiyor"] --> B{"Bu haftanın<br/>planı var mı?"}
  B -->|Hayır| C["Değişmeden önceki<br/>görevlerden yaz"]
  B -->|Evet| D["Değişikliği yaz"]
  C --> D
  D --> E["Kalan günleri düşür<br/>ya da azalt"]
  E --> F["Hedefe ulaşıldı mı,<br/>ödül açılır mı?"]
```

- **Pazartesi planı için zamanlanmış iş yoktur.** Planı, haftanın ilk değişikliğinden hemen önce `ensure_week` yazar; o ana dek görevler aynı olduğu için sonuç pazartesi 00:00'dakiyle aynıdır. Okuma, plan yoksa aynı hesabı (`planned_days`) yazmadan yapar.
- **Yolları tablo tetikleyicileri yakalar:** `tasks` ekleme ve zorluk, tekrar, gün, silinme değişikliği; `task_completions` ekleme ve geri alma; `households.game_enabled`. Ödülü yazan `write_reward` kendisi çağırır. Bu değişiklikleri yapan yeni bir yol eklenirse plan kendiliğinden doğru kalır, ama yol evi önce kilitlemelidir. Görev satırının gerçekten silinmesi (`DELETE`) yakalanmaz; bugün böyle bir yol yoktur, görev `deleted_at` yazılarak silinir, satır yalnızca evle birlikte gider. Katılma, ayrılma ve ad değişikliği planı etkilemez; evin saat dilimini değiştiren yol yoktur, eklenirse haftaya da bakılır.
- Plana hafta içinde satır eklenmez ve puan artmaz; `trim_week_plan` yalnızca düşürür. `doable_until`, günün o hafta yapılabileceği son gündür: her günkü işte kendi günü, öbürlerinde pazar.
- `reached` saklanır, puan ve hedef saklanmaz. `refresh_week` her değişiklikten sonra yeniden hesaplar; oyun kapalıyken doğru olamaz, yalnızca yanlışa döner.
- `opened_week` boşsa ödül bekliyordur ve sonraki haftaya kendiliğinden taşınır. "Yaptık" satırı siler. `household_members` satırı silinince evin bütün ödülleri silinir.
- Ev başına tek hafta durur; yeni hafta yazılınca eskisi silinir. Ev sağlığı saklanmaz.

### Gider ve bütçe

```mermaid
erDiagram
  profiles |o--o{ expenses : "ödeyen"
  households ||--o{ expenses : "giderleri"
  households ||--o| budgets : "aylık bütçe"
  expenses ||--o{ expense_edits : "istekler"
  households ||--o{ deleted_expenses : "silinenler"
  households ||--o{ budget_requests : "istekler"
  expenses {
    uuid id
    bigint amount
    text category
    date spent_on
    text note
    bool paid_from_shared
    uuid payer_user_id
  }
  budgets {
    uuid household_id
    bigint amount
  }
```

- Tutarlar kuruştur. Toplam ve kalan saklanmaz; `get_expenses` her okumada hesaplar.
- Ödeyen üç durumdan biridir: `paid_from_shared` doğruysa "Ortak hesap"; değilse `payer_user_id` şu an üyeyse o üye, değilse ya da boşsa "Evden ayrılan kişi".
- Silinen giderin satırı silinir; `deleted_expenses` yalnızca giderin ve ekleme isteğinin kimliğini tutar.
- `expense_edits` ve `budget_requests` yazılmış istek kimlikleridir; yinelenen istek yeniden yazmaz.
- Ev silinince hepsi gider.

---

## 6. Telefon, sunucu ve canlı haber

### Bir istek (örnek: tamamlama)

```mermaid
%%{init: {"sequence": {"actorMargin": 12, "width": 110, "diagramMarginX": 4}}}%%
sequenceDiagram
  participant U as Uygulama
  participant P as public
  participant V as private
  Note over U: callFunction
  U->>P: rpc complete_task
  P->>V: complete_task
  Note over V: lock_home<br/>pending_due<br/>kaydı yazar
  V-->>P: ok, task
  P-->>U: ok, task
  Note over U: listeyi günceller
```

- Kilit sırası her yerde aynıdır: kişi, ev, evin satırları. Hesap silme bir fonksiyon değildir; aynı sırayı `profiles` tetikleyicisi `lock_homes_of_deleted_profile` sağlar. Hesaba bağlanan yeni bir tablo ya da sütun eklenirse onun evi de tetikleyiciye eklenir.
- `public` fonksiyonlar yalnızca aynı adlı `private` fonksiyonu çağırır; kural `private`'takindedir.
- Beklenen hatalar HTTP 200 ile `ok: false` ve `error` olarak döner. Hata adını ekrandaki metne [household.ts](../src/lib/household.ts), [tasks.ts](../src/lib/tasks.ts), [expenses.ts](../src/lib/expenses.ts), [month-chores.ts](../src/lib/month-chores.ts) ve [swaps.ts](../src/lib/swaps.ts) çevirir.
- Sözleşme: [ev-fonksiyonlari.md](api/ev-fonksiyonlari.md), [gorev-fonksiyonlari.md](api/gorev-fonksiyonlari.md), [gider-fonksiyonlari.md](api/gider-fonksiyonlari.md), [ozet-fonksiyonlari.md](api/ozet-fonksiyonlari.md), [hafta-fonksiyonlari.md](api/hafta-fonksiyonlari.md), [takas-fonksiyonlari.md](api/takas-fonksiyonlari.md).

### Canlı haber

```mermaid
%%{init: {"sequence": {"actorMargin": 12, "width": 110, "diagramMarginX": 4}}}%%
sequenceDiagram
  participant T as Sunucu
  participant K as Kanal
  participant U as Uygulama
  Note over T: tetikleyici,<br/>notify_users
  T->>K: realtime.send
  K-->>U: tasks_changed
  Note over U: 200 ms<br/>bekler
  U->>T: get_tasks
  T-->>U: güncel liste
```

Her kişinin kendi kanalı vardır (`user:` ve hesap kimliği). Alıcıları her değişiklikte sunucu seçer.

| Ne değişince | Tetikleyicinin fonksiyonu | Haber | Kime |
| --- | --- | --- | --- |
| `tasks` ekleme, güncelleme | `notify_tasks_changed` | `tasks_changed` | Evdekiler |
| `task_completions` ekleme, güncelleme (teşekkür de) | `notify_completions_changed` | `tasks_changed` | Evdekiler |
| `rewards` yazma, kaldırma, "Yaptık" | Tetikleyici yok; `write_reward` ve `finish_reward` `notify_reward_changed` çağırır | `tasks_changed` | Evdekiler |
| `swap_requests` açma, kabul, ret, geri çekme | Tetikleyici yok; `open_swap` ve `answer_swap` `notify_reward_changed` çağırır. Düşme, görevin ya da üyeliğin kendi haberiyle gelir | `tasks_changed` | Evdekiler |
| Takas sonucunun görülmesi | Tetikleyici yok; `dismiss_swap_result` `notify_users` çağırır | `tasks_changed` | Yalnızca gönderen |
| `expenses`, `budgets` ekleme, güncelleme, silme | `notify_expenses_changed` | `expenses_changed` | Evdekiler |
| `household_members` ekleme, silme | `notify_household_changed` | `household_changed` | Evdekiler ve çıkan kişi |
| `profiles` içinde ad | `notify_name_changed` | `household_changed` | Kişi ve ev arkadaşı |
| `households` içinde `game_enabled` | `notify_game_changed` | `household_changed` | Evdekiler |

- `get_tasks` her okunduğunda `get_home_week` de okunur; oyunlaştırma kapalıyken de, çünkü ayrılma onayı `has_reward` değerini ister.
- `tasks_changed` gelince `get_tasks`, `expenses_changed` gelince `get_expenses`, `household_changed` gelince `get_my_household` ile ikisi birden çağrılır. 200 ms içinde gelenler birleşir. Evi olmayan kişide `get_my_household`, "Fifti ayarları" açıkken ayrıca `profiles` okunur.
- "Giderler" bu oturumda hiç açılmadıysa `get_expenses` haberle çağrılmaz; ilk okuma sekme açılınca yapılır. Yalnızca bakılan ay okunur, öbür aylar açılınca yenilenir.
- "Ayın özeti" açıkken `tasks_changed` ve `household_changed` gelince `get_month_chores` de çağrılır. "Fifti ayarları" açıkken `household_changed` gelince `get_game_setting` çağrılır. `household_changed` ayrıca bakılmayan ayların eldeki kişi sayılarını bıraktırır.
- "Ayın özeti" yeni ayı `get_month_chores` yanıtından öğrenirse ve içinde bulunulan aya bakılıyorsa `get_expenses` de çağrılır. Eski bir ay ortak gelirse, elde kişi sayıları duran sonraki bir ay da okunur; oyunlaştırmanın kapandığı haberi kaçmışsa o sayılar dönülmeden kalkar.
- `get_game_setting` kişinin bu evde olmadığını söylerse `household_changed` gelmiş gibi yeniden okunur. Ayarın okunmasını başlatan zaten haberse bu yapılmaz; yoksa döngü olurdu.
- Haber kaçabilir. Bu yüzden sekme açılınca, uygulama öne gelince, aşağı çekilince ve kanal yeniden kurulunca da okunur; `day_ends_at` anında `get_tasks`, `get_home_week`, `get_expenses` ve özet açıkken `get_month_chores` yeniden istenir ([use-new-day.ts](../src/hooks/use-new-day.ts)).
- Evi olmayan kişide ev, haber ya da kanal gelince okunur; okuma başarısızsa aralıklarla yeniden denenir. Arka planda durur, yarıda kalan deneme öne gelince kanal kurulamasa da sürer.

---

## 7. Neyi değiştireceksem nereye bakarım

Satırı bul, soldan sağa ilerle. "Sunucu" sütunundaki fonksiyonun güncel hâlinin hangi dosyada olduğu [aşağıdadır](#sunucu-fonksiyonunun-güncel-hâli-nerede).

### Hesap ve ev

| Ne | Uygulama | Sunucu | Spec ve tasarım | Test |
| --- | --- | --- | --- | --- |
| Açılış, hangi ekranın açılacağı | [index.tsx](../app/index.tsx), [app/_layout.tsx](../app/_layout.tsx), [session-provider.tsx](../src/session/session-provider.tsx), [load-session.ts](../src/session/load-session.ts) | `get_my_household` | [hesap-ve-ev.md](specs/hesap-ve-ev.md), [acilis.md](design/acilis.md) | [auth-flow-test.tsx](../src/__tests__/auth-flow-test.tsx) |
| Giriş | [sign-in.tsx](../app/%28auth%29/sign-in.tsx), [auth-errors.ts](../src/lib/auth-errors.ts) | Supabase Auth | H2, [giris.md](design/giris.md) | [auth-flow-test.tsx](../src/__tests__/auth-flow-test.tsx) |
| Hesap açma | [sign-up.tsx](../app/%28auth%29/sign-up.tsx), [auth-errors.ts](../src/lib/auth-errors.ts) | Supabase Auth, `handle_new_user` | H1, [kayit.md](design/kayit.md) | [auth-flow-test.tsx](../src/__tests__/auth-flow-test.tsx), [04_hesap_test.sql](../supabase/tests/04_hesap_test.sql) |
| Çıkış, oturumun saklanması | [session-provider.tsx](../src/session/session-provider.tsx), [supabase.ts](../src/lib/supabase.ts) | Supabase Auth | H3 | [auth-flow-test.tsx](../src/__tests__/auth-flow-test.tsx), [cold-start-sign-out-test.tsx](../src/__tests__/cold-start-sign-out-test.tsx) |
| Ev seçimi | [home-choice.tsx](../app/%28no-home%29/home-choice.tsx) | - | [ev-secimi.md](design/ev-secimi.md) | [home-flow-test.tsx](../src/__tests__/home-flow-test.tsx) |
| Başka telefondan katılınca evin açılması | [(no-home)/_layout.tsx](../app/%28no-home%29/_layout.tsx), [use-joined-home.ts](../src/hooks/use-joined-home.ts) | `get_my_household`, `notify_household_changed` | [ev-secimi.md](design/ev-secimi.md) | [live-test.tsx](../src/__tests__/live-test.tsx), [settings-test.tsx](../src/__tests__/settings-test.tsx) |
| Ev bilgisini gösterme; geç gelen yanıtın yeni durumu ezmemesi | [session-provider.tsx](../src/session/session-provider.tsx) içinde `startHomeRequest`, [use-household.ts](../src/session/use-household.ts) | - | - | [live-test.tsx](../src/__tests__/live-test.tsx), [settings-test.tsx](../src/__tests__/settings-test.tsx) |
| Evi olmayan kişinin ayarları | [no-home-settings.tsx](../app/%28no-home%29/no-home-settings.tsx) (ekranın kendisi [settings.tsx](../app/settings.tsx)), [use-my-name.ts](../src/hooks/use-my-name.ts), [household.ts](../src/lib/household.ts) | `profiles` tablosu, `get_my_household`, `update_display_name` | [ev-secimi.md](design/ev-secimi.md), [ayarlar.md](design/ayarlar.md) | [settings-test.tsx](../src/__tests__/settings-test.tsx) |
| Ev kurma | [home-create.tsx](../app/%28no-home%29/home-create.tsx), [household.ts](../src/lib/household.ts) | `create_household` | H4, [ev-kurma.md](design/ev-kurma.md) | [home-flow-test.tsx](../src/__tests__/home-flow-test.tsx), [05_ev_fonksiyonlari_test.sql](../supabase/tests/05_ev_fonksiyonlari_test.sql) |
| Kodla katılma | [home-join.tsx](../app/%28no-home%29/home-join.tsx), [household.ts](../src/lib/household.ts) | `join_household`, `try_join_household` | H6, [kodla-katilma.md](design/kodla-katilma.md) | [home-flow-test.tsx](../src/__tests__/home-flow-test.tsx), [05_ev_fonksiyonlari_test.sql](../supabase/tests/05_ev_fonksiyonlari_test.sql) |
| Yanlış kod sınırı (15 dakikada 5) | - | `too_many_join_attempts`, `client_ip`, `purge_join_attempts` | H6.7 | [05_ev_fonksiyonlari_test.sql](../supabase/tests/05_ev_fonksiyonlari_test.sql), [06_ip_silme_test.sql](../supabase/tests/06_ip_silme_test.sql) |
| Davet kodu: biçim, 7 gün, paylaşma, yenileme | [invite-card.tsx](../src/components/invite-card.tsx), [use-home.ts](../src/hooks/use-home.ts) | `generate_invite_code`, `issue_invite_code`, `renew_invite_code`, `invite_json` | H5, [ev-ekrani.md](design/ev-ekrani.md) | [home-flow-test.tsx](../src/__tests__/home-flow-test.tsx), [05_ev_fonksiyonlari_test.sql](../supabase/tests/05_ev_fonksiyonlari_test.sql) |
| "Ev" ekranı, evdekiler | [home.tsx](../app/%28has-home%29/%28tabs%29/home.tsx), [member-list.tsx](../src/components/member-list.tsx), [use-home.ts](../src/hooks/use-home.ts) | `get_my_household`, `household_result` | H13, [ev-ekrani.md](design/ev-ekrani.md) | [home-flow-test.tsx](../src/__tests__/home-flow-test.tsx) |
| Evden ayrılma | [manage-home-card.tsx](../src/components/manage-home-card.tsx), [use-home.ts](../src/hooks/use-home.ts) | `leave_household` | [evden-ayrilma.md](specs/evden-ayrilma.md), [ev-ekrani.md](design/ev-ekrani.md) | [home-flow-test.tsx](../src/__tests__/home-flow-test.tsx), [09_ayrilma_test.sql](../supabase/tests/09_ayrilma_test.sql) |
| Ev silme | [manage-home-card.tsx](../src/components/manage-home-card.tsx), [use-home.ts](../src/hooks/use-home.ts) | `delete_household`, `delete_empty_household` | H7, H13, [ev-ekrani.md](design/ev-ekrani.md) | [home-flow-test.tsx](../src/__tests__/home-flow-test.tsx), [05_ev_fonksiyonlari_test.sql](../supabase/tests/05_ev_fonksiyonlari_test.sql), [09_ayrilma_test.sql](../supabase/tests/09_ayrilma_test.sql) |
| Adını değiştirme | [settings.tsx](../app/settings.tsx), [name-form.tsx](../src/components/name-form.tsx), [use-my-name.ts](../src/hooks/use-my-name.ts), [session-provider.tsx](../src/session/session-provider.tsx) | `update_display_name` | [ayarlar.md](design/ayarlar.md) | [settings-test.tsx](../src/__tests__/settings-test.tsx), [10_ad_degistirme_test.sql](../supabase/tests/10_ad_degistirme_test.sql) |

### Görevler

| Ne | Uygulama | Sunucu | Spec ve tasarım | Test |
| --- | --- | --- | --- | --- |
| Alt menü | [(tabs)/_layout.tsx](../app/%28has-home%29/%28tabs%29/_layout.tsx), [tab-bar.tsx](../src/components/tab-bar.tsx) | - | H8, [alt-menu.md](design/alt-menu.md) | [tabs-test.tsx](../src/__tests__/tabs-test.tsx) |
| "Bugün": bölümler, sıra, boş durumlar | [today.tsx](../app/%28has-home%29/%28tabs%29/today.tsx), [today.ts](../src/lib/today.ts), [use-today-layout.ts](../src/hooks/use-today-layout.ts), [today-row.tsx](../src/components/today-row.tsx) | `get_tasks`, `tasks_json` | H11, [bugun.md](design/bugun.md) | [today-test.tsx](../src/__tests__/today-test.tsx) |
| "Görevler" listesi | [tasks.tsx](../app/%28has-home%29/%28tabs%29/tasks.tsx), [task-row.tsx](../src/components/task-row.tsx), [tasks.ts](../src/lib/tasks.ts) | `get_tasks`, `tasks_json` | H10, [gorevler.md](design/gorevler.md) | [tasks-test.tsx](../src/__tests__/tasks-test.tsx) |
| Ekleme ve düzenleme, hazır seçimler | [task-form.tsx](../app/%28has-home%29/task-form.tsx), [tasks.ts](../src/lib/tasks.ts) | `create_task`, `update_task` | H9, H10, [gorev-formu.md](design/gorev-formu.md) | [tasks-test.tsx](../src/__tests__/tasks-test.tsx), [07_gorevler_test.sql](../supabase/tests/07_gorevler_test.sql) |
| Görev silme | [task-form.tsx](../app/%28has-home%29/task-form.tsx) | `delete_task` | H10.4, [gorev-formu.md](design/gorev-formu.md) | [tasks-test.tsx](../src/__tests__/tasks-test.tsx), [07_gorevler_test.sql](../supabase/tests/07_gorevler_test.sql) |
| Tekrar, dönem, gecikme | Yalnızca gösterir | `occurrences`, `day_in_month`, `pending_due`, `tasks_json` | [gorevler-ve-bugun.md](specs/gorevler-ve-bugun.md), "Kavramlar" | [07_gorevler_test.sql](../supabase/tests/07_gorevler_test.sql) |
| Günün ne zaman değiştiği, saat dilimi | [home-create.tsx](../app/%28no-home%29/home-create.tsx), [use-tasks.ts](../src/hooks/use-tasks.ts) | `household_today`, `valid_timezone` | "Kavramlar", H11.9 | [today-test.tsx](../src/__tests__/today-test.tsx), [07_gorevler_test.sql](../supabase/tests/07_gorevler_test.sql) |
| Tamamlama, dairenin hazır seçimi | [today-row.tsx](../src/components/today-row.tsx), [task-sheet.tsx](../src/components/task-sheet.tsx), [use-task-actions.ts](../src/hooks/use-task-actions.ts) | `complete_task` | H11, [bugun.md](design/bugun.md) | [today-test.tsx](../src/__tests__/today-test.tsx), [07_gorevler_test.sql](../supabase/tests/07_gorevler_test.sql) |
| Geri alma | [use-task-actions.ts](../src/hooks/use-task-actions.ts), [completion-line.tsx](../src/components/completion-line.tsx), [last-completion-card.tsx](../src/components/last-completion-card.tsx) | `undo_completion`, `completion_json` | H12, [bugun.md](design/bugun.md), [gorev-formu.md](design/gorev-formu.md) | [today-test.tsx](../src/__tests__/today-test.tsx), [tasks-test.tsx](../src/__tests__/tasks-test.tsx), [07_gorevler_test.sql](../supabase/tests/07_gorevler_test.sql) |
| İşin puanı, günde 2 sınırı, teşekkür | [today-row.tsx](../src/components/today-row.tsx), [thanks-part.tsx](../src/components/thanks-part.tsx), [completion-line.tsx](../src/components/completion-line.tsx), [last-completion-card.tsx](../src/components/last-completion-card.tsx), [use-task-actions.ts](../src/hooks/use-task-actions.ts), [use-today-layout.ts](../src/hooks/use-today-layout.ts), [use-points.ts](../src/i18n/use-points.ts) | `chore_points`, `thanks_points`, `thank_completion`, `thanks_obstacle`, `completion_json`, `complete_task` (zorluğu yazar) | H26, H28, [puanli-oyun.md](specs/puanli-oyun.md), [bugun.md](design/bugun.md) | [today-test.tsx](../src/__tests__/today-test.tsx), [tasks-test.tsx](../src/__tests__/tasks-test.tsx), [15_puan_test.sql](../supabase/tests/15_puan_test.sql), [api-ve-yaris-testi.sh](../supabase/scripts/api-ve-yaris-testi.sh), [canli-baglanti-testi.mjs](../supabase/scripts/canli-baglanti-testi.mjs) |
| Takas: istek, yanıt, seferin sorumlusu, haftalık hak | [swap.tsx](../app/%28has-home%29/swap.tsx), [swap-card.tsx](../src/components/swap-card.tsx), [swap-pair.tsx](../src/components/swap-pair.tsx), [swap-form-card.tsx](../src/components/swap-form-card.tsx), [news-bar.tsx](../src/components/news-bar.tsx), [tab-bar.tsx](../src/components/tab-bar.tsx) (nokta), [swaps.ts](../src/lib/swaps.ts), [use-swap-actions.ts](../src/hooks/use-swap-actions.ts), [use-swap-results.ts](../src/hooks/use-swap-results.ts), [use-swap-reason.ts](../src/hooks/use-swap-reason.ts), [use-today-layout.ts](../src/hooks/use-today-layout.ts) | `open_swap`, `answer_swap` (`accept_swap`, `reject_swap`, `withdraw_swap`), `dismiss_swap_result`, `task_turn`, `swaps_json`, `close_swap`, `settle_swaps`, `update_swaps_after_task`, `update_swaps_after_completion`, `end_swaps_of_left_home` | H33-H35, [gorev-takasi.md](specs/gorev-takasi.md), [takas-fonksiyonlari.md](api/takas-fonksiyonlari.md) | [swap-test.tsx](../src/__tests__/swap-test.tsx), [17_takas_test.sql](../supabase/tests/17_takas_test.sql), [api-ve-yaris-testi.sh](../supabase/scripts/api-ve-yaris-testi.sh), [canli-baglanti-testi.mjs](../supabase/scripts/canli-baglanti-testi.mjs) |
| "Sen yaptın", "Evden ayrılan kişi" | [use-done-by.ts](../src/i18n/use-done-by.ts) | `person_json` | H14.5, [bugun.md](design/bugun.md) | [today-test.tsx](../src/__tests__/today-test.tsx), [08_gorev_yalitim_test.sql](../supabase/tests/08_gorev_yalitim_test.sql) |
| Canlı haber | [live-updates.ts](../src/lib/live-updates.ts), [use-live-connection.ts](../src/session/use-live-connection.ts), [use-tasks.ts](../src/hooks/use-tasks.ts) | `notify_users` ve 6. bölümdeki tablo | H12.5, [gorev-fonksiyonlari.md](api/gorev-fonksiyonlari.md) | [live-test.tsx](../src/__tests__/live-test.tsx), [canli-baglanti-testi.mjs](../supabase/scripts/canli-baglanti-testi.mjs) |

### Giderler ve bütçe

Sözleşme: [gider-fonksiyonlari.md](api/gider-fonksiyonlari.md).

| Ne | Uygulama | Sunucu | Spec ve tasarım | Test |
| --- | --- | --- | --- | --- |
| Ayın listesi, toplam, ay sınırları | [expenses.tsx](../app/%28has-home%29/%28tabs%29/expenses.tsx), [use-expenses.ts](../src/hooks/use-expenses.ts), [expense-list.tsx](../src/components/expense-list.tsx), [expense-row.tsx](../src/components/expense-row.tsx), [expense-summary.tsx](../src/components/expense-summary.tsx), [month-navigation.tsx](../src/components/month-navigation.tsx), [month-switcher.tsx](../src/components/month-switcher.tsx) | `get_expenses`, `expense_json`, `month_start` | H16, [giderler.md](specs/giderler.md), [giderler.md (tasarım)](design/giderler.md) | [expenses-test.tsx](../src/__tests__/expenses-test.tsx), [expenses-test.ts](../src/lib/__tests__/expenses-test.ts), [expense-layout-test.tsx](../src/components/__tests__/expense-layout-test.tsx), [11_giderler_test.sql](../supabase/tests/11_giderler_test.sql) |
| Ekleme, düzenleme, silme | [expense-form.tsx](../app/%28has-home%29/expense-form.tsx), [expenses.ts](../src/lib/expenses.ts), [expense-saver.ts](../src/lib/expense-saver.ts) (yineleme) | `create_expense`, `update_expense`, `delete_expense` | H15, H17, [gider-formu.md](design/gider-formu.md) | [expenses-test.tsx](../src/__tests__/expenses-test.tsx), [11_giderler_test.sql](../supabase/tests/11_giderler_test.sql), [api-ve-yaris-testi.sh](../supabase/scripts/api-ve-yaris-testi.sh) |
| Tutarın yazımı ve gösterimi | [money.ts](../src/lib/money.ts), [amount-field.tsx](../src/components/amount-field.tsx) | `expenses_amount_range` | H15.3, H15.4, [gider-formu.md](design/gider-formu.md) | [money-test.ts](../src/lib/__tests__/money-test.ts) |
| Kategoriler | [expenses.ts](../src/lib/expenses.ts), [option-grid.tsx](../src/components/option-grid.tsx) | `expenses_category_valid` | H15.5 | [expenses-test.tsx](../src/__tests__/expenses-test.tsx), [11_giderler_test.sql](../supabase/tests/11_giderler_test.sql) |
| Tarih sınırı (12 ay) | [expense-date-field.tsx](../src/components/expense-date-field.tsx), [local-date.ts](../src/lib/local-date.ts) | `earliest_expense_date` | H15.7, [gider-formu.md](design/gider-formu.md) | [expenses-test.tsx](../src/__tests__/expenses-test.tsx), [11_giderler_test.sql](../supabase/tests/11_giderler_test.sql) |
| Ödeyen: üye, ortak hesap, ayrılan | [expense-form.tsx](../app/%28has-home%29/expense-form.tsx), [use-paid-by.ts](../src/i18n/use-paid-by.ts) | `resolve_payer`, `expense_json`, `person_json` | H19.4 | [expenses-test.tsx](../src/__tests__/expenses-test.tsx), [12_gider_yalitim_test.sql](../supabase/tests/12_gider_yalitim_test.sql) |
| Bütçe ve kalan | [budget-form.tsx](../app/%28has-home%29/budget-form.tsx), [budget-saver.ts](../src/lib/budget-saver.ts) ve [value-saver.ts](../src/lib/value-saver.ts) (yineleme), [expense-summary.tsx](../src/components/expense-summary.tsx), [use-expenses.ts](../src/hooks/use-expenses.ts) | `set_budget`, `remove_budget`, `write_budget`, `get_expenses` | H18, [butce.md](design/butce.md) | [budget-test.tsx](../src/__tests__/budget-test.tsx), [11_giderler_test.sql](../supabase/tests/11_giderler_test.sql) |
| Canlı haber, öne gelince yenileme | [live-updates.ts](../src/lib/live-updates.ts), [use-expenses.ts](../src/hooks/use-expenses.ts), [use-app-return.ts](../src/hooks/use-app-return.ts), [use-new-day.ts](../src/hooks/use-new-day.ts) | `notify_expenses_changed` | H16.8, H19.1, H19.2 | [live-test.tsx](../src/__tests__/live-test.tsx), [12_gider_yalitim_test.sql](../supabase/tests/12_gider_yalitim_test.sql), [canli-baglanti-testi.mjs](../supabase/scripts/canli-baglanti-testi.mjs) |

### Ayın özeti ve oyunlaştırma

Sözleşme: [ozet-fonksiyonlari.md](api/ozet-fonksiyonlari.md). Bakılan ay, "Giderler"le ortaktır ([use-expenses.ts](../src/hooks/use-expenses.ts)).

| Ne | Uygulama | Sunucu | Spec ve tasarım | Test |
| --- | --- | --- | --- | --- |
| Ekran, aylar, hata ve yüklenme | [month-summary.tsx](../app/%28has-home%29/month-summary.tsx), [month-navigation.tsx](../src/components/month-navigation.tsx), [summary-card.tsx](../src/components/summary-card.tsx) | - | H21, H24, [ayin-ozeti.md](design/ayin-ozeti.md) | [month-summary-test.tsx](../src/__tests__/month-summary-test.tsx) |
| Kategori toplamları | [expenses.ts](../src/lib/expenses.ts) (`categoryTotals`), [money-card.tsx](../src/components/money-card.tsx) | `get_expenses` | H22, [ayin-ozeti.md](design/ayin-ozeti.md) | [month-chores-test.ts](../src/lib/__tests__/month-chores-test.ts), [summary-layout-test.tsx](../src/components/__tests__/summary-layout-test.tsx) |
| Ayın biten işleri, yarış ya da ortak görünüm | [month-chores.ts](../src/lib/month-chores.ts), [use-month-chores.ts](../src/hooks/use-month-chores.ts), [chores-card.tsx](../src/components/chores-card.tsx), [use-chore-texts.ts](../src/i18n/use-chore-texts.ts) | `get_month_chores` | H23, [katki-ve-butce.md](specs/katki-ve-butce.md), [ayin-ozeti.md](design/ayin-ozeti.md) | [month-summary-test.tsx](../src/__tests__/month-summary-test.tsx), [month-chores-test.ts](../src/lib/__tests__/month-chores-test.ts), [13_is_sayisi_test.sql](../supabase/tests/13_is_sayisi_test.sql) |
| Puanlı yarış | [month-chores.ts](../src/lib/month-chores.ts), [chores-card.tsx](../src/components/chores-card.tsx), [use-points.ts](../src/i18n/use-points.ts) | `get_month_chores` (`points`, `place`, `includes_thanks`), `point_events` | H27, [puanli-oyun.md](specs/puanli-oyun.md), [ayin-ozeti.md](design/ayin-ozeti.md) | [month-summary-test.tsx](../src/__tests__/month-summary-test.tsx), [month-chores-test.ts](../src/lib/__tests__/month-chores-test.ts), [15_puan_test.sql](../supabase/tests/15_puan_test.sql) |
| Oyunlaştırma ayarı | [settings.tsx](../app/settings.tsx), [game-setting.tsx](../src/components/game-setting.tsx), [use-game-setting.ts](../src/hooks/use-game-setting.ts) | `get_game_setting`, `set_game_enabled`, `notify_game_changed` | H25, [ayarlar.md](design/ayarlar.md) | [game-setting-test.tsx](../src/__tests__/game-setting-test.tsx), [14_oyunlastirma_test.sql](../supabase/tests/14_oyunlastirma_test.sql), [api-ve-yaris-testi.sh](../supabase/scripts/api-ve-yaris-testi.sh), [canli-baglanti-testi.mjs](../supabase/scripts/canli-baglanti-testi.mjs) |
| Haftalık hedef, pazartesi planı | [week-strip.tsx](../src/components/week-strip.tsx), [week.tsx](../app/%28has-home%29/week.tsx), [week-cards.tsx](../src/components/week-cards.tsx), [week.ts](../src/lib/week.ts), [use-week.ts](../src/hooks/use-week.ts), [use-week-texts.ts](../src/i18n/use-week-texts.ts) | `get_home_week`, `home_week_json`, `ensure_week`, `planned_days`, `trim_week_plan`, `refresh_week`, `week_points`, `week_goal` | H29, H32, [puanli-oyun.md](specs/puanli-oyun.md), [evin-haftasi.md](design/evin-haftasi.md), [hafta-fonksiyonlari.md](api/hafta-fonksiyonlari.md) | [week-test.tsx](../src/__tests__/week-test.tsx), [16_hafta_test.sql](../supabase/tests/16_hafta_test.sql), [api-ve-yaris-testi.sh](../supabase/scripts/api-ve-yaris-testi.sh) |
| Ödül, "Yaptık" | [reward-form.tsx](../app/%28has-home%29/reward-form.tsx), [reward-card.tsx](../src/components/reward-card.tsx), [reward-saver.ts](../src/lib/reward-saver.ts), [value-saver.ts](../src/lib/value-saver.ts) (yineleme), [manage-home-card.tsx](../src/components/manage-home-card.tsx) (ayrılma onayı) | `set_reward`, `remove_reward`, `write_reward`, `finish_reward`, `delete_rewards_of_left_home` | H30, H32.5, [evin-haftasi.md](design/evin-haftasi.md) | [week-test.tsx](../src/__tests__/week-test.tsx), [16_hafta_test.sql](../supabase/tests/16_hafta_test.sql), [api-ve-yaris-testi.sh](../supabase/scripts/api-ve-yaris-testi.sh), [canli-baglanti-testi.mjs](../supabase/scripts/canli-baglanti-testi.mjs) |
| Ev sağlığı | [week-cards.tsx](../src/components/week-cards.tsx) | `health_json`, `is_waiting` | H31, [evin-haftasi.md](design/evin-haftasi.md) | [week-test.tsx](../src/__tests__/week-test.tsx), [16_hafta_test.sql](../supabase/tests/16_hafta_test.sql) |

### Her yeri ilgilendirenler

| Ne | Nerede | Belge | Test |
| --- | --- | --- | --- |
| Ekrandaki bir yazı | [tr.json](../src/i18n/tr.json), [en.json](../src/i18n/en.json) | [metinler.md](design/metinler.md) | [i18n-test.ts](../src/i18n/__tests__/i18n-test.ts) |
| Renk, boşluk, yazı boyu | [colors.ts](../src/theme/colors.ts), [layout.ts](../src/theme/layout.ts), [typography.ts](../src/theme/typography.ts) | [tema.md](design/tema.md) | [contrast-test.ts](../src/theme/__tests__/contrast-test.ts) |
| Büyük yazı, kelimelerin bölünmemesi, klavye açıkken form | [app-text.tsx](../src/components/app-text.tsx), [fit-words.ts](../src/theme/fit-words.ts), [screen.tsx](../src/components/screen.tsx) | [tema.md](design/tema.md) | [app-text-test.tsx](../src/components/__tests__/app-text-test.tsx), [fit-words-test.ts](../src/theme/__tests__/fit-words-test.ts), [screen-test.tsx](../src/components/__tests__/screen-test.tsx) |
| Görünüm ve dil seçimi | [settings.tsx](../app/settings.tsx), [preferences.ts](../src/lib/preferences.ts), [appearance.ts](../src/theme/appearance.ts), [index.ts](../src/i18n/index.ts) | [ayarlar.md](design/ayarlar.md) | [settings-test.tsx](../src/__tests__/settings-test.tsx), [settings-cold-start-test.tsx](../src/__tests__/settings-cold-start-test.tsx) |
| Tarih yazımı | [format-date.ts](../src/i18n/format-date.ts), [use-format-day.ts](../src/i18n/use-format-day.ts), [local-date.ts](../src/lib/local-date.ts) | [metinler.md](design/metinler.md) | [format-date-test.ts](../src/i18n/__tests__/format-date-test.ts), [local-date-test.ts](../src/lib/__tests__/local-date-test.ts) |
| Bağlantı hatası, bekleme süresi | [call-function.ts](../src/lib/call-function.ts), [fetch-with-timeout.ts](../src/lib/fetch-with-timeout.ts) | E8 ve E9, [hesap-ve-ev.md](specs/hesap-ve-ev.md) | [fetch-with-timeout-test.ts](../src/lib/__tests__/fetch-with-timeout-test.ts) |
| Kim neyi görebilir (RLS, yetkiler) | [20261226000000_profil_ev_uyelik.sql](../supabase/migrations/20261226000000_profil_ev_uyelik.sql), [20261226140000_gorevler.sql](../supabase/migrations/20261226140000_gorevler.sql), [20261226180000_giderler.sql](../supabase/migrations/20261226180000_giderler.sql), [20270101120000_oyunlastirma_ve_is_sayilari.sql](../supabase/migrations/20270101120000_oyunlastirma_ve_is_sayilari.sql), [20270101130000_puan_ve_tesekkur.sql](../supabase/migrations/20270101130000_puan_ve_tesekkur.sql), [20270101140000_hedef_odul_saglik.sql](../supabase/migrations/20270101140000_hedef_odul_saglik.sql), [20270101150000_gorev_takasi.sql](../supabase/migrations/20270101150000_gorev_takasi.sql) | G.3, G.7, G.10, H32.7, H35.8 | [01_sema_test.sql](../supabase/tests/01_sema_test.sql), [03_yalitim_test.sql](../supabase/tests/03_yalitim_test.sql), [08_gorev_yalitim_test.sql](../supabase/tests/08_gorev_yalitim_test.sql), [12_gider_yalitim_test.sql](../supabase/tests/12_gider_yalitim_test.sql), [14_oyunlastirma_test.sql](../supabase/tests/14_oyunlastirma_test.sql), [15_puan_test.sql](../supabase/tests/15_puan_test.sql), [16_hafta_test.sql](../supabase/tests/16_hafta_test.sql), [17_takas_test.sql](../supabase/tests/17_takas_test.sql) |
| PR'da çalışan kontroller | [ci.yml](../.github/workflows/ci.yml), [veritabani.yml](../.github/workflows/veritabani.yml) | [CLAUDE.md](../CLAUDE.md) | - |
| Simülatörde baştan sona deneme | [ev-akisi.yaml](../e2e/ev-akisi.yaml), [gorev-akisi.yaml](../e2e/gorev-akisi.yaml), [gider-akisi.yaml](../e2e/gider-akisi.yaml), [butce-akisi.yaml](../e2e/butce-akisi.yaml), [ayrilma-akisi.yaml](../e2e/ayrilma-akisi.yaml), [ev-arkadasi-akisi.yaml](../e2e/ev-arkadasi-akisi.yaml), [ozet-akisi.yaml](../e2e/ozet-akisi.yaml), [puan-akisi.yaml](../e2e/puan-akisi.yaml), [hafta-akisi.yaml](../e2e/hafta-akisi.yaml) | [e2e/README.md](../e2e/README.md) | - |

### Aynı kural birden çok yerde

Bunlardan biri değişirse hepsi birlikte değişir; ekrandaki yazıda sayı geçiyorsa [tr.json](../src/i18n/tr.json) ve [en.json](../src/i18n/en.json) da.

| Kural | Uygulama | Sunucu |
| --- | --- | --- |
| Kişi adı en çok 20 | [validation.ts](../src/lib/validation.ts) | `profiles_display_name_length` |
| Ev adı en çok 30 | [validation.ts](../src/lib/validation.ts) | `households_name_length` |
| Görev adı en çok 50 | [validation.ts](../src/lib/validation.ts) | `tasks_title_length` |
| Davet kodu 6 karakter | [validation.ts](../src/lib/validation.ts) | `generate_invite_code`, `household_invites_code_format` |
| Davet kodu 7 gün | Yalnızca yazılar | `issue_invite_code`, `household_invites` tablosunda `expires_at` varsayılanı |
| Adlarda kenar boşluğu ve görünmeyen karakter | [validation.ts](../src/lib/validation.ts) | `trim_text`; `profiles_display_name_trimmed`, `profiles_display_name_visible`, `households_name_trimmed`, `households_name_visible`, `tasks_title_trimmed`, `tasks_title_visible`, `rewards_title_trimmed`, `rewards_title_visible` |
| Şifre en az 8 | [validation.ts](../src/lib/validation.ts) | [config.toml](../supabase/config.toml) (yerel); buluttaki değer Supabase panelinde |
| Geri alma 24 saat | Yalnızca yazılar | `undo_completion`, `completion_json` |
| Teşekkür 24 saat | Yok; düğmeyi sunucunun yanıtı gösterir | `thanks_obstacle` |
| Kolay 5, orta 10, zor 20 puan | `DIFFICULTY_POINTS`, [tasks.ts](../src/lib/tasks.ts); yalnızca formda yazar | `difficulty_points` |
| Ödül en çok 50 karakter | [validation.ts](../src/lib/validation.ts) | `rewards_title_length` |
| Haftada en çok 2 takas isteği | Kalan hak sunucudan gelir | `open_swap`, `swaps_json` |
| Hedef, planın %80'i | Sunucudan gelir | `week_goal` |
| Teşekkür 2 puan | Yalnızca yazı: `summary.race.thanks` | `thanks_points` |
| Gider 0,01 - 1.000.000,00 TL | [money.ts](../src/lib/money.ts) | `expenses_amount_range` |
| Bütçe 0,01 - 10.000.000,00 TL | [money.ts](../src/lib/money.ts) | `budgets_amount_range` |
| Gider notu en çok 50 karakter | [validation.ts](../src/lib/validation.ts) | `expenses_note_length`, `clean_note` |
| Gider kategorileri | [expenses.ts](../src/lib/expenses.ts) | `expenses_category_valid` |
| 12 ay geriye gidebilme | Sunucudan gelir; ilk yanıttan önce [use-expenses.ts](../src/hooks/use-expenses.ts) | `earliest_expense_date`, `get_expenses` |

Uygulama testleri gerçek sunucu yerine [fake-supabase.ts](../src/testing/fake-supabase.ts) kullanır. Sunucu kuralı değişince o da güncellenir, yoksa testler eski kuralla geçer.

### Sunucu fonksiyonunun güncel hâli nerede

Uygulanmış bir migration yeniden çalışmaz; değişiklik yeni bir dosyayla gelir. Aynı fonksiyon birkaç dosyada geçiyorsa **en yenisi** geçerlidir. Yeni hâli yazarken ondan başla. Tablo, kuralın durduğu `private` fonksiyonları gösterir.

| Dosya | Güncel hâli burada olanlar |
| --- | --- |
| [20261226000000_profil_ev_uyelik.sql](../supabase/migrations/20261226000000_profil_ev_uyelik.sql) | `current_household_id`, `delete_empty_household` |
| [20261226120000_ev_fonksiyonlari.sql](../supabase/migrations/20261226120000_ev_fonksiyonlari.sql) | `trim_text`, `normalize_invite_code`, `generate_invite_code`, `issue_invite_code`, `invite_json`, `household_result`, `client_ip`, `too_many_join_attempts`, `purge_join_attempts`, `require_plain_join_request`, `get_my_household`, `renew_invite_code`, `try_join_household`, `join_household` |
| [20261226130000_ip_kayitlarini_silme.sql](../supabase/migrations/20261226130000_ip_kayitlarini_silme.sql) | `purge_cron_history` |
| [20261226140000_gorevler.sql](../supabase/migrations/20261226140000_gorevler.sql) | `lock_caller`*, `create_household`*, `valid_timezone`, `lock_home`, `clock`, `household_today`, `day_in_month`, `occurrences`, `pending_due`, `person_json`, `task_result`, `failure`, `valid_assignee`, `create_task`, `update_task`, `delete_task`, `undo_completion` |
| [20261226150000_canli_duyuru.sql](../supabase/migrations/20261226150000_canli_duyuru.sql) | `notify_users`, `notify_tasks_changed`, `notify_completions_changed`, `notify_household_changed` |
| [20261226160000_evden_ayrilma.sql](../supabase/migrations/20261226160000_evden_ayrilma.sql) | `delete_household`*, `leave_household` |
| [20261226170000_ad_degistirme.sql](../supabase/migrations/20261226170000_ad_degistirme.sql) | `handle_new_user`*, `update_display_name`, `notify_name_changed` |
| [20261226180000_giderler.sql](../supabase/migrations/20261226180000_giderler.sql) | `month_start`, `earliest_expense_date`, `clean_note`, `resolve_payer`, `expense_json`, `get_expenses`, `create_expense`, `update_expense`, `delete_expense`, `write_budget`, `set_budget`, `remove_budget`, `notify_expenses_changed` |
| [20261226190000_hesap_silme_kilit_sirasi.sql](../supabase/migrations/20261226190000_hesap_silme_kilit_sirasi.sql) | Yalnızca tetikleyici `lock_homes_before_delete` |
| [20270101120000_oyunlastirma_ve_is_sayilari.sql](../supabase/migrations/20270101120000_oyunlastirma_ve_is_sayilari.sql) | `get_game_setting`, `set_game_enabled`, `notify_game_changed` |
| [20270101130000_puan_ve_tesekkur.sql](../supabase/migrations/20270101130000_puan_ve_tesekkur.sql) | `thanks_points`, `thanks_obstacle`, `thank_completion`, `completion_json`*, `complete_task`*, `get_month_chores`*; görünüm `point_events` |
| [20270101140000_hedef_odul_saglik.sql](../supabase/migrations/20270101140000_hedef_odul_saglik.sql) | `chore_points`*, `difficulty_points`, `week_start`, `planned_days`, `week_points`, `week_goal`, `ensure_week`, `trim_week_plan`, `refresh_week`, `ensure_week_before_task`, `update_week_after_task`, `update_week_after_completion`, `update_week_after_game_setting`, `delete_rewards_of_left_home`, `is_waiting`, `health_json`, `home_week_json`, `get_home_week`, `notify_reward_changed`, `write_reward`, `set_reward`, `remove_reward`, `finish_reward` |
| [20270101150000_gorev_takasi.sql](../supabase/migrations/20270101150000_gorev_takasi.sql) | `tasks_json`*, `get_tasks`*, `lock_homes_of_deleted_profile`*, `task_list_json`, `task_turn`, `swap_json`, `swaps_json`, `close_swap`, `settle_swaps`, `update_swaps_after_task`, `update_swaps_after_completion`, `end_swaps_of_left_home`, `open_swap`, `answer_swap`, `accept_swap`, `reject_swap`, `withdraw_swap`, `dismiss_swap_result` |

\* Daha eski bir dosyada da geçer; oradaki `private` hâli geçersizdir.

Aynı adlı `public` fonksiyon, `private` olanla aynı dosyadadır. Ayrı olanlar: `public.delete_household`, [20261226120000_ev_fonksiyonlari.sql](../supabase/migrations/20261226120000_ev_fonksiyonlari.sql); `public.get_tasks` ve `public.complete_task`, [20261226140000_gorevler.sql](../supabase/migrations/20261226140000_gorevler.sql); `public.get_month_chores`, [20270101120000_oyunlastirma_ve_is_sayilari.sql](../supabase/migrations/20270101120000_oyunlastirma_ve_is_sayilari.sql). Girdi değişirse ikisi de değişir.

---

## Güncel tutma

Bir ekran, geçiş, tablo, fonksiyon ya da kural değişince bu dosya aynı PR'da güncellenir.
