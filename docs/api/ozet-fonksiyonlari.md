# Ayın özeti ve oyunlaştırma fonksiyonları

Kaynak: #98, `supabase/migrations/20270101120000_oyunlastirma_ve_is_sayilari.sql`. Kriterler: `docs/specs/katki-ve-butce.md` (H21-H25); puan #111, `20270101130000_puan_ve_tesekkur.sql`, `docs/specs/puanli-oyun.md` (H27). Ekranlar: `docs/design/ayin-ozeti.md`, `docs/design/ayarlar.md`.

Hepsi `supabase.rpc()` ile ve oturum açıkken çağrılır. Beklenen hatalar da HTTP 200 ile gelir: önce `error` nesnesine, sonra `data.ok` değerine bakılır (`callFunction`).

| Fonksiyon | Girdi | Başarı | Olası `error` |
| --- | --- | --- | --- |
| `get_month_chores` | isteğe bağlı `p_month` | aşağıdaki `GetMonthChoresResult` | `no_household` |
| `get_game_setting` | yok | `household_id`, `game_enabled` | `no_household` |
| `set_game_enabled` | `p_household_id`, `p_enabled`, `p_request_id` | `game_enabled` | `not_member`, `invalid_input` |

Kategori toplamları için ayrı fonksiyon yoktur: `get_expenses` yanıtındaki `expenses` uygulamada toplanır (`gider-fonksiyonlari.md`).

## Tipler
```ts
type LocalDate = string; // 'YYYY-MM-DD', evin gününe göre; saat dilimi çevrilmez

type MonthChores = {
  ok: true;
  household_id: string;
  today: LocalDate;
  day_ends_at: string; // ISO 8601, UTC
  current_month: LocalDate; // içinde bulunulan ay, ayın ilk günü
  month: LocalDate; // yanıttaki ay, ayın ilk günü
  total: number; // evin toplamı
};

type RaceMember = {
  member_id: string;
  display_name: string;
  is_me: boolean;
  count: number; // iş sayısı
  points: number; // işler ve alınan teşekkürler
  place: 1 | 2; // puana göre ekrandaki sıra
};

type GetMonthChoresResult =
  | (MonthChores & { view: 'shared' }) // ortak: başka alan yoktur
  | (MonthChores & {
      view: 'race';
      members: [RaceMember, RaceMember]; // iş sayısına göre; ekranda place ile sıralanır
      includes_thanks: boolean; // summary.race.thanks
      done_together: boolean; // summary.race.together (H23.5)
      includes_former: boolean; // summary.race.former (H23.6)
    })
  | { ok: false; error: 'no_household' };

type GetGameSettingResult =
  | { ok: true; household_id: string; game_enabled: boolean }
  | { ok: false; error: 'no_household' };

type SetGameEnabledResult =
  | { ok: true; game_enabled: boolean }
  | { ok: false; error: 'not_member' | 'invalid_input' };
```

## Ayın biten işleri
```ts
await supabase.rpc('get_month_chores'); // içinde bulunulan ay
await supabase.rpc('get_month_chores', { p_month: '2026-12-01' }); // aydaki herhangi bir gün olur
```
```json
{
  "ok": true,
  "household_id": "72cc8346-fb7e-45cf-be3a-bc667f1eb6af",
  "today": "2026-12-26",
  "day_ends_at": "2026-12-26T21:00:00+00:00",
  "current_month": "2026-12-01",
  "month": "2026-12-01",
  "view": "race",
  "total": 22,
  "done_together": true,
  "includes_former": false,
  "includes_thanks": true,
  "members": [
    { "member_id": "e4dbd166-21a6-4dfa-96d8-ca70da68cb0d", "display_name": "Ayşe", "is_me": true, "count": 15, "points": 94, "place": 2 },
    { "member_id": "0b0c6c0e-5f0e-4a39-9c39-0d6f1f0b7a11", "display_name": "Barış", "is_me": false, "count": 12, "points": 110, "place": 1 }
  ]
}
```
- **Görünümü sunucu seçer** (H23.1). `race` yalnızca ayar açıkken, evde iki üye varken ve ikisi de en geç o ay katılmışken döner; dönen kişide son katılma geçerlidir. Uygulama ayara bakıp kendisi karar vermez.
- **Ortak görünümde** `members`, `done_together`, `includes_former` ve `includes_thanks` yanıtta hiç yoktur; puan da yoktur (H23.2, H27.4).
- **Sıra (H27.1):** `place` 1 üsttedir: büyük puan, eşitlikte eve önce katılan. "Önde" ve "berabere" `points` ile belirlenir. Dizinin kendisi iş sayısına göre gelir; puanı bilmeyen eski uygulama ilk kişiye "önde" yazdığı için bu sıra değişmez.
- Renk sıradan değil `member_id` ile bulunur: `get_my_household` içindeki ilk üye mercan, ikincisi mavidir ("Ev" ekranıyla aynı).
- **Birlikte yapılan iş** toplamda 1, iki üyede de 1'dir; kişi sayılarının toplamı `total` değerini tutmayabilir.
- `points`: kişinin o ay yaptığı işlerin puanı ve o işlere aldığı teşekkürler. Teşekkür, edildiği değil işin yapıldığı ayda sayılır (H27.3). Oyun kapalıyken yapılan işler de puanlıdır (H32.2).
- `includes_thanks`: o ay şu anki üyelerden birinin puanında teşekkür vardır. Kimin olduğu dönmez.
- `done_together`: o ay şu anki iki üyenin birlikte yaptığı iş vardır. Ayrılan kişiyle birlikte yapılan iş bunu doğru yapmaz.
- `includes_former`: toplamda, şu anki üyelerden hiçbirinin yapmadığı iş vardır. Ayrılanın adı ya da sayısı dönmez.
- İki üyenin sayısı da 0 iken `view` yine `race` olabilir. `total` 0 ise `summary.noChores`, değilse yalnızca toplam ve `summary.race.former` görünür (H23.7).
- **İçinde bulunulan aya bakan ekran** `p_month` göndermez ve `day_ends_at` anında yeniden çağırır (H21.4). Ayın bitip bitmediği `month < current_month` ile bulunur.
- Gidilebilen en eski ay burada dönmez; sınır `get_expenses` içindeki `first_month` değeridir. Sınır dışındaki ay hata vermez.

## Oyunlaştırma ayarı
```ts
await supabase.rpc('get_game_setting');
await supabase.rpc('set_game_enabled', {
  p_household_id: household.id, // ekrandaki ev
  p_enabled: true,
  p_request_id: requestId, // her dokunuşta bir kez üretilir
});
```
```json
{ "ok": true, "game_enabled": true }
```
- Ayar evindir; yeni evde ve güncellemeden önce kurulmuş evde `false` başlar. İki üye de değiştirir, kimin değiştirdiği tutulmaz.
- **Yineleme:** `common.retry` aynı `p_request_id` ile gönderir. Kaydedilmiş kimlik yeniden gelirse hiçbir şey yazılmaz. Yeni bir seçim yeni kimlik ister.
- Dönen `game_enabled` güncel değerdir; yinelemede eşin arada seçtiği olabilir. Ekrana istenen değil bu değer yazılır.
- `p_household_id` ekrandaki evdir; geç gelen istek kişinin sonraki evini etkilemez (`not_member`).
- İstek başarısızsa seçim sunucudaki değere döner. İstek sunucuda tamamlanmış olabilir; değer `get_game_setting` ile yeniden okunur.

## Hata → metin
| `error` | No | Sonra |
| --- | --- | --- |
| `invalid_input` | E9 | Uygulamadan beklenmez |
| `not_member`, `no_household` | E9 | `get_my_household`: kişi artık o evde olmayabilir |
| istek sunucuya ulaşmadı | E8 | Aynı istek kimliğiyle yeniden denenir |
| diğer HTTP hataları | E9 | HTTP 403 (`42501`): hesap silinmiş, oturum kapatılır |

## Canlı haber
Yeni haber adı yoktur; hiçbiri veri taşımaz. Kanal `gorev-fonksiyonlari.md` dosyasındakiyle aynıdır.

| Haber | Ne zaman | Yeniden okunan |
| --- | --- | --- |
| `tasks_changed` | Tamamlama, geri alma, teşekkür, görev değişikliği | `get_month_chores` |
| `household_changed` | Ayar değişikliği, katılma, ayrılma, ad değişikliği | `get_game_setting` ve `get_month_chores` |

- Değer değişmediyse (aynı seçim, yineleme) haber gitmez.
- Ayar kapatıldığında kişi sayıları ve puanlar eldeki eski yanıttan da gösterilmez (H25.5): saklanan bütün ayların yarış bilgisi bırakılır.

## Ayrılma, katılma, silme
- Ayrılma: ayar ve toplamlar evde kalır, ev tek üyeli olduğu için `shared` döner. Ayrılan kişi `no_household` ya da yalnızca yeni evinin bilgisini alır.
- Sonradan katılan geçmiş ayların toplamını görür (H24.7); katıldığı aydan önceki aylarda `shared` döner. Aynı kişi dönerse eski kayıtları yeniden onundur.
- Hesap silinince kayıtlar toplamda kalır. Ev silinince kayıtlar, ayar ve istek kimlikleri silinir.

## Gizlilik
Sayılar, puanlar, teşekkürler ve toplamlar hata takibine, analitiğe ya da günlüğe yazılmaz (G.12, G.13).
