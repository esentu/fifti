import type { TranslationKey } from '@/i18n';

const MEMBER_NAME_MAX = 20;
const HOME_NAME_MAX = 30;
const TASK_TITLE_MAX = 50;
const REWARD_MAX = 50;
const NOTE_MAX = 50;
const CODE_LENGTH = 6;
const PASSWORD_MIN = 8;

// Sunucudaki profiles ve households kısıtlarıyla aynı kurallar (supabase/migrations, "Ad kuralları").
// Sunucu geçersiz adı ayırt edilemeyen genel bir hatayla reddettiği için burada da denetlenir.
const EDGE_SPACE = /^[\s\u0085\u200b\u2060]+|[\s\u0085\u200b\u2060]+$/g;
const INVISIBLE =
  /[\s\u0000-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\u{e0000}-\u{e0fff}]/gu;

/** Sunucuya gönderilecek ad: tek biçimde (NFC) ve kenar boşlukları atılmış. */
export function normalizeName(name: string): string {
  return name.normalize('NFC').replace(EDGE_SPACE, '');
}

// Sunucu gibi kod noktası sayılır; .length emojiyi iki sayardı.
const countCharacters = (text: string) => [...text].length;

function validateName(field: 'memberName' | 'homeName' | 'taskTitle' | 'reward', max: number, name: string) {
  const normalized = normalizeName(name);
  if (!normalized.replace(INVISIBLE, '')) return `field.${field}.required` as const;
  if (countCharacters(normalized) > max) return `field.${field}.tooLong` as const;
}

export const validateMemberName = (name: string): TranslationKey | undefined =>
  validateName('memberName', MEMBER_NAME_MAX, name);

export const validateHomeName = (name: string): TranslationKey | undefined =>
  validateName('homeName', HOME_NAME_MAX, name);

export const validateTaskTitle = (title: string): TranslationKey | undefined =>
  validateName('taskTitle', TASK_TITLE_MAX, title);

export const validateReward = (title: string): TranslationKey | undefined =>
  validateName('reward', REWARD_MAX, title);

/** Sunucuya gönderilecek not; görünen karakteri olmayan not yoktur (sunucuda `clean_note`). */
export function normalizeNote(note: string): string | null {
  const normalized = normalizeName(note);
  return normalized.replace(INVISIBLE, '') ? normalized : null;
}

export function validateNote(note: string): TranslationKey | undefined {
  if (countCharacters(normalizeNote(note) ?? '') > NOTE_MAX) return 'field.note.tooLong';
}

/**
 * Kenar boşluğu atılmış, büyük harfli kod. Yalnızca a-z çevrilir; sonuç telefonun diline bağlı
 * değildir (H6.2).
 */
export function normalizeCode(code: string): string {
  return code.replace(EDGE_SPACE, '').replace(/[a-z]/g, (letter) => letter.toUpperCase());
}

export function validateCode(code: string): TranslationKey | undefined {
  if (countCharacters(normalizeCode(code)) !== CODE_LENGTH) return 'field.code.length';
}

export function validateEmail(email: string): TranslationKey | undefined {
  const trimmed = email.trim();
  if (!trimmed) return 'field.email.required';
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(trimmed)) return 'field.email.invalid';
}

export function validateNewPassword(password: string): TranslationKey | undefined {
  if (!password) return 'field.password.required';
  if (countCharacters(password) < PASSWORD_MIN) return 'field.password.tooShort';
}

/** Girişte uzunluk denetlenmez; kural sonradan değişirse eski şifreler çalışmaya devam eder. */
export function validateExistingPassword(password: string): TranslationKey | undefined {
  if (!password) return 'field.password.required';
}
