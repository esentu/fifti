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

export function nextDay(date: LocalDate): LocalDate {
  const next = toUtc(date);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

/** "31 Aralık Perşembe", "Thursday, December 31" */
export const formatLocalDate = (date: LocalDate, language: 'tr' | 'en'): string =>
  toUtc(date).toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
