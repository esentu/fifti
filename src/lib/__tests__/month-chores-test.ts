import { categoryTotals, type Category, type Expense } from '../expenses';
import { formatCount } from '../money';
import { choresView, withMonth, withoutRaces, type MonthChores } from '../month-chores';

const expense = (category: Category, amount: number): Expense => ({
  id: `${category}-${amount}`,
  amount,
  category,
  spent_on: '2026-12-26',
  note: null,
  payer: { kind: 'shared', member_id: null, display_name: null, is_me: false },
});

describe('kategori toplamları', () => {
  test('H22.2, H22.3: kuruşla toplanır, büyükten küçüğe; eşitlikte formdaki sıra', () => {
    const expenses = [
      expense('transport', 45000),
      expense('groceries', 30050),
      expense('bills', 45000),
      expense('groceries', 120000),
    ];
    const totals = categoryTotals(expenses);
    expect(totals).toEqual([
      { category: 'groceries', total: 150050 },
      { category: 'bills', total: 45000 },
      { category: 'transport', total: 45000 },
    ]);
    expect(categoryTotals([...expenses].reverse())).toEqual(totals);
  });

  test('H22.2: toplamları ayın toplamıdır; 0,10 + 0,20 gibi kuruşlar kaymaz', () => {
    const expenses = Array.from({ length: 300 }, (_, i) =>
      expense((['dining', 'other', 'housing'] as const)[i % 3], 10 + (i % 7)),
    );
    const sum = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0);
    const totals = categoryTotals(expenses).map(({ total }) => total);
    expect(sum(totals)).toBe(sum(expenses.map(({ amount }) => amount)));
    expect(totals.every(Number.isInteger)).toBe(true);
  });

  test('H22.7: gider yoksa kategori yoktur', () => expect(categoryTotals([])).toEqual([]));
});

test('adetin binlik ayırıcısı tutarınkiyle aynıdır', () => {
  expect(formatCount(1250, 'tr')).toBe('1.250');
  expect(formatCount(1250, 'en')).toBe('1,250');
  expect(formatCount(0, 'tr')).toBe('0');
});

const base = (month: string, total = 3) => ({
  household_id: 'ev',
  today: '2026-12-26',
  day_ends_at: '2026-12-26T21:00:00+00:00',
  current_month: '2026-12-01',
  month,
  total,
});
const shared = (month: string, total?: number): MonthChores => ({ ...base(month, total), view: 'shared' });
const race = (
  month: string,
  counts: [number, number] = [2, 1],
  total?: number,
  points: [number, number] = [20, 10],
): MonthChores => ({
  ...base(month, total),
  view: 'race',
  done_together: false,
  includes_former: true,
  includes_thanks: false,
  members: [
    { member_id: 'a', display_name: 'Ada', is_me: true, count: counts[0], points: points[0], place: points[0] >= points[1] ? 1 : 2 },
    { member_id: 'b', display_name: 'Can', is_me: false, count: counts[1], points: points[1], place: points[1] > points[0] ? 1 : 2 },
  ],
});
const members = ['a', 'b'].map((id) => ({ member_id: id, display_name: id, is_me: id === 'a' }));
const keep = (...months: MonthChores[]) => Object.fromEntries(months.map((one) => [one.month, one]));
const OCT = '2026-10-01';
const NOV = '2026-11-01';
const DEC = '2026-12-01';

describe('H25.5: saklanan yarışlar', () => {
  test('yarış ayından sonraki ay ortak gelirse bütün yarışlar bırakılır', () => {
    const months = withMonth(keep(race(NOV), shared(OCT)), shared(DEC));
    expect(Object.keys(months).sort()).toEqual([OCT, DEC]);
    expect(withMonth(keep(race(NOV), race(DEC)), shared(DEC))).toEqual(keep(shared(DEC)));
  });

  test('katılmadan önceki ayın ortak gelmesi yarışları bırakmaz', () => {
    expect(withMonth(keep(race(DEC)), shared(NOV))).toEqual(keep(race(DEC), shared(NOV)));
  });

  test('haber gelince yalnızca bakılan ayınki kalır', () => {
    const months = keep(shared(OCT), race(NOV), race(DEC));
    expect(withoutRaces(months, NOV)).toEqual(keep(shared(OCT), race(NOV)));
  });
});

describe('iş kartının görünümü', () => {
  test.each([
    ['toplam 0', race(DEC, [0, 0], 0), 'none'],
    ['ortak', shared(DEC), 'shared'],
    ['yarış', race(DEC), 'race'],
    ['ikisi de 0, toplam değil', race(DEC, [0, 0]), 'shared'],
  ])('%s', (_name, chores, kind) => expect(choresView(chores, members).kind).toBe(kind));

  test('H27.1: çok iş değil çok puan öndedir', () => {
    const view = choresView(race(DEC, [11, 4], 14, [64, 70]), members);
    expect(view).toMatchObject({ kind: 'race', tied: false });
    expect(view.kind === 'race' && view.members.map(({ points }) => points)).toEqual([70, 64]);
  });

  test('H27.2: iş sayıları farklı, puanlar eşitse berabere', () => {
    const view = choresView(race(DEC, [1, 5], 6, [130, 130]), members);
    expect(view).toMatchObject({ kind: 'race', tied: true });
    expect(view.kind === 'race' && view.members[0].member_id).toBe('a');
  });

  test('üye ayrıldıysa eski yanıttaki kişi sayıları gösterilmez', () => {
    expect(choresView(race(DEC), members.slice(0, 1))).toEqual({
      kind: 'shared',
      total: 3,
      former: false,
    });
  });
});
