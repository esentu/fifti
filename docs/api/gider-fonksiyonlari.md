# Gider ve bütçe fonksiyonları

Kaynak: #66, `supabase/migrations/20261226180000_giderler.sql`. Kriterler: `docs/specs/giderler.md`.

Hepsi `supabase.rpc()` ile ve oturum açıkken çağrılır. Beklenen hatalar da HTTP 200 ile gelir: önce `error` nesnesine, sonra `data.ok` değerine bakılır (`callFunction`). Tablolar API'den okunamaz. Bütün tutarlar kuruştur, tam sayıdır; ondalıklı tutar `create_expense` ve `set_budget`'ta HTTP 400, `update_expense`'te `invalid_input` verir.

| Fonksiyon | Girdi | Başarı | Olası `error` |
| --- | --- | --- | --- |
| `get_expenses` | isteğe bağlı `p_month` | aşağıdaki `GetExpensesResult` | `no_household` |
| `create_expense` | `p_household_id`, `p_amount`, `p_category`, `p_spent_on`, `p_payer`, `p_request_id`; isteğe bağlı `p_note` | `expense`, `repeated` | `not_member`, `expense_deleted`, `member_left`, `date_out_of_range`, `invalid_input` |
| `update_expense` | `p_expense_id`, `p_changes`, `p_request_id` | `expense` | `not_found`, `expense_deleted`, `member_left`, `date_out_of_range`, `invalid_input` |
| `delete_expense` | `p_expense_id` | yalnızca `ok` | `not_found` |
| `set_budget` | `p_household_id`, `p_amount`, `p_request_id` | `budget` | `not_member`, `invalid_input` |
| `remove_budget` | `p_household_id`, `p_request_id` | `budget` | `not_member`, `invalid_input` |

İsteğe bağlı olmayan bir girdi hiç gönderilmezse HTTP 404 döner.

## Tipler
```ts
type LocalDate = string; // 'YYYY-MM-DD', evin gününe göre; saat dilimi çevrilmez

type Category =
  | 'groceries' // Market
  | 'housing' // Kira ve aidat
  | 'bills' // Faturalar
  | 'dining' // Yeme içme
  | 'home_supplies' // Ev ihtiyaçları
  | 'transport' // Ulaşım
  | 'children' // Çocuk
  | 'entertainment' // Eğlence
  | 'other'; // Diğer

type Payer =
  | { kind: 'member'; member_id: string; display_name: string; is_me: boolean }
  | { kind: 'shared'; member_id: null; display_name: null; is_me: false } // Ortak hesap
  | { kind: 'left'; member_id: null; display_name: null; is_me: false }; // Evden ayrılan kişi

type Expense = {
  id: string;
  amount: number; // 1 - 100_000_000
  category: Category;
  spent_on: LocalDate;
  note: string | null;
  payer: Payer;
};

type GetExpensesResult =
  | {
      ok: true;
      household_id: string;
      timezone: string;
      today: LocalDate;
      day_ends_at: string; // ISO 8601, UTC
      earliest_date: LocalDate; // seçilebilen en eski tarih; en geç tarih today
      first_month: LocalDate; // gidilebilen en eski ay, ayın ilk günü
      current_month: LocalDate; // içinde bulunulan ay, ayın ilk günü; ileri sınır
      month: LocalDate; // yanıttaki ay, ayın ilk günü
      has_expenses: boolean; // evde herhangi bir ayda gider var
      total: number;
      budget: number | null; // yalnızca month === current_month iken dolu olabilir
      remaining: number | null; // budget - total; aşılınca eksi
      expenses: Expense[]; // yeniden eskiye, aynı günde son eklenen üstte
    }
  | { ok: false; error: 'no_household' };
```

## Ayın giderleri
```ts
await supabase.rpc('get_expenses'); // içinde bulunulan ay
await supabase.rpc('get_expenses', { p_month: '2026-11-01' }); // aydaki herhangi bir gün olur
```
```json
{
  "ok": true,
  "household_id": "72cc8346-fb7e-45cf-be3a-bc667f1eb6af",
  "timezone": "Europe/Istanbul",
  "today": "2026-12-26",
  "day_ends_at": "2026-12-26T21:00:00+00:00",
  "earliest_date": "2025-12-01",
  "first_month": "2025-12-01",
  "current_month": "2026-12-01",
  "month": "2026-12-01",
  "has_expenses": true,
  "total": 12550,
  "budget": 1000000,
  "remaining": 987450,
  "expenses": [
    {
      "id": "21400d70-4821-44ec-b608-2d42bd6e1902",
      "amount": 12550,
      "category": "groceries",
      "spent_on": "2026-12-26",
      "note": "Pazar",
      "payer": { "kind": "member", "member_id": "e4dbd166-21a6-4dfa-96d8-ca70da68cb0d", "display_name": "Barış", "is_me": false }
    }
  ]
}
```
- **İçinde bulunulan aya bakan ekran** `p_month` göndermez; ay değişince yanıt kendiliğinden yeni ayı verir (H16.8). Geçmiş aya bakan ekran ayını gönderir.
- `day_ends_at` anında yeniden çağrılır.
- **Boş durumlar (H16.7):** `has_expenses` false ise hiç gider yok; true ve `expenses` boşsa yalnızca o ay boş.
- **Bütçe seçeneği** yalnızca `month === current_month` iken gösterilir. Geçmiş ayda `budget` hep `null` gelir; bu "bütçe yok" demek değildir.
- `first_month` ile `current_month` dışındaki ay istenirse hata yok, boş liste döner (ör. bakılan eski ayın tek gideri silindi).

## Ekleme
```ts
await supabase.rpc('create_expense', {
  p_household_id: household.id, // ekrandaki ev
  p_amount: 12550,
  p_category: 'groceries',
  p_spent_on: '2026-12-26',
  p_payer: member.member_id, // ya da 'shared'
  p_note: note, // boşsa null
  p_request_id: requestId, // form açılınca bir kez üretilir
});
```
- `p_payer` açıkça yazılır: üyelik kimliği ya da `'shared'`. `null` "Ortak hesap" sayılmaz, `invalid_input` döner.
- Sunucu notun kenar boşluklarını atar; görünen karakteri olmayan notu `null` yapar. Uygulama önce `normalize('NFC')` uygular, uzunluğu `[...note].length` ile sayar.

## Düzenleme
```ts
await supabase.rpc('update_expense', {
  p_expense_id: expense.id,
  p_changes: { amount: 15000, note: null }, // yalnızca dokunulan alanlar
  p_request_id: requestId,
});
```
`p_changes` içindeki adlar: `amount`, `category`, `spent_on`, `payer`, `note`.

| Nesnede | Anlamı |
| --- | --- |
| Alan yok | Dokunulmadı: yazılmaz, denetlenmez, eşin yazdığı kalır (H17.3) |
| `note: null` | Not boşaltıldı |
| `payer: 'shared'` | Ödeyen "Ortak hesap" oldu |
| Öbür alanlarda `null`, tanınmayan alan adı, tam sayı olmayan tutar | `invalid_input` |

- Bir alan reddedilirse hiçbiri yazılmaz.
- `payer` için dokunma, `kind` ve `member_id` birlikte karşılaştırılarak bulunur. `kind: 'left'` gönderilemez; dokunulmadığı için gerek de yoktur.
- Hiçbir alana dokunulmadıysa istek göndermek gerekmez; `{}` gönderilirse kayıt değişmez.

## Yineleme
Sunucu her istekte şu sırayla bakar: üyelik ve hedef ev, istek kimliği, sonra tarih, ödeyen ve öbür alanlar. Kaydedilmiş istek kimliği yeniden gelirse **hiçbir şey yazılmaz**, içerik farklı olsa bile; güncel hâl döner. Reddedilen isteğin kimliği kaydedilmez, aynı kimlikle yeniden gönderilebilir.

| Durum | Uygulama ne yapar |
| --- | --- |
| Yanıt gelmedi, içerik aynı | Aynı istek kimliğiyle yeniden gönderir |
| Ekleme: yanıt gelmedi, form değişti | Yine **aynı** kimlikle ekler. Yanıt `repeated: true` ise yanıtı kaybolan denemelerin herhangi birinde gönderilenden farklı alanları `update_expense` ile, yeni kimlikle yazar; `false` ise yeni içerik zaten kaydedilmiştir |
| Düzenleme: yanıt gelmedi, form değişti | **Yeni** kimlik üretir. İlk istekte gönderilen alanlar da dokunulmuş sayılır ve son değerleriyle gönderilir; yoksa eski değerine döndürülen alan ilk istekteki hâliyle kalırdı |
| Bütçe: yanıt gelmedi, tutar değişti | **Yeni** kimlik üretir |

- Ekleme yeni kimlikle yinelenirse ikinci gider oluşur.
- Silmenin istek kimliği yoktur; silinmiş gideri silmek `ok` döner.
- Silinmiş giderin eklemesi ya da düzenlemesi yinelenirse `expense_deleted` döner, gider yeniden oluşmaz.
- Evden ayrılan kişi eski isteğini yinelerse `not_member` ya da `not_found` alır, gideri okuyamaz.

## Bütçe
```ts
await supabase.rpc('set_budget', { p_household_id: household.id, p_amount: 1000000, p_request_id: requestId });
await supabase.rpc('remove_budget', { p_household_id: household.id, p_request_id: requestId });
```
```json
{ "ok": true, "budget": 1000000 }
{ "ok": true, "budget": null }
```
- `p_amount` 1 ile 1.000.000.000 kuruş arasındadır. 0 ya da `null` bütçeyi kaldırmaz, `invalid_input` döner.
- `budget` güncel değerdir; yinelenen istekte eşin yazdığı olabilir. Kalan için `get_expenses` çağrılır.

## Hata → metin
| `error` | No | Sonra |
| --- | --- | --- |
| `expense_deleted` | E16 | `get_expenses` |
| `member_left` | E14 | `get_my_household`; ödeyen yeniden seçilir, öbür alanlar kalır |
| `date_out_of_range` | Tarih alanının altında (H15.7) | `get_expenses` ile yeni `today` ve `earliest_date` |
| `invalid_input` | E9 | Sınırları uygulama önceden denetler |
| `not_found`, `not_member`, `no_household` | E9 | `get_my_household`: kişi artık o evde olmayabilir |
| istek sunucuya ulaşmadı | E8 | Aynı istek kimliğiyle yeniden denenir |
| diğer HTTP hataları | E9 | HTTP 403 (`42501`): hesap silinmiş, oturum kapatılır |

## Canlı haber
Gider ya da bütçe değişince o anki üyelerin kanalına `expenses_changed` gider; veri taşımaz. Kanal `docs/api/gorev-fonksiyonlari.md` dosyasındakiyle aynıdır, `.on('broadcast', { event: 'expenses_changed' }, …)` eklenir ve `get_expenses` çağrılır.
- `household_changed` gelince de `get_expenses` çağrılır: ayrılma, dönüş ve ad değişikliği ödeyen adlarını etkiler, ayrıca `expenses_changed` gelmez.
- Değer değişmediyse (aynı tutarı yeniden kaydetmek, yineleme) haber gitmez.

## Ayrılma, katılma, silme
- Ayrılma: giderler ve bütçe evde kalır; ayrılanın ödedikleri `kind: 'left'` olur. Aynı kişi dönerse adı yeniden gelir.
- Hesap silinince gider kalır, `kind: 'left'` olur; `shared` olmaz.
- Sonradan katılan bütün geçmişi görür (H19.8).
- Ev silinince giderler, bütçe ve saklanan istek kimlikleri de silinir.
