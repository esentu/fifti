import type { TranslationKey } from '@/i18n';

/** Tutarlar kuruş cinsinden tam sayıdır; metinle arasında basamak basamak çevrilir, bölünmez. */
export type Kurus = number;

/** İki dilde de tutarın sonunda durur; "₺" gösterilmez. */
export const CURRENCY = 'TL';

/** Gider sınırları (H15.3); sunucuda `expenses_amount_range` */
export const EXPENSE_MIN: Kurus = 1;
export const EXPENSE_MAX: Kurus = 100_000_000;

/** Aylık bütçe sınırları (H18.2); sunucuda `budgets_amount_range` */
export const BUDGET_MIN: Kurus = 1;
export const BUDGET_MAX: Kurus = 1_000_000_000;

const EDGES = /^(?:\s|TL|₺)+|(?:\s|TL|₺)+$/g;
const PLAIN = /^(\d+)(?:[.,](\d{1,2}))?$/;
const DOT_GROUPS = /^(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/;
const COMMA_GROUPS = /^(\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/;

/** Bundan uzun tam kısım bütün sınırların üstündedir; güvenli tam sayı sınırına yaklaşmaz, `MAX_SAFE_INTEGER` sayılır. */
const MAX_DIGITS = 12;

const clean = (text: string) => text.replace(EDGES, '');

/** Yazılan tutar; H15.4 kuralına uymayan yazım tahmin edilmez, null döner. Kural dile bağlı değildir. */
export function parseAmount(text: string): Kurus | null {
  const typed = clean(text);
  const match = PLAIN.exec(typed) ?? DOT_GROUPS.exec(typed) ?? COMMA_GROUPS.exec(typed);
  if (!match) return null;
  const whole = match[1].replace(/[.,]/g, '');
  if (whole.length > 1 && whole.startsWith('0')) return null;
  if (whole.length > MAX_DIGITS) return Number.MAX_SAFE_INTEGER;
  return Number(whole + (match[2] ?? '').padEnd(2, '0'));
}

/** Kaydetmeye engel olan hata. Metinlerdeki `%{min}` ve `%{max}` yerine sınırlar gelir. */
export function validateAmount(
  text: string,
  { min, max }: { min: Kurus; max: Kurus },
): TranslationKey | undefined {
  if (!clean(text)) return 'field.amount.required';
  const amount = parseAmount(text);
  if (amount === null) return 'field.amount.invalid';
  if (amount < min) return 'field.amount.tooSmall';
  if (amount > max) return 'field.amount.tooLarge';
}

const SEPARATORS = { tr: { group: '.', cents: ',' }, en: { group: ',', cents: '.' } } as const;

const split = (amount: Kurus) => {
  const digits = String(amount).padStart(3, '0');
  return { whole: digits.slice(0, -2), cents: digits.slice(-2) };
};

const group = (digits: string, language: 'tr' | 'en') =>
  digits.replace(/\B(?=(\d{3})+$)/g, SEPARATORS[language].group);

/** Adet: "1.250", "1,250" */
export const formatCount = (count: number, language: 'tr' | 'en') => group(String(count), language);

/** "1.250,50 TL", "1,250.50 TL"; aradaki boşluk bölünmez, "TL" alt satıra düşmez. */
export function formatAmount(amount: Kurus, language: 'tr' | 'en'): string {
  const { whole, cents } = split(amount);
  return `${group(whole, language)}${SEPARATORS[language].cents}${cents}\u00a0${CURRENCY}`;
}

/** Düzenlenecek tutarın alandaki yazımı, binlik ayracı olmadan: "1250,50", "1250.50" */
export function amountToType(amount: Kurus, language: 'tr' | 'en'): string {
  const { whole, cents } = split(amount);
  return `${whole}${SEPARATORS[language].cents}${cents}`;
}
