import {
  addMonths,
  daysOfMonth,
  formatLocalDate,
  formatMonth,
  monthDayOf,
  monthOf,
  nextDay,
  previousDay,
  weekdayOf,
} from '../local-date';

test.each([
  ['2026-12-31', 'tr', '31 Aralık Perşembe'],
  ['2026-12-31', 'en', 'Thursday, December 31'],
  ['2027-01-01', 'tr', '1 Ocak Cuma'],
] as const)('%s (%s)', (date, language, expected) => {
  expect(formatLocalDate(date, language)).toBe(expected);
});

test('hafta günü pazartesiden başlar', () => {
  expect(['2026-12-21', '2026-12-26', '2026-12-27'].map(weekdayOf)).toEqual([1, 6, 7]);
  expect(monthDayOf('2026-12-26')).toBe(26);
});

test.each([
  ['2026-12-31', '2027-01-01'],
  ['2027-02-28', '2027-03-01'],
  ['2028-02-28', '2028-02-29'],
  // Yaz saatinin başladığı gün
  ['2027-03-28', '2027-03-29'],
])('%s gününün ertesi %s', (date, expected) => {
  expect(nextDay(date)).toBe(expected);
  expect(previousDay(expected)).toBe(date);
});

test('aylar yıl sınırını geçer', () => {
  expect(monthOf('2026-12-26')).toBe('2026-12-01');
  expect(addMonths('2026-12-01', 1)).toBe('2027-01-01');
  expect(addMonths('2026-12-01', -12)).toBe('2025-12-01');
  expect(formatMonth('2026-12-01', 'tr')).toBe('Aralık 2026');
  expect(formatMonth('2026-12-01', 'en')).toBe('December 2026');
});

test('yıl istenirse yazılır', () => {
  expect(formatLocalDate('2025-12-01', 'tr', { withYear: true })).toBe('1 Aralık 2025 Pazartesi');
  expect(formatLocalDate('2025-12-01', 'en', { withYear: true })).toBe('Monday, December 1, 2025');
});

test('ayın yalnızca seçilebilen günleri', () => {
  const days = (month: string) => daysOfMonth(month, '2025-12-05', '2026-12-26');
  expect(days('2026-02-01')).toHaveLength(28);
  expect(days('2026-12-01').at(-1)).toBe('2026-12-26');
  expect(days('2025-12-01')[0]).toBe('2025-12-05');
});

const { execFileSync } = jest.requireActual<{
  execFileSync: (file: string, args: string[], options: object) => string;
}>('node:child_process');

// Jest içinde saat dilimi değiştirilemez; dosya, dilimi verilen ayrı bir Node'da çalıştırılır.
test.each(['Pacific/Honolulu', 'America/New_York', 'UTC', 'Europe/Istanbul', 'Pacific/Kiritimati'])(
  'telefonun saat dilimi %s iken gün kaymaz',
  (timeZone) => {
    const source = expect.getState().testPath!.replace('__tests__/local-date-test', 'local-date');
    const script = `
      import(process.argv[1]).then((m) => {
        const day = '2026-12-31';
        console.log(JSON.stringify([
          new Date(2026, 0, 1).getTimezoneOffset(),
          m.formatLocalDate(day, 'tr'), m.weekdayOf(day), m.monthDayOf(day), m.nextDay(day),
          m.previousDay(day), m.monthOf(day), m.addMonths('2026-12-01', -1), m.formatMonth(day, 'tr'),
        ]));
      });`;
    const output = execFileSync(
      process.execPath,
      ['--no-warnings', '-e', script, source],
      { env: { ...process.env, TZ: timeZone }, encoding: 'utf8' },
    );
    const [offset, ...result] = JSON.parse(output);
    // Dilimin gerçekten uygulandığını gösterir; batı artı, doğu eksidir.
    const offsets: Record<string, number> = {
      'Pacific/Honolulu': 600,
      'America/New_York': 300,
      UTC: 0,
      'Europe/Istanbul': -180,
      'Pacific/Kiritimati': -840,
    };
    expect(offset).toBe(offsets[timeZone]);
    expect(result).toEqual([
      '31 Aralık Perşembe',
      4,
      31,
      '2027-01-01',
      '2026-12-30',
      '2026-12-01',
      '2026-11-01',
      'Aralık 2026',
    ]);
  },
);
