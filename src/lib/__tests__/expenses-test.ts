import { groupByDay, patchMonth, withBudget, type Expense, type ExpenseMonth } from '../expenses';

const expense = (id: string, spent_on: string, amount = 1000): Expense => ({
  id,
  amount,
  category: 'groceries',
  spent_on,
  note: null,
  payer: { kind: 'shared', member_id: null, display_name: null, is_me: false },
});
const month = (expenses: Expense[], budget: number | null = null): ExpenseMonth => ({
  household_id: 'ev',
  timezone: 'Europe/Istanbul',
  today: '2026-12-26',
  day_ends_at: '2026-12-26T21:00:00+00:00',
  earliest_date: '2025-12-01',
  first_month: '2025-12-01',
  current_month: '2026-12-01',
  month: '2026-12-01',
  has_expenses: expenses.length > 0,
  total: expenses.reduce((sum, { amount }) => sum + amount, 0),
  budget,
  remaining: null,
  expenses,
});
const ids = (list: ExpenseMonth) => list.expenses.map(({ id }) => id);

const list = month([
  expense('c', '2026-12-20'),
  expense('b', '2026-12-10'),
  expense('a', '2026-12-10'),
]);

test('yeni gider kendi gününün en üstüne girer, toplam değişir', () => {
  const added = patchMonth(list, { expense: expense('d', '2026-12-10', 250) });
  expect(ids(added)).toEqual(['c', 'd', 'b', 'a']);
  expect(added.total).toBe(3250);
  expect(ids(patchMonth(list, { expense: expense('d', '2026-12-01') }))).toEqual(['c', 'b', 'a', 'd']);
  expect(patchMonth(month([]), { expense: expense('d', '2026-12-01') }).has_expenses).toBe(true);
});

test('günü değişmeyen gider yerinde kalır, günü değişen taşınır', () => {
  expect(ids(patchMonth(list, { expense: expense('a', '2026-12-10', 5) }))).toEqual(['c', 'b', 'a']);
  expect(ids(patchMonth(list, { expense: expense('a', '2026-12-25') }))).toEqual(['a', 'c', 'b']);
});

test('H17.2: başka aya geçen gider bu aydan ve toplamdan çıkar', () => {
  const moved = patchMonth(list, { expense: expense('c', '2026-11-30') });
  expect(ids(moved)).toEqual(['b', 'a']);
  expect(moved.total).toBe(2000);
});

test('silinen gider listeden, toplamdan çıkar; kalan bütçe onunla değişir', () => {
  const removed = patchMonth({ ...list, budget: 5000 }, { removedId: 'b' });
  expect(ids(removed)).toEqual(['c', 'a']);
  expect([removed.total, removed.remaining]).toEqual([2000, 3000]);
});

test('H18.3, H18.6: kalan bütçe eksi toplamdır, aşılınca eksiye iner; bütçe kalkınca kalan da yoktur', () => {
  expect(withBudget(list, 5000).remaining).toBe(2000);
  expect(withBudget(list, 3000).remaining).toBe(0);
  expect(withBudget(list, 1000).remaining).toBe(-2000);
  expect(withBudget(withBudget(list, 5000), null)).toMatchObject({ budget: null, remaining: null });
});

test('giderler gün gün toplanır, sıra değişmez', () => {
  expect(groupByDay(list.expenses).map(({ day, expenses }) => [day, expenses.length])).toEqual([
    ['2026-12-20', 1],
    ['2026-12-10', 2],
  ]);
  expect(groupByDay([])).toEqual([]);
});
