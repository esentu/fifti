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
  test.each([
    ['tr', 'tr'],
    ['en', 'en'],
    ['de', 'en'],
    [null, 'en'],
  ])('cihaz dili %s ise uygulama dili %s', (languageCode, expected) => {
    expect(resolveLanguage([{ languageCode }])).toBe(expected);
  });

  test('yalnızca birinci dile bakılır: İngilizce, Türkçe sıralamasında İngilizce', () => {
    expect(resolveLanguage([{ languageCode: 'en' }, { languageCode: 'tr' }])).toBe('en');
  });

  test('cihaz dili okunamazsa İngilizce', () => {
    expect(resolveLanguage([])).toBe('en');
  });

  test('çevirici seçilen dilin metnini döndürür', () => {
    expect(createTranslator('tr')('start.subtitle')).toBe(tr.start.subtitle);
    expect(createTranslator('en')('start.subtitle')).toBe(en.start.subtitle);
  });
});
