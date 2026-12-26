import { useLocales, type Locale } from 'expo-localization';
import { I18n } from 'i18n-js';
import { useMemo } from 'react';

import en from './en.json';
import tr from './tr.json';

export type Language = 'tr' | 'en';

type KeysOf<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${KeysOf<T[K]>}`;
}[keyof T & string];

export type TranslationKey = KeysOf<typeof tr>;

const translations = { tr, en };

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

/** Uygulama açıkken cihaz dili değişirse ekranlar yeni dille yeniden çizilir. */
export function useTranslation() {
  const language = resolveLanguage(useLocales());
  const t = useMemo(() => createTranslator(language), [language]);
  return { t, language };
}
