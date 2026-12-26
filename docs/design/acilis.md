# Açılış

Uygulama açılırken oturum ve ev bilgisi alınana kadar görünür. Sonuç gelince giriş, ev seçimi ya da "Bugün" ekranına geçilir; bu ekrana geri dönülmez.

## Yerleşim
Ortada 72px logo, altında `start.title` (`title`), onun altında durum alanı.

## Durumlar
- **Yükleniyor:** Dönen gösterge, etiketi `common.loading`. Yanlış ekran bir an bile görünmez.
- **Bağlantı yok (E8) ya da beklenmeyen hata (E9):** Göstergenin yerinde hata kutusu, altında ana düğme `common.retry`, onun altında metin düğmesi `common.signOut`. Oturum kapanmaz (E.3). Yeniden denerken düğme yükleniyor hâline geçer.
- **Çıkış:** Bağlantı olmasa da çalışır (H3.5).
- Boş durumu yoktur.

## Ekran okuyucu
Sıra: ad, hata metni, yeniden dene, çıkış. Hata görününce okunur.
