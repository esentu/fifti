# Görev takası

Kaynak: #127, `supabase/migrations/20270101150000_gorev_takasi.sql`. Kriterler: `docs/specs/gorev-takasi.md` (H33-H35). Ekran: #126, #128.

Okumak için ayrı bir fonksiyon yoktur: takaslar `get_tasks` yanıtıyla gelir, böylece karttaki görev listeden farklı görünmez. Çağırma ve hata düzeni `gorev-fonksiyonlari.md` ile aynıdır.

| Fonksiyon | Girdi | Başarı | Olası `error` |
| --- | --- | --- | --- |
| `open_swap` | `p_household_id`, `p_my_task_id`, `p_my_day`, `p_my_difficulty`, `p_their_task_id`, `p_their_day`, `p_their_difficulty`, `p_request_id` | `get_tasks` yanıtı | `swap_limit`, `swap_unavailable`, `member_left`, `not_member`, `invalid_input` |
| `accept_swap`, `reject_swap` | `p_swap_id` | `get_tasks` yanıtı | `swap_unavailable`, `not_allowed`, `no_household` |
| `withdraw_swap` | `p_swap_id` | `get_tasks` yanıtı | `swap_unavailable`, `not_allowed`, `no_household` |
| `dismiss_swap_result` | `p_swap_id` | yalnızca `ok` | yok |

İlk dördü güncel listenin tamamını döndürür; ayrıca `get_tasks` çağırmak gerekmez. Girdilerin hepsi zorunludur.

## Tipler
`get_tasks` ve tek görev dönen bütün fonksiyonlarda her `Task`:
```ts
turn: {
  day: LocalDate | null; // sıradaki sefer: due_on ?? next_on; "gerektiğinde"de null
  assignee: Person | null; // bu seferin sorumlusu; takas yoksa task.assignee ile aynı
  swapped: boolean; // bu sefer takasla değişti
  // Bu sefer neden takas edilemez (H33.2); null: edilebilir
  swap_obstacle: 'together' | 'as_needed' | 'overdue' | 'pending' | 'swapped' | null;
};
```
`get_tasks` yanıtında ayrıca:
```ts
swaps: {
  remaining: number; // çağıranın bu hafta kalan hakkı, 0-2; eşinki dönmez
  incoming: Swap[]; // çağıranın yanıtlayacağı istekler
  outgoing: Swap[]; // çağıranın yanıt bekleyen istekleri
  closed: ClosedSwap[]; // kapananlar, çağıranın açısından
};
type ClosedSwap = {
  id: string;
  // Gönderene: accepted, failed (ret ya da düşme; ayrılmaz), withdrawn.
  // Alana yalnızca kendi yanıtı: accepted, declined.
  outcome: 'accepted' | 'failed' | 'withdrawn' | 'declined';
  unseen: boolean; // yalnızca gönderende: sonucu hiçbir telefonunda görmedi
};
type Swap = {
  id: string;
  expires_on: LocalDate; // yanıt verilebilecek son gün
  expires_at: string; // ISO 8601, UTC; o günün sonu
  give: SwapTurn; // çağıranın vereceği iş
  take: SwapTurn; // karşılığında alacağı
};
type SwapTurn = { task_id: string; title: string; difficulty: Difficulty; day: LocalDate };
```
```json
{
  "remaining": 1,
  "incoming": [],
  "outgoing": [{
    "id": "5d0c2a52-7a0e-4b57-9a53-0c8a4f1f6f10", "expires_on": "2027-01-07", "expires_at": "2027-01-07T21:00:00+00:00",
    "give": { "task_id": "0b7c2f6e-3f0e-4f0c-9d5e-3f1f0c6a7f11", "title": "Süpürme", "difficulty": "medium", "day": "2027-01-07" },
    "take": { "task_id": "929cafb8-397a-4823-bff9-e4b5d5070388", "title": "Banyo", "difficulty": "hard", "day": "2027-01-08" }
  }],
  "closed": []
}
```

## Ekranda
- **Listelerde sorumlu** ve tamamlamanın hazır seçimi `turn.assignee`; **görev formunda** `assignee`. Form takaslı görevde de `assignee.member_id` gönderir: aynı kalıcı sorumlu gönderildikçe takas sürer. `turn.assignee` gönderilirse takas kalıcı değişikliğe döner.
- **Takas işareti:** `turn.swapped`. **Bekleyen takasta:** `swap_obstacle === 'pending'`. Takaslı sefer gecikince `swapped: true`, `swap_obstacle: 'overdue'` gelir.
- **Kendi görevleri:** `assignee.is_me`; `swap_obstacle` doluysa kapalıdır ve nedeni yazar. **Karşı liste:** sorumlusu öbür üye olan ve `swap_obstacle: null` görevler.
- `as_needed` ile `together` birlikteyse `together` gelir. Tek üyeli ev engel olarak dönmez; uygulama üye sayısına bakar (H33.7).
- Aynı anda birden çok gelen ve giden istek olabilir; ikisi de düşmesi en yakın olandan başlar.
- Oyunlaştırma kapalıyken de aynıdır. `difficulty` puan değildir.

## Açma
```ts
await supabase.rpc('open_swap', {
  p_household_id: household.id,
  p_my_task_id: mine.id, p_my_day: mine.turn.day, p_my_difficulty: mine.difficulty,
  p_their_task_id: theirs.id, p_their_day: theirs.turn.day, p_their_difficulty: theirs.difficulty,
  p_request_id: requestId, // özet açılınca bir kez üretilir, yeniden denemede aynı kalır
});
```
- Günler ve zorluklar özette görünenlerdir. Biri bu arada değiştiyse `swap_unavailable` döner; istek oluşmaz, hak gitmez.
- Hak, açılan her istekte azalır ve evin pazartesisinde yenilenir. Oluşmayan ve yinelenen istek sayılmaz.

## Yanıt ve sonuç
- `p_swap_id`, `Swap.id` değeridir ve yineleme kimliği olarak yeter: aynı yanıt yinelenince hiçbir şey yazılmaz, başarı döner. Başka biçimde kapanmış istekte `swap_unavailable`.
- **Kapanan kart:** `incoming` ya da `outgoing` içinden çıkan isteğin `id` değeri `closed` içinde aranır. Yanıtı kaybolan ya da öbür telefondan verilen yanıtta da sonuç oradadır. Alanda bulunmuyorsa istek onun yanıtıyla kapanmamıştır (geri çekildi ya da düştü).
- **Sonuç, bir kez:** `unseen: true` olan gösterilir ve `dismiss_swap_result` çağrılır. Görüldüğü sunucuda durur, kişinin bütün telefonları için geçerlidir; öbür telefonuna `tasks_changed` gider, eşine gitmez. Çağrı yinelenebilir. Başarısızsa sonuç sonraki okumada yeniden `unseen` gelir, bu yüzden uygulama gösterdiği `id` değerlerini açık kaldığı sürece hatırlar.
- `closed` bir geçmiş değildir, listelenmez (H35.8): açıldığı haftadan sonraki haftanın sonuna, görülmediyse görülene kadar durur.
- Biri ayrılınca evde kalanın istekleri `closed` içinde `failed` ve `unseen: false` döner: açık kart kapanır, çubuk ya da mesaj kutusu çıkmaz.

## Hata → metin
| `error` | No | Sonra |
| --- | --- | --- |
| `swap_limit` | E17 | `get_tasks` |
| `swap_unavailable` | E18 | `get_tasks`. Görev silinmiş, değişmiş, yapılmış ya da istek kapanmış; neden ayrılmaz |
| `member_left` | E14 | `get_my_household` ve `get_tasks` |
| `not_member`, `no_household` | E9 | `get_my_household` |
| `not_allowed`, `invalid_input` | E9 | Düğme görünmediği için beklenmez |
| istek sunucuya ulaşmadı | E8 | Aynı istek yeniden denenir; çevrimdışı yanıt saklanmaz |

## Canlı haber
Yeni haber adı yoktur. Açma, kabul, ret ve geri çekme `tasks_changed` gönderir; görev değişince düşen istek de görevin kendi haberiyle gelir, ayrılma `household_changed` ile. Günü bitince düşen istek için haber gitmez: uygulama `day_ends_at` anında zaten yeniden okur.

## Bilinmesi gerekenler
- Seferin takası, iş yapılana ya da görevin yeni dönemi gelene kadar sürer; geri alınan işte yeniden görünür.
- Başlık dışındaki her değişiklik bekleyen isteği düşürür. Kabul edilmiş takasta silme, sorumlu, tekrar ve gün değişikliği yalnızca o görevin seferini bitirir.
- Eski uygulama yeni alanları görmez; takaslı seferde de kalıcı sorumluyu gösterir, işi yine tamamlar.
- Hiçbiri hata takibine, analitiğe ya da günlüğe yazılmaz (G.14).
