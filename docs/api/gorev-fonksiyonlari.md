# Görev fonksiyonları ve canlı bağlantı

Kaynak: #29, `supabase/migrations/20261226140000_gorevler.sql` ve `20261226150000_canli_duyuru.sql`. Kriterler: `docs/specs/gorevler-ve-bugun.md`. Metin anahtarları: `docs/design/metinler.md`.

Hepsi `supabase.rpc()` ile ve oturum açıkken çağrılır. Beklenen hatalar da HTTP 200 ile gelir: önce `error` nesnesine, sonra `data.ok` değerine bakılır (`src/lib/household.ts` içindeki `call` gibi). Görev tabloları API'den okunamaz.

| Fonksiyon | Girdi | Başarı | Olası `error` |
| --- | --- | --- | --- |
| `get_tasks` | yok | `household_id`, `timezone`, `today`, `day_ends_at`, `tasks` | `no_household` |
| `create_task` | `p_household_id`, `p_title`, `p_difficulty`, `p_repeat`, `p_request_id`; isteğe bağlı `p_weekday`, `p_month_day`, `p_assignee_member_id` | `task` | `not_member`, `task_deleted`, `member_left`, `invalid_input` |
| `update_task` | `p_task_id`, `p_title`, `p_difficulty`, `p_repeat`, `p_weekday`, `p_month_day`, `p_assignee_member_id` | `task` | `not_found`, `task_deleted`, `member_left`, `invalid_input` |
| `delete_task` | `p_task_id` | yalnızca `ok` | `not_found` |
| `complete_task` | `p_task_id`, `p_due_on`, `p_together`, `p_request_id` | `task`, `already_completed` | `not_found`, `task_deleted`, `period_changed`, `member_left`, `invalid_input` |
| `undo_completion` | `p_completion_id` | `task` | `not_found`, `task_deleted`, `too_late` |

`update_task` ve `complete_task` girdilerinin hepsi gönderilir, boş olanlar `null` olarak. Eksik girdi HTTP 404 verir.

## Tipler
```ts
type LocalDate = string; // 'YYYY-MM-DD', evin gününe göre; saat dilimi çevrilmez

type Person = {
  member_id: string | null;
  display_name: string | null; // null: evden ayrılan kişi
  is_me: boolean;
};

type Completion = {
  id: string;
  completed_at: string; // ISO 8601, UTC
  completed_on: LocalDate;
  together: boolean;
  people: Person[]; // together ise 2, değilse 1
  can_undo: boolean; // 24 saat dolmadı; sunucunun saatine göre
};

type Task = {
  id: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  repeat: 'daily' | 'weekly' | 'monthly' | 'as_needed';
  weekday: number | null; // 1 pazartesi ... 7 pazar; yalnızca weekly
  month_day: number | null; // 1-31; yalnızca monthly
  assignee: Person | null; // null: "Birlikte"
  status: 'overdue' | 'due' | 'as_needed' | 'done' | 'upcoming';
  due_on: LocalDate | null; // bekleyen işin günü; yalnızca overdue ve due
  next_on: LocalDate | null; // bugünden sonraki ilk gün; as_needed'da null
  completed_today: Completion[]; // eskiden yeniye
  last_completion: Completion | null;
};

type GetTasksResult =
  | {
      ok: true;
      household_id: string;
      timezone: string; // evin saat dilimi, IANA adı
      today: LocalDate;
      day_ends_at: string; // ISO 8601, UTC
      tasks: Task[];
    }
  | { ok: false; error: 'no_household' };
```

## Listeler
Tek `get_tasks` yanıtı "Bugün" ve "Görevler" ekranlarının ikisine de yeter.

| `status` | Anlamı | "Bugün"deki yeri |
| --- | --- | --- |
| `overdue` | Dönemi sürüyor, günü geçti | Gecikenler; `due_on` düştüğü gün |
| `due` | Bugün yapılacak | Bugünün işleri |
| `as_needed` | Gerektiğinde | Gerektiğinde; bugünküler `completed_today` içinde |
| `done` | Bugün tamamlandı | Bugün tamamlananlar |
| `upcoming` | Bugün iş yok | Görünmez; yalnızca "Görevler"de |

- `tasks` bu tablodaki sırayla gelir. Aynı durumdakiler güne, sonra eklenme zamanına göre dizilir; başlığa göre sıralamayı uygulama yapar.
- **Sıradaki gün** ve eklemeden sonraki **ilk gün:** `due_on ?? next_on`.
- **Formun ön seçimi** (bugünün hafta günü ve ayın günü) `today` değerinden hesaplanır, telefonun saatinden değil.
- **Tamamlama saati** evin saat diliminde yazılır: `completed_at`, `timezone` ile biçimlenir (`Intl.DateTimeFormat`, `timeZone`). `LocalDate` değerleri çevrilmez.
- **Gün değişimi:** `day_ends_at` anında `get_tasks` yeniden çağrılır. Uygulama öne gelince de çağrılır.

## Örnek yanıtlar
`get_tasks`:
```json
{
  "ok": true,
  "household_id": "72cc8346-fb7e-45cf-be3a-bc667f1eb6af",
  "timezone": "Europe/Istanbul",
  "today": "2026-12-26",
  "day_ends_at": "2026-12-26T21:00:00+00:00",
  "tasks": [
    {
      "id": "0b7c2f6e-3f0e-4f0c-9d5e-3f1f0c6a7f11",
      "title": "Çamaşır",
      "difficulty": "medium",
      "repeat": "weekly",
      "weekday": 4,
      "month_day": null,
      "assignee": null,
      "status": "overdue",
      "due_on": "2026-12-24",
      "next_on": "2026-12-31",
      "completed_today": [],
      "last_completion": null
    },
    {
      "id": "929cafb8-397a-4823-bff9-e4b5d5070388",
      "title": "Bulaşık",
      "difficulty": "easy",
      "repeat": "daily",
      "weekday": null,
      "month_day": null,
      "assignee": { "member_id": "e4dbd166-21a6-4dfa-96d8-ca70da68cb0d", "display_name": "Barış", "is_me": false },
      "status": "done",
      "due_on": null,
      "next_on": "2026-12-27",
      "completed_today": [
        {
          "id": "a76b7c0f-afa5-4715-b35a-3f8dff693768",
          "completed_at": "2026-12-26T10:28:59.881163+00:00",
          "completed_on": "2026-12-26",
          "together": true,
          "people": [
            { "member_id": "e4dbd166-21a6-4dfa-96d8-ca70da68cb0d", "display_name": "Barış", "is_me": false },
            { "member_id": "f3b7fd26-bbc2-4cea-aa1b-e2de7d8826d0", "display_name": "Ayşe", "is_me": true }
          ],
          "can_undo": true
        }
      ],
      "last_completion": { "id": "a76b7c0f-afa5-4715-b35a-3f8dff693768", "…": "yukarıdakiyle aynı nesne" }
    }
  ]
}
```

`create_task`, `update_task` ve `undo_completion`: `{ "ok": true, "task": { … } }`; `task` yukarıdaki `Task` nesnesidir.

`complete_task`, diğer kişi önce tamamladıysa (H11.5): hata yok, geçerli kayıt döner.
```json
{ "ok": true, "already_completed": true, "task": { "status": "done", "last_completion": { "…": "tamamlayanın kaydı" }, "…": "" } }
```

Gün ya da dönem bu arada değiştiyse:
```json
{ "ok": false, "error": "period_changed" }
```

Evden ayrılan kişinin kaydında:
```json
{ "people": [{ "member_id": null, "display_name": null, "is_me": false }] }
```

## Tamamlama
```ts
const { data, error } = await supabase.rpc('complete_task', {
  p_task_id: task.id,
  p_due_on: task.due_on, // ekrandaki satırın günü; "gerektiğinde" görevde null
  p_together: together,
  p_request_id: requestId, // dokunuşta bir kez üretilir, yeniden denemede aynı kalır
});
```
- İstek yalnızca `p_due_on` gününün işini kapatır. Gece yarısını geçen istek yeni günün işini kapatmaz: `period_changed` döner, kayıt oluşmaz. Uygulama hata yazmaz, listeyi yeniler.
- Kaydedilmiş bir isteğin gece yarısından sonraki yinelemesi başarı döner.
- `already_completed: true` ise `task` güncel hâldir. İş dün kapanmışsa `task.status` yeni günün durumunu gösterir.
- Tek üyeli evde `p_together: false` gönderilir; `true` gönderilirse `member_left` döner.

## Hata → metin
| `error` | No | Metin anahtarı | Sonra |
| --- | --- | --- | --- |
| `task_deleted` | E12 | `error.taskDeleted` | `get_tasks` |
| `too_late` | E13 | `error.undoExpired` | `get_tasks` |
| `member_left` | E14 | `error.memberLeft` | `get_my_household` ve `get_tasks` |
| `period_changed` | - | metin yok | `get_tasks` |
| `not_found`, `not_member`, `no_household` | E9 | `error.unexpected` | `get_my_household`: kişi artık o evde olmayabilir |
| `invalid_input` | E9 | `error.unexpected` | Başlığı uygulama önceden denetler |
| istek sunucuya ulaşmadı | E8 | `error.offline` | Aynı istek kimliğiyle yeniden denenir |
| diğer HTTP hataları | E9 | `error.unexpected` | HTTP 403 (`42501`): hesap silinmiş, oturum kapatılır |

## Bilinmesi gerekenler
- **Ekleme:** `p_request_id` form açılınca bir kez üretilir. `p_household_id` ekrandaki evdir. `task_deleted`: istek önceden kaydedilmiş, görev sonra silinmiş.
- **Başlık:** Ev adı gibi: `normalize('NFC')`, kenar boşlukları atılır, `[...title].length` 1-50.
- **Gün alanları:** Kurala ait olmayan `p_weekday` ve `p_month_day` yok sayılır.
- **Düzenleme:** Kural (tekrar ya da gün) değişirse bugünden başlar. Bugün yapılmış iş yeniden istenmez; o tamamlama geri alınırsa istenir.
- **Silme ve geri alma** yinelenince de `ok` döner. Silinmiş görevin tamamlaması geri alınamaz (`task_deleted`).
- **Birden çok "gerektiğinde" tamamlaması:** Her biri `completed_today` içindeki kendi `id` değeriyle geri alınır.

## Canlı bağlantı
Sunucu, bir şey değişince o anki üyelerin her birine kendi kanalından haber verir. Haberde veri yoktur; uygulama listeyi yeniden okur. Değişikliği yapan telefona da gelir.

| Olay | Ne değişti | Çağrılacak |
| --- | --- | --- |
| `tasks_changed` | Görev ekleme, düzenleme, silme, tamamlama, geri alma | `get_tasks` |
| `household_changed` | Üye katıldı ya da ayrıldı, ev silindi | `get_my_household` ve `get_tasks` |

```ts
const channel = supabase
  .channel(`user:${session.user.id}`, {
    config: { private: true, broadcast: { replication_ready: true } },
  })
  .on('broadcast', { event: 'tasks_changed' }, refreshTasks)
  .on('broadcast', { event: 'household_changed' }, refreshAll)
  .on('system', {}, ({ status }) => {
    if (status === 'ok') refreshAll(); // haberler artık ulaşıyor; aradaki değişiklikler okunur
  })
  .subscribe((status) => {
    if (status === 'SUBSCRIBED') refreshAll(); // yeniden bağlanınca da çalışır
  });

// Çıkışta ya da kullanıcı değişince
supabase.removeChannel(channel);
```
- `private: true` zorunludur; açık kanala haber gelmez.
- Kanal kişiye bağlıdır: evi olmayan kişi de bağlı kalır, ev kurunca ya da katılınca yeniden bağlanmaz.
- Ayrılan kişi `household_changed` alır, sonra o evden haber almaz. Hesabı silinen kişi hiç haber almaz.
- Art arda gelen haberlerde tek yenileme yeter (ör. 200 ms beklenip birleştirilir).
- Haber garanti değildir: uygulama öne gelince, bağlantı dönünce ve aşağı çekilince de yenilenir (H12.6).

## #30 için
Ayrılma fonksiyonu `private.lock_home()` ile başlar, sonra `household_members` satırını siler. Bununla birlikte görevlerin sorumlusu kendiliğinden "Birlikte" olur, kayıtlar kalır, iki kişiye de haber gider ve kayıtlarda ad görünmez. Tamamlama kayıtlarına dokunmak gerekmez.
