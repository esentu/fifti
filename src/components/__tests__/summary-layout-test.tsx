import { act, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';

import tr from '@/i18n/tr.json';
import { categoryLabels, CATEGORIES, type ExpenseMonth } from '@/lib/expenses';
import type { ChoresView } from '@/lib/month-chores';
import { brand } from '@/theme';

import { ChoresCard } from '../chores-card';
import { MoneyCard } from '../money-card';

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
const styleOf = (item: { props: Record<string, any> }) => StyleSheet.flatten(item.props.style) ?? {};

const LONG = 'Abcdefghijabcdefghij';
const members = [
  { member_id: 'a', display_name: LONG, is_me: true },
  { member_id: 'b', display_name: 'Can', is_me: false },
];
/** Sonradan katılanın ve kuranın puanı; her birinin 3 işi var. */
const race = (points: [number, number]): ChoresView => ({
  kind: 'race',
  total: 6,
  tied: points[0] === points[1],
  together: false,
  thanks: false,
  former: false,
  // Sonradan katılan önde
  members: [
    { ...members[1], count: 3, points: points[0], place: 1 },
    { ...members[0], count: 3, points: points[1], place: 2 },
  ],
});
/** Kulvarın ad ve puan satırı ile pisti; aralarında iş sayısı yazar. */
const lane = (name: string, points: string) => {
  const [line, , track] = screen.getByLabelText(`${name}, ${points}, 3 iş`).children as any[];
  const [, course] = track.children;
  const [covered, mark] = course.children;
  return {
    beside: styleOf(line).flexDirection === 'row',
    color: styleOf(covered).backgroundColor,
    left: styleOf(mark).left,
  };
};

test('iki kulvar hep aynı düzendedir; biri sığmazsa ikisinde de puan alta iner', async () => {
  const both = () => [lane('Can', '1.250 puan').beside, lane(`${LONG}, sen`, '1.000 puan').beside];
  await phone(1, 428);
  await render(<ChoresCard view={race([1250, 1000])} members={members} finished={false} />);
  expect(both()).toEqual([true, true]);
  await phone(1, 320);
  expect(both()).toEqual([false, false]);
  await phone(3.1, 320);
  expect(both()).toEqual([false, false]);
});

test('renk sıradan değil evi kurandan gelir; işaret puana oranla ilerler', async () => {
  await phone(1);
  await render(<ChoresCard view={race([4, 1])} members={members} finished={false} />);
  expect(lane('Can', '4 puan')).toMatchObject({ color: brand.blue, left: '100%' });
  expect(lane(`${LONG}, sen`, '1 puan')).toMatchObject({ color: brand.coral, left: '25%' });
  await screen.rerender(<ChoresCard view={race([4, 0])} members={members} finished={false} />);
  expect(lane(`${LONG}, sen`, '0 puan').left).toBe('0%');
  // Yalnızca günlük sınırı aşan işler varsa ikisi de baştadır.
  await screen.rerender(<ChoresCard view={race([0, 0])} members={members} finished={false} />);
  expect([lane('Can', '0 puan').left, lane(`${LONG}, sen`, '0 puan').left]).toEqual(['0%', '0%']);
});

test('kategori satırında sığmayan tutar alta iner; her satır kendine göre', async () => {
  const list = {
    total: 2_200_000_000,
    expenses: CATEGORIES.map((category, index) => ({
      id: category,
      category,
      amount: index === 0 ? 2_199_999_992 : 1,
    })),
  } as unknown as ExpenseMonth;
  const beside = (category: 'groceries' | 'transport', amount: string) => {
    const name = categoryLabels[category].split('.').at(-1) as keyof typeof tr.expense.category;
    const line = screen.getByLabelText(`${tr.expense.category[name]}, ${amount}\u00a0TL`);
    return styleOf(line).flexDirection === 'row';
  };
  await phone(1, 320);
  await render(<MoneyCard list={list} roommates={false} />);
  expect(beside('groceries', '21.999.999,92')).toBe(true);
  expect(beside('transport', '0,01')).toBe(true);
  await phone(1.5, 320);
  expect(beside('groceries', '21.999.999,92')).toBe(false);
  expect(beside('transport', '0,01')).toBe(true);
});
