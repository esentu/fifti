# Evin haftası: hedef, ödül ve ev sağlığı

Kaynak: #112, `supabase/migrations/20270101140000_hedef_odul_saglik.sql`. Kriterler: `docs/specs/puanli-oyun.md` (H29-H32). Ekran: `docs/design/evin-haftasi.md`.

Hepsi `supabase.rpc()` ile ve oturum açıkken çağrılır. Beklenen hatalar da HTTP 200 ile gelir: önce `error` nesnesine, sonra `data.ok` değerine bakılır (`callFunction`).

| Fonksiyon | Girdi | Başarı | Olası `error` |
| --- | --- | --- | --- |
| `get_home_week` | yok | `HomeWeek` | `no_household` |
| `set_reward` | `p_household_id`, `p_title`, `p_request_id` | `HomeWeek` | `not_member`, `invalid_input`, `game_disabled`, `reward_locked` |
| `remove_reward` | `p_household_id`, `p_request_id` | `HomeWeek` | `not_member`, `invalid_input`, `game_disabled`, `reward_locked` |
| `finish_reward` | `p_reward_id` | `HomeWeek` | `no_household`, `game_disabled`, `reward_not_open` |

Yazan üç fonksiyon da güncel haftanın tamamını döndürür; ayrıca okumak gerekmez.

## Tipler
```ts
type Reward = { id: string; title: string };

type HomeWeek =
  | { ok: true; household_id: string; game_enabled: false; has_reward: boolean } // başka alan yoktur
  | {
      ok: true;
      household_id: string;
      game_enabled: true;
      has_reward: boolean; // bekleyen ya da açılmış ödül var
      today: LocalDate;
      day_ends_at: string; // ISO 8601, UTC
      week_start: LocalDate; // pazartesi
      days_left: number; // bugün dahil: pazartesi 7, pazar 1
      points: number; // evin haftalık puanı
      goal: number | null; // null: bu hafta hedef yok
      reached: boolean;
      next_week_has_goal: boolean; // gelecek haftanın planı, şu anki görevlerle 0'dan büyük
      reward: Reward | null; // bekleyen ödül
      reward_locked: boolean; // bu hafta ödül yazılamaz ve değiştirilemez
      opened_rewards: Reward[]; // "Yaptık" denmemişler, eskisi önce
      health: { value: number; waiting: number } | null; // null: tekrarlı görev yok
    };
```
```json
{
  "ok": true, "household_id": "72cc8346-fb7e-45cf-be3a-bc667f1eb6af", "game_enabled": true, "has_reward": true,
  "today": "2027-01-09", "day_ends_at": "2027-01-09T21:00:00+00:00", "week_start": "2027-01-04", "days_left": 2,
  "points": 35, "goal": 52, "reached": false, "next_week_has_goal": true,
  "reward": { "id": "0b7c2f6e-3f0e-4f0c-9d5e-3f1f0c6a7f11", "title": "Film gecesi" }, "reward_locked": false, "opened_rewards": [],
  "health": { "value": 50, "waiting": 1 }
}
```

## Ekrandaki hâller
| Hâl | Yanıt |
| --- | --- |
| Hedef sürüyor | `goal` sayı, `reached: false` |
| Hedefe ulaşıldı | `reached: true` |
| Ulaşılmış hedefin planı 0'a indi | `reached: true`, `goal: null` |
| Hedef yok, `week.goal.startsMonday` | `goal: null`, `reached: false`, `next_week_has_goal: true` |
| Hedef yok, `week.goal.none` | `next_week_has_goal: false`, `health` var |
| Hedef yok, `week.goal.needsTasks` | `next_week_has_goal: false`, `health: null` |
| `reward.nextWeek` | `reward_locked: true` |

- **Hafta:** Günü ve haftayı sunucu verir. Ekran `day_ends_at` anında yeniden okur; yeni hafta böyle gelir.
- **Yeni ev ve güncelleme haftası:** Hafta ortasında kurulan evde ve bu güncellemenin geldiği haftada `goal` `null` gelir (H29.8).
- **Ayrılma onayı** `has_reward` ile `homeLeave.confirmReward` cümlesini ekler. Oyun kapalıyken de gelir, ödülün metni gelmez (H32.5).

## Ödül
```ts
await supabase.rpc('set_reward', { p_household_id: household.id, p_title: title, p_request_id: requestId });
await supabase.rpc('remove_reward', { p_household_id: household.id, p_request_id: requestId });
await supabase.rpc('finish_reward', { p_reward_id: reward.id }); // "Yaptık"
```
- **Metin:** Görev başlığı gibi: `normalize('NFC')`, kenar boşlukları atılır, 1-50 karakter. Tutar ya da bağlantı için alan yoktur.
- **Yineleme:** `p_request_id` her yeni kaydetmede bir kez üretilir, yeniden denemede aynı kalır. Yazılmış istek yeniden gelirse hiçbir şey yazılmaz, eşin arada yazdığı döner.
- `finish_reward` istek kimliği istemez. Ödül zaten kalkmışsa (eş önce bastı ya da yineleme) başarı döner.
- Ödülün `id` değeri metin değişince değişir; ekrandaki `id` gönderilir.

| `error` | Sonra |
| --- | --- |
| `reward_locked` | Form kapanır, `reward.locked` |
| `reward_not_open` | Metin yok; bir iş geri alınmış, ödül yeniden bekliyor. `get_home_week` |
| `game_disabled` | `week.gameOff` |
| `invalid_input` | E9; metni uygulama önceden denetler |
| `not_member`, `no_household` | E9, `get_my_household` |
| istek sunucuya ulaşmadı | E8, aynı istek kimliğiyle yeniden denenir |

## Canlı haber
Yeni haber adı yoktur ve haber veri taşımaz. `tasks_changed` (görev, tamamlama, geri alma, ödül yazma, kaldırma, "Yaptık") ve `household_changed` (ayar, katılma, ayrılma) gelince `get_home_week` yeniden okunur.

## Bilinmesi gerekenler
- Hedef hafta içinde yükselmez. Geri alınan iş yeniden "kalan gün" olur: görev bu arada değiştiyse o gün yeni hâliyle sayılır ve hedef inebilir.
- Oyun kapalıyken plan izlenir, ödül açılmaz. Hafta ortasında açılınca pazartesiden beri yapılanlar sayılır.
- Biri ayrılınca ya da hesabını silince bütün ödüller silinir; puan, hedef ve sağlık aynı kalır.
- Hiçbiri hata takibine, analitiğe ya da günlüğe yazılmaz (G.13).
