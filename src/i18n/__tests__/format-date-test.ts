import { formatDateTime } from '../format-date';

// Yerel saatten üretilir; test bilgisayarının saat dilimi sonucu değiştirmez.
const at = (hours: number, minutes: number) =>
  new Date(2027, 0, 2, hours, minutes).toISOString();

test.each([
  ['tr', true, at(14, 30), '2 Ocak Cumartesi 14:30'],
  ['tr', true, at(0, 5), '2 Ocak Cumartesi 00:05'],
  ['tr', false, at(14, 30), '2 Ocak Cumartesi ÖS 2:30'],
  ['en', false, at(14, 30), 'Saturday, January 2 at 2:30 PM'],
  ['en', true, at(14, 30), 'Saturday, January 2 at 14:30'],
] as const)('%s, 24 saat: %s', (language, uses24HourClock, date, expected) => {
  const text = formatDateTime(date, language, uses24HourClock);
  // Bazı ICU sürümleri saatten sonra dar boşluk kullanır.
  expect(text.replace(/\u202f/g, ' ')).toBe(expected);
});
