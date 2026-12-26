import type { Language } from './index';

const LOCALES = { tr: 'tr-TR', en: 'en-US' } as const;

/**
 * "2 Ocak Cumartesi 14:30", "Saturday, January 2 at 2:30 PM". `timeZone` verilmezse telefonun saat
 * dilimi kullanılır.
 */
export function formatDateTime(
  isoDate: string,
  language: Language,
  uses24HourClock: boolean,
  timeZone?: string,
) {
  const date = new Date(isoDate);
  const locale = LOCALES[language];
  const day = date.toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone,
  });
  const time = uses24HourClock
    ? date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone })
    : date.toLocaleTimeString(locale, {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone,
      });
  return language === 'tr' ? `${day} ${time}` : `${day} at ${time}`;
}
