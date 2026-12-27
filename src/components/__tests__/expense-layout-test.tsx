import { act, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';

import tr from '@/i18n/tr.json';
import type { Expense } from '@/lib/expenses';

import { ExpenseRow } from '../expense-row';
import { OptionGrid } from '../option-grid';

jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: 'tr' }],
  useCalendars: () => [],
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const phone = (fontScale: number, width = 375) =>
  act(async () =>
    Dimensions.set({ window: { width, height: 667, scale: 2, fontScale } } as never),
  );

const CATEGORIES = Object.values(tr.expense.category);
/** İlk satırdaki kutu sayısı */
const columns = () => {
  const row = screen.getByRole('radio', { name: CATEGORIES[0] }).parent!;
  expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('row');
  return row.children.length;
};

test('kategoriler yan yana sığmayınca hep birlikte tek sütuna iner', async () => {
  await phone(1, 320);
  await render(
    <OptionGrid
      label={tr.field.category.label}
      options={CATEGORIES.map((label) => ({ value: label, label }))}
      value={null}
      onChange={() => {}}
      columns={2}
      largeTextColumns="fit"
    />,
  );
  expect(columns()).toBe(2);
  await phone(1.2);
  expect(columns()).toBe(2);
  await phone(3.1);
  expect(columns()).toBe(1);
});

const expense = (note: string | null): Expense => ({
  id: 'gider',
  amount: 100_000_000,
  category: 'groceries',
  spent_on: '2026-12-26',
  note,
  payer: { kind: 'shared', member_id: null, display_name: null, is_me: false },
});
const AMOUNT = '1.000.000,00\u00a0TL';
/** Tutar, kategorinin bulunduğu sütunun içinde mi */
const stacked = () =>
  screen.getByText(AMOUNT).parent === screen.getByText(tr.expense.category.groceries).parent;

test('tutar yazıya yer bırakmıyorsa alta iner', async () => {
  await phone(1);
  await render(<ExpenseRow expense={expense('Pazar')} onPress={() => {}} />);
  expect(stacked()).toBe(false);
  await phone(3.1);
  expect(stacked()).toBe(true);
  await phone(1);
  await screen.rerender(<ExpenseRow expense={expense('m'.repeat(50))} onPress={() => {}} />);
  expect(stacked()).toBe(true);
});
