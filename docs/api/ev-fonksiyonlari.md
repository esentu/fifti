# Ev fonksiyonları

Kaynak: #6, #29, #30 ve #50, `supabase/migrations/`. Görevler ve canlı bağlantı: `docs/api/gorev-fonksiyonlari.md`. Kriterler: `docs/specs/hesap-ve-ev.md`. Metin anahtarları: `docs/design/metinler.md`.

Hepsi `supabase.rpc()` ile ve oturum açıkken çağrılır.

| Fonksiyon | Girdi | Başarı | Olası `error` |
| --- | --- | --- | --- |
| `get_my_household` | yok | `household` (evi yoksa `null`) | yok |
| `create_household` | `p_name`, `p_type`, `p_request_id`, `p_timezone` (isteğe bağlı) | `household` | `already_in_household`, `invalid_input` |
| `renew_invite_code` | `p_current_code` | `invite` | `household_full`, `no_household` |
| `join_household` | `p_code` | `household` | `already_in_household`, `too_many_attempts`, `invalid_code`, `household_full`, `code_expired` |
| `delete_household` | `p_household_id` | yalnızca `ok` | `household_not_empty`, `not_member` |
| `leave_household` | `p_member_id` | yalnızca `ok` | `last_member`, `not_member` |
| `update_display_name` | `p_display_name` | `display_name` | `invalid_input` |

## Yanıt
Beklenen hatalar da HTTP 200 ile gelir: önce `error` nesnesine, sonra `data.ok` değerine bakılır.

```ts
type HouseholdType = 'couple' | 'family' | 'roommates';

type Invite = {
  code: string;
  expires_at: string; // ISO 8601, UTC
  status: 'active' | 'expired' | 'used';
};

type Household = {
  id: string;
  name: string;
  type: HouseholdType;
  members: { member_id: string; display_name: string; is_me: boolean }[]; // 1 ya da 2
  invite: Invite | null; // evde iki kişi varsa null
};

type Failure<E extends string> = { ok: false; error: E };

type GetMyHouseholdResult = { ok: true; household: Household | null };
type CreateHouseholdResult =
  | { ok: true; household: Household }
  | Failure<'already_in_household' | 'invalid_input'>;
type RenewInviteCodeResult =
  | { ok: true; invite: Invite }
  | Failure<'household_full' | 'no_household'>;
type JoinHouseholdResult =
  | { ok: true; household: Household }
  | Failure<
      | 'already_in_household'
      | 'too_many_attempts'
      | 'invalid_code'
      | 'household_full'
      | 'code_expired'
    >;
type DeleteHouseholdResult = { ok: true } | Failure<'household_not_empty' | 'not_member'>;
type LeaveHouseholdResult = { ok: true } | Failure<'last_member' | 'not_member'>;
type UpdateDisplayNameResult = { ok: true; display_name: string } | Failure<'invalid_input'>;
```

```ts
const { data, error } = await supabase.rpc('join_household', { p_code: code });
if (error) {
  // Yanıt gelmediyse E8, sunucu hata döndürdüyse E9
} else {
  const result = data as JoinHouseholdResult;
  if (result.ok) showHome(result.household);
  else showError(joinErrors[result.error]);
}
```

`join_household` çağrısına `.select('sütun')`, `.eq()`, `.order()` gibi ekler konmaz; sunucu 400 verir. Nedeni aşağıda.

## Hata → metin
`household_full` iki fonksiyonda farklı anlama gelir, bu yüzden eşleme fonksiyon başına yapılır.

| Fonksiyon | `error` | No | Metin anahtarı |
| --- | --- | --- | --- |
| `join_household` | `invalid_code` | E3 | `error.codeInvalid` |
| `join_household` | `code_expired` | E4 | `error.codeExpired` |
| `join_household` | `household_full` | E5 | `error.homeFull` |
| `join_household`, `create_household` | `already_in_household` | E6 | `error.alreadyInHome` |
| `join_household` | `too_many_attempts` | E7 | `error.tooManyAttempts` |
| `delete_household` | `household_not_empty` | E10 | `error.deleteHomeFull` |
| `renew_invite_code` | `household_full` | E11 | `error.renewHomeFull` |
| `leave_household` | `last_member` | E15 | `error.lastMember` |
| hepsi | `invalid_input`, `no_household`, `not_member` | E9 | `error.unexpected` |
| hepsi | istek sunucuya ulaşmadı | E8 | `error.offline` |
| hepsi | diğer HTTP hataları | E9 | `error.unexpected` |

HTTP 401: oturum yok ya da süresi dolmuş. HTTP 403 (`42501`): hesap silinmiş, oturum kapatılmalı.

## Bilinmesi gerekenler
- **Kurma:** `p_request_id` form açılınca bir kez üretilen UUID'dir ve yeniden denemede aynı kalır. Her denemede yeni UUID üretilirse yanıtı kaybolan istek E6 olarak döner.
- **Saat dilimi:** `p_timezone` telefonun IANA adıdır (ör. `Europe/Istanbul`): `getCalendars()[0].timeZone` (`expo-localization`). Gönderilmezse, `null` ya da tanınmayan bir adsa `Europe/Istanbul` kullanılır; hata dönmez.
- **Ev adı:** Sunucu kenar boşluklarını atar, 1-30 karakter kabul eder. Uygulama önce `normalize('NFC')` uygular ve uzunluğu `[...name].length` ile sayar.
- **Kod:** Kenar boşluğu ve küçük harf sunucuda düzeltilir. Uygulama 6 karakter olmayan kodu göndermez (H6.3); gönderilirse E3 olur ve deneme sayılır.
- **Yenileme:** Ekrandaki kod gönderilir. Kod bu arada yenilenmişse yenisi üretilmez, güncel kod döner.
- **`used` durumu:** İkinci üye ayrılıp ya da hesabını silip evde tek kişi kalınca görülür. `expired` gibi gösterilir: paylaşılamaz, yenilenebilir.
- **Silme:** `p_household_id` ekrandaki evin `id` değeridir. Başarıdan sonra `get_my_household` çağrılır; geç gelen bir yinelemede kişinin yeni evi olabilir (H7.7). `not_member` yalnızca kimlik boşsa döner. Kişi o evin üyesi değilse, ev dursa da silinmiş olsa da `ok` döner ve hiçbir şey silinmez.
- **E6, E10, E11 ve E15'ten sonra** `get_my_household` ile ekran yenilenir.
- **Deneme sınırı:** 15 dakikada 5; hesap ve IP başına. E3, E4 ve E5 sayılır.

## Ayrılma
```ts
const me = household.members.find((member) => member.is_me)!;
const { data, error } = await supabase.rpc('leave_household', { p_member_id: me.member_id });
```
```json
{ "ok": true }
{ "ok": false, "error": "last_member" }
```
- `p_member_id`, onay penceresi açılırken ekranda olan kendi `member_id` değeridir ve yeniden denemede aynı kalır. Her katılmada yenisi verilir; bu yüzden geç gelen bir yineleme kişinin yeni evini, eski eve dönmüşse oradaki yeni üyeliğini de etkilemez (H14.8).
- Zaten ayrılmış kişinin yinelemesi `ok` döner. Başarıdan sonra `get_my_household` çağrılır: `household` `null` ise "Ev kur / Kodla katıl" açılır, değilse kişinin yeni evi.
- `not_member`: kimlik boştur ya da kişinin şu anki evindeki diğer üyenindir; uygulamadan beklenmez. Başka her kimlikte `ok` döner ve hiçbir şey değişmez; ayrılan kişi eski eşinin hâlâ evde olup olmadığını böylece öğrenemez.
- **Kalan kişi** `household_changed` ve ayrılana verilmiş görev varsa `tasks_changed` haberi alır. Kodu `used` görünür, yenileyebilir.
- **Ayrılan kişi** de `household_changed` alır; açık olan başka telefonu da evden çıkar. Sonra o evden haber gelmez.
- **Ödüller** ayrılınca silinir. Onay penceresi bunu `get_home_week` yanıtındaki `has_reward` ile söyler, oyun kapalıyken de (`hafta-fonksiyonlari.md`).
- Ayrılanın görevleri "Birlikte" olur, kayıtları adsız kalır: `docs/api/gorev-fonksiyonlari.md`, `Person`.

## Görünen ad
```ts
const { data, error } = await supabase.rpc('update_display_name', { p_display_name: normalizeName(name) });
```
```json
{ "ok": true, "display_name": "Ayşe" }
{ "ok": false, "error": "invalid_input" }
```
- Kişi yalnızca kendi adını değiştirir; evi olması gerekmez.
- Kural kayıttakiyle aynıdır: kenar boşlukları atılır, 1-20 karakter, en az bir görünen karakter. Uygulama önce `validateMemberName` ile denetler ve kayıttaki alan metinlerini gösterir; `invalid_input` yine de gelirse E9 (`error.unexpected`). Reddedilen istekte eski ad kalır.
- `display_name`, sunucunun sakladığı addır; ekrana bu yazılır. Aynı adı yeniden göndermek `ok` döner, bu yüzden yeniden deneme güvenlidir. Art arda gelen farklı adlarda son kaydedilen geçerlidir.
- **Şu anki adı okuma:** evi varsa `household.members` içindeki `is_me` üyesi. Evi yoksa `supabase.from('profiles').select('display_name').eq('id', session.user.id).single()`. `session.user.user_metadata.display_name` kullanılmaz; kayıttaki ilk ad orada kalır. Satır yoksa (HTTP 406, `PGRST116`) hesap silinmiştir, oturum kapatılmalı.
- **Haber:** ad gerçekten değişince kişinin kendisine ve o anki ev arkadaşına `household_changed` gider. `tasks_changed` ayrıca gelmez: görevlerdeki adlar için `household_changed` gelince `get_tasks` de çağrılır (`gorev-fonksiyonlari.md`, "Canlı bağlantı").
- Evden ayrılmış kişinin eski ya da yeni adı eski evinde görünmez, oraya haber de gitmez.

## `join_household` neden süzgeç kabul etmiyor?
API, istemcinin yazdığı süzgeci ve sütun seçimini fonksiyonla aynı işlemde çalıştırır. Yanlış kodda bu kısmı hataya düşüren bir istek, deneme kaydını da geri aldırabilir ve sınırı boşa çıkarırdı. Fonksiyon bu yüzden sorgunun biçimini kontrol eder ve tanımadığını reddeder. Kontrol PostgREST'in ürettiği SQL'e bağlıdır: Supabase sürümü yükseltildikten sonra katılma 400 vermeye başlarsa `private.require_plain_join_request` güncellenmelidir. O gün hızlı bir düzeltme yetmezse geri dönüş yolu şudur: `join_household` sonuç vermez, uygulama sonucu ikinci bir istekle okur; bu yol sözleşmeyi değiştirir.
