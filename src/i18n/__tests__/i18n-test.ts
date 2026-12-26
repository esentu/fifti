import { createTranslator, resolveLanguage } from '@/i18n';
import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';

function flatten(value: object, prefix = ''): [string, unknown][] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof child === 'object' && child !== null ? flatten(child, path) : [[path, child]];
  });
}

describe('çeviri dosyaları', () => {
  test('tr.json ve en.json aynı anahtarları içerir', () => {
    const keys = (file: object) =>
      flatten(file)
        .map(([key]) => key)
        .sort();
    expect(keys(en)).toEqual(keys(tr));
  });

  test.each([
    ['tr', tr],
    ['en', en],
  ])('%s.json içinde boş metin yok', (_language, file) => {
    const empty = flatten(file).filter(([, text]) => typeof text !== 'string' || !text.trim());
    expect(empty).toEqual([]);
  });
});

describe('dil seçimi', () => {
  test.each<[(string | null)[], string]>([
    [['tr'], 'tr'],
    [['en'], 'en'],
    [['de', 'tr'], 'tr'],
    [['en', 'tr'], 'en'],
    [['tr', 'en'], 'tr'],
    [['de', 'fr', 'tr', 'en'], 'tr'],
    [[null, 'tr'], 'tr'],
    [['de'], 'en'],
    [['de', 'fr'], 'en'],
    [[null], 'en'],
    [[], 'en'],
  ])('cihaz dilleri %j ise uygulama dili %s', (languageCodes, expected) => {
    expect(resolveLanguage(languageCodes.map((languageCode) => ({ languageCode })))).toBe(expected);
  });

  test('çevirici seçilen dilin metnini döndürür', () => {
    expect(createTranslator('tr')('start.subtitle')).toBe(tr.start.subtitle);
    expect(createTranslator('en')('start.subtitle')).toBe(en.start.subtitle);
  });
});
