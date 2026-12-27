import {
  amountToType,
  EXPENSE_MAX,
  EXPENSE_MIN,
  formatAmount,
  parseAmount,
  validateAmount,
} from '../money';

const limits = { min: EXPENSE_MIN, max: EXPENSE_MAX };
const shown = (text: string) => text.replace('\u00a0', ' ');

describe('H15.4: tutarın yazımı', () => {
  test.each([
    ['1250', 125000, '1.250,00 TL', '1,250.00 TL'],
    ['12,5', 1250, '12,50 TL', '12.50 TL'],
    ['12.5', 1250, '12,50 TL', '12.50 TL'],
    ['0,50', 50, '0,50 TL', '0.50 TL'],
    ['0.50', 50, '0,50 TL', '0.50 TL'],
    ['1250,5', 125050, '1.250,50 TL', '1,250.50 TL'],
    ['1.250', 125000, '1.250,00 TL', '1,250.00 TL'],
    ['1,250', 125000, '1.250,00 TL', '1,250.00 TL'],
    ['1.250,50', 125050, '1.250,50 TL', '1,250.50 TL'],
    ['1,250.50', 125050, '1.250,50 TL', '1,250.50 TL'],
    ['1.000.000', 100_000_000, '1.000.000,00 TL', '1,000,000.00 TL'],
    [' 45 TL ', 4500, '45,00 TL', '45.00 TL'],
    ['₺45', 4500, '45,00 TL', '45.00 TL'],
  ])('%j anlaşılır', (text, amount, tr, en) => {
    expect(parseAmount(text)).toBe(amount);
    expect(shown(formatAmount(amount, 'tr'))).toBe(tr);
    expect(shown(formatAmount(amount, 'en'))).toBe(en);
    expect(validateAmount(text, limits)).toBeUndefined();
  });

  test.each([
    '0,500',
    '1.250,000',
    '1,250.000',
    '1250.500',
    ',50',
    '5,',
    '01.250',
    '007',
    '12,345,67',
    '1.25.0',
    '12,3456',
    '1 250',
    '-5',
    '1e3',
    // Tablonun dışında: başka rakamlar ve ortadaki birim
    '٤٥',
    '4TL5',
  ])('%j tahmin edilmez', (text) => {
    expect(parseAmount(text)).toBeNull();
    expect(validateAmount(text, limits)).toBe('field.amount.invalid');
  });
});

describe('H15.3: sınırlar', () => {
  test.each([
    ['', 'field.amount.required'],
    [' TL ', 'field.amount.required'],
    ['0', 'field.amount.tooSmall'],
    ['0,00', 'field.amount.tooSmall'],
    ['0,01', undefined],
    ['1000000', undefined],
    ['1000000,01', 'field.amount.tooLarge'],
    ['9'.repeat(40), 'field.amount.tooLarge'],
  ])('%j', (text, expected) => expect(validateAmount(text, limits)).toBe(expected));
});

test('kuruş kaybolmaz: yazılan her tutar aynı tam sayıya döner', () => {
  for (const amount of [1, 9, 10, 99, 100, 101, 1005, 1990, 110, 435, 113999, 99_999_999, 100_000_000]) {
    for (const language of ['tr', 'en'] as const) {
      expect(parseAmount(amountToType(amount, language))).toBe(amount);
      expect(parseAmount(formatAmount(amount, language))).toBe(amount);
    }
  }
  expect(amountToType(125050, 'tr')).toBe('1250,50');
  expect(amountToType(125050, 'en')).toBe('1250.50');
});
