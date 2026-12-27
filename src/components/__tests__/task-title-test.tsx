import { act, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import type { Completion, Task } from '@/lib/tasks';

import { TaskRow } from '../task-row';
import { TodayRow } from '../today-row';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: 'tr' }],
  useCalendars: () => [],
}));
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => {}, getItemAsync: async () => null }));

const TITLE = 'Çamaşırhaneye götür';
const task: Task = {
  id: 'g',
  title: TITLE,
  difficulty: 'easy',
  repeat: 'daily',
  weekday: null,
  month_day: null,
  assignee: null,
  status: 'due',
  due_on: '2026-12-26' as Task['due_on'],
  next_on: null,
  completed_today: [],
  last_completion: null,
};
const completion: Completion = {
  id: 't',
  completed_at: '2026-12-26T10:00:00Z',
  completed_on: '2026-12-26' as Completion['completed_on'],
  together: true,
  people: [],
  can_undo: true,
};
const actions = { completeState: () => undefined, undoState: () => undefined } as never;

const phone = (fontScale: number, width = 375) =>
  act(async () =>
    Dimensions.set({ window: { width, height: 667, scale: 2, fontScale } } as never),
  );
const limit = (text: string) => screen.getByText(text, { includeHiddenElements: true }).props.maxFontSizeMultiplier;

const tasksRow = (
  <TaskRow task={task} today={'2026-12-26' as never} members={[]} onPress={() => {}} />
);
const todayRow = (shown: Task) => (
  <TodayRow task={shown} members={[]} actions={actions} onOpen={() => {}} />
);

test.each([
  ['Görevler', tasksRow, '›', 375 - 82 - 31],
  ['Bugün', todayRow(task), '⋯', 375 - 82 - 96],
])('%s: görev adı en uzun kelimesi sığana kadar büyür', async (_name, row, sign, space) => {
  await phone(1.2);
  await render(row);
  expect(limit(TITLE)).toBe(1.2);
  await phone(3.1);
  // "Çamaşırhaneye": kalın sistem yazısında 16 puntoda yaklaşık 112 punto geniş
  expect(limit(TITLE) * 112).toBeLessThan(space);
  expect(limit(TITLE)).toBeGreaterThan(1.3);
  expect(limit(sign)).toBe(1.5);
  // Yardımcı yazı görev adından büyük görünmez (#78): 14 ve 16 punto.
  for (const detail of screen.getAllByText(/^(Her gün|Birlikte)$/, { includeHiddenElements: true })) {
    expect(detail.props.maxFontSizeMultiplier * 14).toBeLessThanOrEqual(limit(TITLE) * 16 + 0.01);
  }
});

test('Bugün: "Geri al"a ayrılan yer dar ekranda görev adını bölmez', async () => {
  await phone(1.3, 320);
  await render(todayRow(task));
  // Yalnızca "⋯" sayılsaydı 1,09 olurdu; "Geri al" ondan geniştir.
  expect(limit(TITLE)).toBeLessThan(1.05);
  // Yazı büyükken "Geri al" alta iner, yeri başlığa kalır.
  await phone(1.4, 320);
  expect(limit(TITLE)).toBeGreaterThan(1.05);
});

test('Bugün: iş tamamlanınca görev adının boyu değişmez', async () => {
  await phone(3.1);
  const { rerender } = await render(todayRow(task));
  const before = limit(TITLE);
  await rerender(todayRow({ ...task, status: 'done', completed_today: [completion] }));
  expect(screen.queryByText('⋯', { includeHiddenElements: true })).toBeNull();
  expect(limit(TITLE)).toBe(before);
});
