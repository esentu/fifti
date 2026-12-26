import type { TranslationKey } from '@/i18n';

const MEMBER_NAME_MAX = 20;
const PASSWORD_MIN = 8;

// Sunucudaki profiles kısıtlarıyla aynı kurallar (supabase/migrations, "Ad kuralları").
// Sunucu geçersiz adı ayırt edilemeyen genel bir hatayla reddettiği için burada da denetlenir.
const EDGE_SPACE = /^[\s\u0085\u200b\u2060]+|[\s\u0085\u200b\u2060]+$/g;
const INVISIBLE =
  /[\s\u0000-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\u{e0000}-\u{e0fff}]/gu;

/** Sunucuya gönderilecek ad: tek biçimde (NFC) ve kenar boşlukları atılmış. */
export function normalizeName(name: string): string {
  return name.normalize('NFC').replace(EDGE_SPACE, '');
}

export function validateMemberName(name: string): TranslationKey | undefined {
  const normalized = normalizeName(name);
  if (!normalized.replace(INVISIBLE, '')) return 'field.memberName.required';
  // Sunucu gibi kod noktası sayılır; .length emojiyi iki sayardı.
  if ([...normalized].length > MEMBER_NAME_MAX) return 'field.memberName.tooLong';
}

export function validateEmail(email: string): TranslationKey | undefined {
  const trimmed = email.trim();
  if (!trimmed) return 'field.email.required';
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(trimmed)) return 'field.email.invalid';
}

export function validateNewPassword(password: string): TranslationKey | undefined {
  if (!password) return 'field.password.required';
  if ([...password].length < PASSWORD_MIN) return 'field.password.tooShort';
}

/** Girişte uzunluk denetlenmez; kural sonradan değişirse eski şifreler çalışmaya devam eder. */
export function validateExistingPassword(password: string): TranslationKey | undefined {
  if (!password) return 'field.password.required';
}
