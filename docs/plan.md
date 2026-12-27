# Fifti ilk sürüm planı (özet)

Tam plan: "Ev görev uygulaması: ilk sürüm (MVP) planı" dokümanı (claude.ai). Tıklanabilir prototip: "Fifti prototipi".

## Kapsam (v1)
- Giriş (e-posta, Apple, Google), bir ev, davet koduyla eşi ekleme; evde en çok 2 kişi.
- Kurulum: ev tipi (çift, aile, ev arkadaşı), hazır görev ve gider paketi, ilk haftanın ödülü.
- Görevler: başlık, zorluk (kolay/orta/zor), tekrar (her gün, haftada bir, ayda bir, gerektiğinde), sorumlu (kişi ya da birlikte).
- Giderler: tutar, kategori, ödeyen, tekrarlayan giderler (kira, aidat, faturalar).
- Para modları:
  - Ortak bütçe (çift/aile varsayılanı): borç hesaplanmaz; aylık toplam, bütçe, kategoriler; ödeyen "ortak hesap" olabilir.
  - Bölüşüm (ev arkadaşı varsayılanı): eşit ya da yüzdeyle bölme; denge_i = ödediği − payı + verdiği ödeme notu − aldığı ödeme notu; "Ödendi" notu dengeyi sıfırlar.
- Ortak oyun: kolay 5, orta 10, zor 20 puan; birlikte yapılan göreve iki kişiye de tam puan; teşekkür +2 (görev başına bir); "gerektiğinde" görev günde en çok 2 kez puan; haftalık hedef = haftanın planlanan puanının %80'i; hedefe ulaşınca birlikte seçilen ödül açılır; kaçırınca ceza yok; ev sağlığı 0-100; 24 saat içinde geri alma; oyun kapatılabilir.
- Oyunlaştırma ayarı (kurucu kararı, 2026-12-27): açıkken ayın biten işleri kişi kişi, yarış gibi; kapalıyken evin ortak sayısı olarak görünür (Sprint 4). Puanlı yarış, haftalık hedef ve ödül Sprint 5'te.
- Bildirim: günün görevleri, teşekkür, hedefe yaklaşma.

## Sonraya kalanlar
3+ kişilik evler, sanal üye, fiş fotoğrafı, widget, çevrimdışı mod, web, rozetler, Premium.

## Veri modeli
User, Household (ev tipi, para modu, aylık bütçe, oyun açık mı, hafta başlangıcı, davet kodu), Member, Task, TaskCompletion (tamamlama kaydı; görevin dönemi saklanmaz, sunucuda hesaplanır), Expense (ödeyen üye ya da ortak hesap), ExpenseShare, SettlementNote, WeeklyGoal, Reward, PointEvent (puanın tek kaynağı), Thanks, Pack (uygulamayla gelen JSON).

Bugün kurulu olan tablolar: `docs/akislar.md`, "Tablolar ve ilişkileri".
