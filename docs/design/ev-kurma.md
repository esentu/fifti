# Ev kurma

Hikâye: H4. Ev seçiminden açılır.

## Yerleşim
1. Üst satır: geri
2. Başlık `homeCreate.title`
3. Ev adı alanı, yardım `field.homeName.hint`
4. Seçenek listesi `field.homeType.label`: `home.type.couple`, `home.type.family`, `home.type.housemates`
5. Mesaj kutusu yeri
6. Ana düğme `homeCreate.submit`

Ev adı klavyesi: sözcük başları büyük, "bitti" (klavyeyi kapatır; sıradaki alan metin değildir). Otomatik doldurma kapalı.

## Durumlar
- **Boş:** Ad boş, tip seçili değil.
- **Alan hatası:** `field.homeName.required`, `field.homeName.tooLong`; `field.homeType.required` listenin altında görünür, seçim yapılınca kalkar.
- **Yükleniyor:** Ana düğme, etiketi `homeCreate.submitting`. Liste de kapanır.
- **Hata:** E6 mesaj kutusunda, düğmesi `common.goHome`. E8, E9 mesaj kutusunda.
- **Yinelenen istek:** İlk istek sunucuda tamamlandıysa hata gösterilmez, kurulum bir kez açılır (E.4, H36.8).
- **Başarılı:** Kurulumun 1. adımı açılır (`kurulum.md`, H36.1; #149, öncesinde "Bugün"). Kişinin öbür telefonunda "Bugün" açılır. Geri hareketi bu forma dönmez.

## Klavye açıkken
Ortak kurallar geçerli. Kaydırınca klavye kapanır, böylece liste ve düğme görünür.

## Ekran okuyucu
Liste `radiogroup` olarak okunur. Tip hatasında odak listenin ilk satırına gider ve hata okunur.
