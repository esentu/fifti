/**
 * Evin gününe göre saatsiz tarih: 'YYYY-MM-DD'. `new Date(...)` ile okunmaz; o, tarihi UTC gece
 * yarısı sayar ve UTC'nin batısındaki telefonda bir önceki günü gösterir. Buradaki işlevler baştan
 * sona UTC'de çalışır, telefonun saat dilimi sonucu değiştirmez.
 */
export type LocalDate = string;

function toUtc(date: LocalDate): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** 1 pazartesi ... 7 pazar */
export const weekdayOf = (date: LocalDate): number => toUtc(date).getUTCDay() || 7;

export const monthDayOf = (date: LocalDate): number => toUtc(date).getUTCDate();

const fromUtc = (date: Date): LocalDate => date.toISOString().slice(0, 10);

function addDays(date: LocalDate, days: number): LocalDate {
  const result = toUtc(date);
  result.setUTCDate(result.getUTCDate() + days);
  return fromUtc(result);
}

export const nextDay = (date: LocalDate): LocalDate => addDays(date, 1);
export const previousDay = (date: LocalDate): LocalDate => addDays(date, -1);

/** Ay, ilk günüyle yazılır: '2026-12-01' */
export const monthOf = (date: LocalDate): LocalDate => `${date.slice(0, 8)}01`;

export function addMonths(month: LocalDate, count: number): LocalDate {
  const result = toUtc(month);
  result.setUTCMonth(result.getUTCMonth() + count);
  return fromUtc(result);
}

/** Ayın `first` ile `last` arasında kalan günleri */
export function daysOfMonth(month: LocalDate, first: LocalDate, last: LocalDate): LocalDate[] {
  const days: LocalDate[] = [];
  for (let day = month; monthOf(day) === month; day = nextDay(day)) {
    if (day >= first && day <= last) days.push(day);
  }
  return days;
}

const locale = (language: 'tr' | 'en') => (language === 'tr' ? 'tr-TR' : 'en-US');

/** "31 Aralık Perşembe", "Thursday, December 31"; `withYear` ile "31 Aralık 2026 Perşembe" */
export const formatLocalDate = (
  date: LocalDate,
  language: 'tr' | 'en',
  { withYear = false } = {},
): string =>
  toUtc(date).toLocaleDateString(locale(language), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: withYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  });

/** "Aralık 2026", "December 2026" */
export const formatMonth = (month: LocalDate, language: 'tr' | 'en'): string =>
  toUtc(month).toLocaleDateString(locale(language), {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
