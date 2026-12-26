import { useCalendars, useLocales, type Locale } from 'expo-localization';
import { I18n } from 'i18n-js';
import { useMemo } from 'react';

import { createPreference, usePreference } from '@/lib/preferences';

import en from './en.json';
import { formatDateTime } from './format-date';
import tr from './tr.json';

export type Language = 'tr' | 'en';

type KeysOf<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${KeysOf<T[K]>}`;
}[keyof T & string];

export type TranslationKey = KeysOf<typeof tr>;

const translations = { tr, en };

const preference = createPreference('fifti-language', ['system', 'tr', 'en']);

export const setLanguage = preference.set;
export const useLanguageChoice = () => usePreference(preference);

function isSupported(languageCode: string | null): languageCode is Language {
  return languageCode === 'tr' || languageCode === 'en';
}

/** Cihazın dil listesindeki ilk desteklenen dil; hiçbiri desteklenmiyorsa İngilizce. */
export function resolveLanguage(locales: Pick<Locale, 'languageCode'>[]): Language {
  return locales.map(({ languageCode }) => languageCode).find(isSupported) ?? 'en';
}

export function createTranslator(language: Language) {
  const i18n = new I18n(translations, { locale: language, defaultLocale: 'en' });
  return (key: TranslationKey, options?: Record<string, string | number>) => i18n.t(key, options);
}

/** Seçilen dil, seçim yoksa cihazın dili. İkisinden biri değişince ekranlar yeniden çizilir. */
export function useTranslation() {
  const choice = useLanguageChoice();
  const phoneLanguage = resolveLanguage(useLocales());
  const language = choice === 'system' ? phoneLanguage : choice;
  const t = useMemo(() => createTranslator(language), [language]);
  const uses24HourClock = useCalendars()[0]?.uses24hourClock ?? true;
  const formatDate = (isoDate: string, timeZone?: string) =>
    formatDateTime(isoDate, language, uses24HourClock, timeZone);
  return { t, language, formatDate };
}
