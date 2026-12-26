import type { Language } from './index';

const LOCALES = { tr: 'tr-TR', en: 'en-US' } as const;

/** Telefonun saat diliminde: "2 Ocak Cumartesi 14:30", "Saturday, January 2 at 2:30 PM". */
export function formatDateTime(isoDate: string, language: Language, uses24HourClock: boolean) {
  const date = new Date(isoDate);
  const locale = LOCALES[language];
  const day = date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  const time = uses24HourClock
    ? [date.getHours(), date.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':')
    : date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', hour12: true });
  return language === 'tr' ? `${day} ${time}` : `${day} at ${time}`;
}
