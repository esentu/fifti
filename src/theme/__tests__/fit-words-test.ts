import { largestScale } from '../fit-words';

test('en uzun kelime belirler; kısa kelimede sınır telefonun en büyük yazısını geçer', () => {
  expect(largestScale('Ev kur', 28, 300)).toBeGreaterThan(3.2);
  expect(largestScale('Fifti ayarları', 28, 300)).toBe(largestScale('ayarları', 28, 300));
  expect(largestScale('Evdekiler', 28, 300)).toBeLessThan(largestScale('Ev', 28, 300));
});

test('birleşik emoji tek karakter sayılır', () => {
  const one = largestScale('👩', 28, 300);
  for (const emoji of ['👨‍👩‍👧‍👦', '👍🏽', '👩‍❤️‍👨']) expect(largestScale(emoji, 28, 300)).toBe(one);
});

test('normal boyun altına inmez', () => {
  expect(largestScale('a'.repeat(30), 28, 300)).toBe(1);
  expect(largestScale('', 28, 300)).toBe(Infinity);
});

test('geniş harfler daha az büyür; harfi ve işareti ayrı yazılmış "ş" tek harftir', () => {
  expect(largestScale('MMMMMM', 28, 300)).toBeLessThan(largestScale('iiiiii', 28, 300));
  expect(largestScale('as\u0327as\u0327as\u0327', 28, 300)).toBe(largestScale('aşaşaş', 28, 300));
});
