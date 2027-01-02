import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';
import { renderRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, AppState, Dimensions, StyleSheet } from 'react-native';

import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { live } from '@/testing/fake-socket';
import { fakeFetch, server, storeSession } from '@/testing/fake-supabase';
import { textWidth } from '@/theme/fit-words';

jest.mock('expo-localization', () => ({
  useLocales: jest.fn(),
  useCalendars: () => [{ uses24hourClock: true, timeZone: 'Europe/Istanbul' }],
}));
jest.mock('expo-secure-store', () => {
  const { storage: store } = jest.requireActual('@/testing/fake-supabase');
  return {
    getItemAsync: async (key: string) => store.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

const setLanguage = (languageCode: string) =>
  jest
    .mocked(useLocales)
    .mockReturnValue([{ languageCode }] as unknown as ReturnType<typeof useLocales>);
const fill = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce(
    (result, [key, value]) => result.replace(`%{${key}}`, String(value)),
    text,
  );
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const shown = (text: string) => screen.queryAllByText(text).length > 0;
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const bodies = (name: string) =>
  server.requests.filter(({ path }) => path.includes(name)).map(({ body }) => body);
const hidden = { includeHiddenElements: true };
const layout = (testID: string, height: number, index = 0) =>
  fireEvent(screen.getAllByTestId(testID, hidden)[index], 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 300, height } },
  });
const styleOf = (testID: string) =>
  StyleSheet.flatten(screen.getAllByTestId(testID, hidden)[0].props.style);
const cards = () => screen.queryAllByTestId('swap-card').length;
const bar = () => screen.queryByTestId('news-bar');
const touch = () =>
  fireEvent(screen.getByRole('header', { name: tr.tab.today }), 'touchStart');
const pull = async () => {
  const [control] = screen.container.queryAll(({ type }) => type === 'RCTRefreshControl');
  await fireEvent(control, 'refresh');
  await wait(50);
};
/** Satırın paneli açan kısmı; etiketi sorumluyu da söyler. */
const row = (title: string) =>
  screen
    .getAllByRole('button')
    .find(({ props }) => props.accessibilityLabel.startsWith(`${title}, `))!;
const answer = (action: string, mine: string, theirs: string) =>
  press(fill(tr.swap.buttonLabel, { action, mine, theirs }));
/** Yazının ekrandaki sırası; şeridin ve kartların listeye göre yerini gösterir. */
const order = (...texts: string[]) => {
  const all = screen.container.queryAll(({ type }) => type === 'Text').map((item) => item.children[0]);
  return [...texts].sort((a, b) => all.indexOf(a) - all.indexOf(b));
};

const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
const said = (message: string) => say.mock.calls.filter(([text]) => text === message).length;
const appStateListeners = new Set<(state: string) => void>();
const appState = (...states: string[]) =>
  act(async () => {
    for (const state of states) appStateListeners.forEach((run) => run(state));
  });
const originalFetch = globalThis.fetch;
const originalWindow = Dimensions.get('window');

const ADA = 'user-1';
const CAN = 'user-2';
type Tasks = Parameters<typeof server.addTask>[1][];
/** Ada'nın işi bugün, Can'ınki çarşamba */
const TASKS: Tasks = [
  { title: 'Süpürme', assignee: ADA },
  { title: 'Banyo', assignee: CAN, repeat: 'weekly', weekday: 3, difficulty: 'hard' },
  { title: 'Çöp' },
];

beforeEach(() => {
  server.reset();
  setLanguage('tr');
  globalThis.fetch = fakeFetch as typeof fetch;
  appStateListeners.clear();
  say.mockClear();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListeners.add(listener as (state: string) => void);
    return { remove: () => appStateListeners.delete(listener as (state: string) => void) };
  });
});

afterEach(async () => {
  await cleanup();
  await getSupabase().auth.stopAutoRefresh();
  await jest.advanceTimersByTimeAsync(1_000);
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
  Dimensions.set({ window: originalWindow });
});

const [mine, theirs] = [0, 1];
const task = (index: number) => server.tasks[index];
/** Can'ın isteği: Banyo'yu verir, Süpürme'yi alır. */
const canAsks = () => server.addSwap(CAN, task(theirs), task(mine));
const adaAsks = () => server.addSwap(ADA, task(mine), task(theirs));
const news = async () => {
  live.announce([ADA, CAN], 'tasks_changed');
  await wait(300);
};

/** Ada'nın telefonunda "Bugün" */
async function openToday({
  tasks = TASKS,
  before = () => {},
  game = false,
  texts = tr,
  alone = false,
}: { tasks?: Tasks; before?: () => void; game?: boolean; texts?: typeof tr; alone?: boolean } = {}) {
  server.addAccount('ada@example.com', 'sifre-1234', 'Ada');
  server.addAccount('can@example.com', 'sifre-1234', 'Can');
  storeSession(ADA);
  const home = server.addHousehold(alone ? [ADA] : [ADA, CAN]);
  tasks.forEach((item) => server.addTask(home.id, item));
  if (game) server.setGame(home.id, true);
  before();
  const app = await renderRouter('./app');
  await seeTitle(texts.tab.today);
  await wait(1_000);
  return { app, home };
}

/** Ekrana dokunulduktan sonra gelen istek */
async function arriveWhileOpen() {
  await touch();
  const swap = canAsks();
  await news();
  return swap;
}

async function openForm(title: string) {
  await pressTab(tr.tab.tasks);
  await fireEvent.press(row(title));
  await seeTitle(tr.taskForm.editTitle);
}

describe('takası açma', () => {
  test.each<[string, typeof tr]>([
    ['tr', tr],
    ['en', en],
  ])('H33: panelden seçim, özet ve gönderme (%s)', async (language, texts) => {
    setLanguage(language);
    const { app } = await openToday({ texts });
    await fireEvent.press(row('Süpürme'));
    await press(texts.swap.action);
    await seeTitle(texts.swap.title);
    const wednesday = language === 'tr' ? '30 Aralık Çarşamba' : 'Wednesday, December 30';
    await press(`Banyo, ${wednesday}, ${texts.task.difficulty.hard}`.toLowerCase().replace('banyo', 'Banyo'));
    await see(texts.swap.summary);
    const today = language === 'tr' ? 'bugün' : 'today';
    expect(
      screen.getByLabelText(
        `${fill(texts.swap.other, { name: 'Can' })}: Süpürme, ${today}, ${texts.task.difficulty.medium.toLowerCase()}`,
      ),
    ).toBeTruthy();
    expect(shown(texts.swap.once)).toBe(true);
    expect(shown(fill(texts.swap.left.other, { count: 2 }))).toBe(true);
    expect(bodies('open_swap')).toEqual([]);

    await press(texts.swap.send);
    await see(texts.swap.sent);
    expect(app.getPathname()).toBe('/today');
    expect(bodies('open_swap')).toEqual([
      expect.objectContaining({
        p_my_task_id: 'gorev-1',
        p_my_day: '2026-12-26',
        p_my_difficulty: 'medium',
        p_their_task_id: 'gorev-2',
        p_their_day: '2026-12-30',
        p_their_difficulty: 'hard',
      }),
    ]);
    expect(shown(texts.swap.pending)).toBe(true);
  });

  test('H33.2: karşı listede yalnızca uygun işler; yoksa boş durum', async () => {
    await openToday({
      tasks: [
        ...TASKS,
        { title: 'Ampul', assignee: CAN, repeat: 'as_needed' },
        { title: 'Kira', assignee: CAN, repeat: 'weekly', weekday: 5, state: { status: 'overdue', due_on: '2026-12-25' } },
      ],
    });
    await fireEvent.press(row('Süpürme'));
    await press(tr.swap.action);
    await seeTitle(tr.swap.title);
    expect(row('Banyo')).toBeTruthy();
    for (const title of ['Ampul', 'Kira', 'Çöp']) expect(row(title)).toBeUndefined();
    task(theirs).deleted = true;
    await news();
    await see(tr.swap.empty.title);
  });

  test.each<[string, string, () => void]>([
    ['Çöp', tr.swap.reason.together, () => {}],
    ['Süpürme', tr.swap.reason.pending, () => void adaAsks()],
    ['Süpürme', tr.swap.reason.swapped, () => void (task(mine).swapped = { day: '2026-12-26', to: ADA })],
    ['Süpürme', tr.swap.reason.unknown, () => void (server.knowsSwaps = false)],
    [
      'Süpürme',
      tr.error.swapLimit,
      () => [1, 2].forEach(() => server.closeSwap(adaAsks(), 'withdrawn')),
    ],
    [
      'Süpürme',
      tr.swap.reason.overdue,
      () => void (task(mine).state = { status: 'overdue', due_on: '2026-12-25' }),
    ],
  ])('panelde kapalı: %s, %s', async (title, reason, before) => {
    await openToday({ before });
    await fireEvent.press(row(title));
    expect(button(tr.swap.action)).toBeDisabled();
    expect(button(tr.swap.action).props.accessibilityHint).toBe(reason);
    expect(shown(reason)).toBe(true);
  });

  test('diğer kişinin işinde seçenek yoktur', async () => {
    await openToday({ tasks: [{ title: 'Bulaşık', assignee: CAN }] });
    await fireEvent.press(row('Bulaşık'));
    expect(screen.queryByRole('button', { name: tr.swap.action })).toBeNull();
  });

  const openSummary = async () => {
    await fireEvent.press(row('Süpürme'));
    await press(tr.swap.action);
    await seeTitle(tr.swap.title);
    await fireEvent.press(row('Banyo'));
    await see(tr.swap.summary);
  };

  test('H34.6: yanıtı kaybolan istek aynı kimlikle yinelenir, ikinci hak gitmez', async () => {
    await openToday();
    await openSummary();
    server.lostReplies.add('open_swap');
    await press(tr.swap.send);
    await see(tr.error.offline);
    server.lostReplies.clear();
    await press(tr.swap.send);
    await see(tr.swap.sent);
    const [first, second] = bodies('open_swap');
    expect(second).toEqual(first);
    expect(server.swaps).toHaveLength(1);
  });

  test('E17: hak öbür telefonda bitmiş; gönderme kapanır', async () => {
    await openToday();
    await openSummary();
    live.drop();
    [1, 2].forEach(() => server.closeSwap(adaAsks(), 'withdrawn'));
    await press(tr.swap.send);
    await see(tr.error.swapLimit);
    expect(button(tr.swap.send)).toBeDisabled();
    expect(shown(tr.swap.leftHint)).toBe(false);
  });

  test('E18: karşı iş değişmişse panel kapanır, kendi iş değişmişse ekran kapanır', async () => {
    const { app } = await openToday();
    await openSummary();
    live.drop();
    task(theirs).difficulty = 'easy';
    await press(tr.swap.send);
    await see(tr.error.swapChanged);
    expect(shown(tr.swap.summary)).toBe(false);
    expect(app.getPathname()).toBe('/swap');

    await fireEvent.press(row('Banyo'));
    await see(tr.swap.summary);
    task(mine).assignee = null;
    await press(tr.swap.send);
    await waitFor(() => expect(app.getPathname()).toBe('/today'));
    await see(tr.error.swapChanged);
  });

  test('özet açıkken eş ayrılınca adı durur', async () => {
    await openToday();
    await openSummary();
    server.leave(CAN);
    live.announce([ADA], 'household_changed');
    await wait(500);
    expect(shown(fill(tr.swap.other, { name: 'Can' }))).toBe(true);
    await press(tr.swap.send);
    await see(tr.error.memberLeft);
  });

  test('E14: diğer kişi ayrılmış; hata "Bugün"de', async () => {
    const { app } = await openToday();
    await openSummary();
    live.drop();
    server.leave(CAN);
    await press(tr.swap.send);
    await see(tr.error.memberLeft);
    expect(app.getPathname()).toBe('/today');
  });
});

describe('görev formu', () => {
  test('gönderilince sonuç kartta yazar, formdakiler kalır', async () => {
    const { app } = await openToday();
    await openForm('Süpürme');
    await fireEvent.changeText(screen.getByLabelText(tr.field.taskTitle.label), 'Süpürge');
    await press(tr.swap.action);
    await seeTitle(tr.swap.title);
    await fireEvent.press(row('Banyo'));
    await press(tr.swap.send);
    await see(tr.swap.sent);
    expect(app.getPathname()).toBe('/task-form');
    expect(screen.getByLabelText(tr.field.taskTitle.label).props.value).toBe('Süpürge');
    expect(shown(tr.swap.form.pendingHint)).toBe(true);
    expect(button(tr.swap.action)).toBeDisabled();
  });

  test.each(['accepted', 'declined'] as const)(
    '#136: "İstek gönderildi" istek kapanınca kalkar: %s',
    async (state) => {
      await openToday();
      await openForm('Süpürme');
      await press(tr.swap.action);
      await seeTitle(tr.swap.title);
      await fireEvent.press(row('Banyo'));
      await press(tr.swap.send);
      await see(tr.swap.sent);
      await news();
      expect(shown(tr.swap.sent)).toBe(true);
      server.closeSwap(server.swaps[0], state);
      await news();
      expect(shown(tr.swap.sent)).toBe(false);
      const now = state === 'accepted' ? fill(tr.swap.form.theirs, { name: 'Can' }) : tr.swap.form.body;
      expect(shown(now)).toBe(true);
    },
  );

  test('kaydedilmemiş değişiklik varken kapalıdır', async () => {
    await openToday();
    await openForm('Süpürme');
    expect(button(tr.swap.action)).toBeEnabled();
    await fireEvent.press(screen.getByRole('radio', { name: tr.task.difficulty.hard }));
    expect(button(tr.swap.action)).toBeDisabled();
    expect(shown(tr.swap.reason.unsaved)).toBe(true);
  });

  test('H35: takaslı seferde kalıcı sorumlu seçili kalır ve gönderilir', async () => {
    await openToday({ before: () => server.closeSwap(canAsks(), 'accepted') });
    await openForm('Süpürme');
    expect(shown(fill(tr.swap.form.theirs, { name: 'Can' }))).toBe(true);
    expect(shown(tr.swap.form.returns)).toBe(true);
    expect(screen.getByRole('radio', { name: tr.task.assignee.me })).toBeChecked();
    await press(tr.taskForm.save);
    await wait(300);
    expect(bodies('update_task')[0].p_assignee_member_id).toBe(server.memberId(ADA));
  });

  test('diğer kişinin işinde kart yoktur', async () => {
    await openToday();
    await openForm('Banyo');
    expect(shown(tr.swap.form.title)).toBe(false);
  });
});

describe('karşılama kartı', () => {
  test('H34.1, H34.3: kabulde sorumlular yerinde değişir, sonuç kartta bir kez yazar', async () => {
    await openToday({ before: () => void canAsks() });
    expect(shown(tr.swap.request)).toBe(true);
    expect(screen.getByLabelText(`${tr.swap.you}: Banyo, 30 aralık çarşamba, zor`)).toBeTruthy();
    expect(shown(fill(tr.swap.lastDay, { date: 'bugün' }))).toBe(true);
    await answer(tr.swap.accept, 'Banyo', 'Süpürme');
    await see(tr.swap.accepted);
    expect(said(tr.swap.accepted)).toBe(1);
    expect(screen.queryAllByTestId('swap-pair')).toHaveLength(1);
    expect(row('Süpürme').props.accessibilityLabel).toBe('Süpürme, Can (takas)');
    expect(bar()).toBeNull();
  });

  test('ret: görevler aynı kalır, ikili kalkar', async () => {
    await openToday({ before: () => void canAsks() });
    await answer(tr.swap.decline, 'Banyo', 'Süpürme');
    await see(tr.swap.declined);
    expect(screen.queryAllByTestId('swap-pair')).toHaveLength(0);
    expect(row('Süpürme').props.accessibilityLabel).toBe('Süpürme, Sen');
  });

  test.each(['withdrawn', 'dropped'] as const)('yanıtlanmadan kapanan istek: %s', async (state) => {
    await openToday({ before: () => void canAsks() });
    server.closeSwap(server.swaps[0], state);
    await news();
    await see(tr.swap.closed);
  });

  test.each(['accepted', 'declined'] as const)('öbür telefondan verilen yanıt: %s', async (state) => {
    await openToday({ before: () => void canAsks() });
    server.closeSwap(server.swaps[0], state);
    await news();
    await see(tr.swap[state]);
    expect(shown(tr.swap.closed)).toBe(false);
  });

  test('yanıtı kaybolan kabul: önce E8, liste yenilenince "Takas tamam"', async () => {
    await openToday({ before: () => void canAsks() });
    live.drop();
    server.lostReplies.add('accept_swap');
    await answer(tr.swap.accept, 'Banyo', 'Süpürme');
    await waitFor(() => expect(screen.getAllByText(tr.error.offline)).toHaveLength(1));
    expect(button(fill(tr.swap.buttonLabel, { action: tr.swap.accept, mine: 'Banyo', theirs: 'Süpürme' }))).toBeEnabled();
    server.lostReplies.clear();
    await answer(tr.swap.accept, 'Banyo', 'Süpürme');
    await see(tr.swap.accepted);
    expect(server.swaps[0].state).toBe('accepted');
  });

  test('E18: yanıtlarken kapanmış', async () => {
    await openToday({ before: () => void canAsks() });
    live.drop();
    server.closeSwap(server.swaps[0], 'withdrawn');
    await answer(tr.swap.accept, 'Banyo', 'Süpürme');
    await see(tr.error.swapChanged);
    await wait(300);
    expect(shown(tr.error.swapChanged)).toBe(true);
  });

  test('kişinin isteği sürerken gelen haber kartı değiştirmez', async () => {
    await openToday({ before: () => void canAsks() });
    server.delays.set('accept_swap', 2_000);
    await answer(tr.swap.accept, 'Banyo', 'Süpürme');
    server.closeSwap(server.swaps[0], 'withdrawn');
    await news();
    expect(shown(tr.swap.closed)).toBe(false);
    expect(button(tr.swap.accepting)).toBeBusy();
    await wait(2_000);
    await see(tr.error.swapChanged);
  });

  test('H33.8: oyun açıkken puan yazar', async () => {
    await openToday({ game: true, before: () => void canAsks() });
    expect(screen.getByLabelText(`${tr.swap.you}: Banyo, 30 aralık çarşamba, zor, 20 puan`)).toBeTruthy();
  });
});

describe('satırlar kaymaz', () => {
  describe('"İstek gönderildi" kutusu (#136)', () => {
    /** Ada isteği "Bugün"den gönderir ve ekranda kalır. */
    const send = async (fontScale = 1) => {
      await act(async () =>
        Dimensions.set({ window: { width: 375, height: 667, scale: 2, fontScale } } as never),
      );
      await openToday();
      await fireEvent.press(row('Süpürme'));
      await press(tr.swap.action);
      await seeTitle(tr.swap.title);
      await fireEvent.press(row('Banyo'));
      await press(tr.swap.send);
      await see(tr.swap.sent);
      await wait(1_000);
      await layout('notice-place', 80);
      await touch();
    };
    const place = () => screen.queryByTestId('notice-place');

    test.each(['accepted', 'declined', 'dropped'] as const)(
      'istek kapanınca kalkar, yeri liste yeniden kurulana kadar durur: %s',
      async (state) => {
        await send();
        await news();
        expect(shown(tr.swap.sent)).toBe(true);
        server.closeSwap(server.swaps[0], state);
        await news();
        expect(shown(tr.swap.sent)).toBe(false);
        expect(styleOf('notice-place').minHeight).toBe(80);
        await pull();
        expect(place()).toBeNull();
      },
    );

    test('geri çekince de', async () => {
      await send();
      await answer(tr.swap.withdraw, 'Banyo', 'Süpürme');
      await see(tr.swap.withdrawn);
      expect(shown(tr.swap.sent)).toBe(false);
      expect(styleOf('notice-place').minHeight).toBe(80);
    });

    // Ekranın üst boşluğu 24, kutu 80: 104 kaydırılınca kutu ekranın üstünde kalır.
    test.each([
      ['görünüyorsa yeri bırakılır', 0, null],
      ['ucu görünüyorsa yeri bırakılır', 103, null],
      ['ekranın üstünde kaldıysa yeri durur', 104, 80],
    ])('#142: çok büyük yazıda kutu %s', async (_name, scrolledBy, height) => {
      await send(3.1);
      const [view] = screen.container.queryAll(({ type }) => type === 'RCTScrollView');
      await fireEvent.scroll(view, { nativeEvent: { contentOffset: { x: 0, y: scrolledBy } } });
      server.closeSwap(server.swaps[0], 'declined');
      await news();
      expect(shown(tr.swap.sent)).toBe(false);
      expect(place() && styleOf('notice-place').minHeight).toBe(height);
      await pull();
      expect(place()).toBeNull();
    });

    test('uygulama arkadayken yanıtlandıysa kutuda sonuç yazar', async () => {
      await send();
      await appState('background');
      server.closeSwap(server.swaps[0], 'accepted');
      await appState('active');
      await wait(1_000);
      expect(shown(tr.swap.sent)).toBe(false);
      expect(within(place()!).getByText(tr.swap.accepted)).toBeTruthy();
      expect(bar()).toBeNull();
    });
  });

  test('ekran açıkken gelen istek çubukla haber verilir; "Göster" kartı getirir', async () => {
    await openToday();
    await arriveWhileOpen();
    expect(cards()).toBe(0);
    expect(within(bar()!).getByText(tr.swap.arrived)).toBeTruthy();
    expect(said(tr.swap.arrived)).toBe(1);
    await press(tr.swap.show);
    expect(cards()).toBe(1);
    expect(bar()).toBeNull();
  });

  test('kişi dokunmadıysa istek ilk güncel veriyle kart olur, dokunduysa çubuk', async () => {
    await openToday();
    for (const touches of [false, true]) {
      if (server.swaps.length) server.closeSwap(server.swaps[0], 'dropped');
      await news();
      await appState('background');
      await wait(200);
      canAsks();
      server.delays.set('get_tasks', 500);
      await appState('active');
      if (touches) await touch();
      await wait(2_000);
      server.delays.clear();
      expect([cards(), bar() !== null]).toEqual(touches ? [0, true] : [1, false]);
    }
  });

  test('hafta şeridi yalnızca liste yeniden kurulunca yer değiştirir', async () => {
    await openToday({ game: true });
    const strip = tr.week.title;
    const section = tr.today.section.due;
    expect(order(section, strip)).toEqual([strip, section]);
    await arriveWhileOpen();
    expect(order(section, strip)).toEqual([strip, section]);
    await press(tr.swap.show);
    expect(order(section, strip)).toEqual([section, strip]);
    server.closeSwap(server.swaps[0], 'withdrawn');
    await news();
    expect(order(section, strip)).toEqual([section, strip]);
    await pull();
    expect(order(section, strip)).toEqual([strip, section]);
  });

  test('kapanan karşılama kartı yüksekliğini korur, liste yeniden kurulunca kalkar', async () => {
    await openToday({ before: () => void canAsks() });
    await layout('swap-card', 320);
    await answer(tr.swap.decline, 'Banyo', 'Süpürme');
    await see(tr.swap.declined);
    await layout('swap-card', 320);
    expect(styleOf('swap-card').minHeight).toBe(320);
    await pull();
    expect(cards()).toBe(0);
  });

  test('gönderenin kartı geri çekilince yüksekliğini korur, liste yeniden kurulunca kalkar', async () => {
    await openToday({ before: () => void adaAsks() });
    await layout('swap-card', 280);
    await answer(tr.swap.withdraw, 'Banyo', 'Süpürme');
    await see(tr.swap.withdrawn);
    expect(said(tr.swap.withdrawn)).toBe(1);
    expect(shown(tr.swap.form.title)).toBe(true);
    expect(styleOf('swap-card').minHeight).toBe(280);
    await pull();
    expect(cards()).toBe(0);
  });

  test('gönderenin kartı reddedilince de yüksekliğini korur', async () => {
    await openToday({ before: () => void adaAsks() });
    await touch();
    await layout('swap-card', 280);
    server.closeSwap(server.swaps[0], 'declined');
    await news();
    expect(within(screen.getByTestId('swap-card')).getByText(tr.swap.failed)).toBeTruthy();
    expect(styleOf('swap-card').minHeight).toBe(280);
    await pull();
    expect(cards()).toBe(0);
  });

  test('çubuk kapansa da dipteki boşluk liste yeniden kurulana kadar kalır', async () => {
    await openToday();
    const space = () => {
      const [view] = screen.container.queryAll(({ type }) => type === 'RCTScrollView');
      return StyleSheet.flatten(view.props.contentContainerStyle).paddingBottom;
    };
    const empty = space();
    const swap = await arriveWhileOpen();
    await layout('news-bar', 52);
    expect(space()).toBe(empty + 60);
    server.closeSwap(swap, 'withdrawn');
    await news();
    expect(bar()).toBeNull();
    expect(space()).toBe(empty + 60);
    await pull();
    expect(space()).toBe(empty);
  });

  test('iş adı değişince: sığıyorsa yerinde, kartı uzatacaksa liste yeniden kurulunca', async () => {
    await openToday({ before: () => void canAsks() });
    await touch();
    const title = () => within(screen.getByTestId('swap-pair')).queryByText(task(theirs).title);
    await layout('swap-pair-place', 100);
    task(theirs).title = 'Banyo ve lavabo';
    await news();
    expect(title()).toBeNull();
    await layout('swap-pair-trial', 100);
    expect(title()).toBeTruthy();
    task(theirs).title = 'Banyo, lavabo, ayna ve yerler';
    await news();
    await layout('swap-pair-trial', 122);
    expect(title()).toBeNull();
    await pull();
    expect(title()).toBeTruthy();
  });

  test('ekran açıkken oyun açılınca puan karta liste yeniden kurulunca gelir', async () => {
    const { home } = await openToday({ before: () => void canAsks() });
    await touch();
    server.setGame(home.id, true);
    await news();
    expect(shown('Zor')).toBe(true);
    await pull();
    expect(shown('Zor, 20 puan')).toBe(true);
  });

  test('yanıt hatasının yeri kartta baştan ayrılır', async () => {
    await openToday({ before: () => void canAsks() });
    for (const error of [tr.error.offline, tr.error.unexpected]) {
      expect(screen.getAllByText(error, hidden)).toHaveLength(1);
      expect(screen.queryByText(error)).toBeNull();
    }
  });

  test('çubuğun yalnızca düğmesi çalışır', async () => {
    await openToday();
    await arriveWhileOpen();
    expect(bar()!.props.onStartShouldSetResponder()).toBe(true);
    await fireEvent.press(screen.getByText(tr.swap.arrived));
    expect(cards()).toBe(0);
    expect(bar()).not.toBeNull();
  });

  test('ekran açıkken eş ayrılınca: kart kapanır, davet sonra gelir, sonuç çıkmaz', async () => {
    await openToday({ before: () => void [canAsks(), server.addSwap(ADA, task(mine), task(theirs))] });
    await touch();
    server.leave(CAN);
    live.announce([ADA], 'household_changed');
    await wait(500);
    expect(screen.getAllByText(tr.swap.closed)).toHaveLength(2);
    expect(shown(tr.today.invite.title)).toBe(false);
    expect(bar()).toBeNull();
    await pull();
    expect(shown(tr.today.invite.title)).toBe(true);
    expect(cards()).toBe(0);
    for (const text of [tr.swap.failed, tr.swap.accepted]) expect(shown(text)).toBe(false);
  });

  test('kabul edilmiş takas eş ayrılınca kalkarsa açık kartta "Bu istek kapandı" yazar', async () => {
    await openToday({ before: () => void adaAsks() });
    await touch();
    server.closeSwap(server.swaps[0], 'accepted');
    await news();
    expect(within(bar()!).getByText(tr.swap.accepted)).toBeTruthy();
    server.leave(CAN);
    live.announce([ADA], 'household_changed');
    await wait(500);
    expect(within(screen.getByTestId('swap-card')).getByText(tr.swap.closed)).toBeTruthy();
    expect(bar()).toBeNull();
    expect(row('Süpürme').props.accessibilityLabel).toBe('Süpürme, Sen');
  });

  test('"(takas)" satırı uzatacaksa liste yeniden kurulunca gelir', async () => {
    await openToday({ tasks: [TASKS[0], TASKS[1]] });
    await touch();
    const swap = canAsks();
    const swapped = fill(tr.task.assignee.swapped, { who: 'Can' });
    await layout('row-details', 20);
    server.closeSwap(swap, 'accepted');
    await news();
    expect(shown('Can')).toBe(true);
    await layout('row-swap-trial', 40);
    expect(shown(swapped)).toBe(false);
    await layout('row-swap-trial', 20);
    expect(shown(swapped)).toBe(true);
    server.tasks[0].swapped = undefined;
    await news();
    server.tasks[0].swapped = { day: '2026-12-26', to: CAN };
    await pull();
    expect(shown(swapped)).toBe(true);
  });
});

describe('büyük yazı ve dar telefon (#136)', () => {
  const resize = (fontScale: number, width = 320) =>
    act(async () => Dimensions.set({ window: { width, height: 568, scale: 2, fontScale } } as never));
  const flat = ({ props }: { props: { style?: object } }) => StyleSheet.flatten(props.style) as Record<string, unknown>;

  test('çubuk: çok satırda dikey boşluk var, tek satırda yükseklik aynı', async () => {
    await resize(1, 375);
    await openToday();
    await arriveWhileOpen();
    const text = flat(within(bar()!).getByText(tr.swap.arrived)) as { paddingVertical: number; lineHeight: number };
    expect(text.paddingVertical).toBe(8);
    expect(text.lineHeight + 2 * text.paddingVertical).toBeLessThanOrEqual(44);
    expect(flat(bar()!)).toMatchObject({ minHeight: 52 });
    expect(flat(bar()!).paddingVertical).toBeUndefined();
  });

  test('çubuk: en büyük yazıda yüksekliği sınırlıdır, metin kayar, düğme dışarıda kalır', async () => {
    setLanguage('en');
    await resize(3.1);
    await openToday({ texts: en, before: () => void adaAsks() });
    await fireEvent(screen.getByRole('header', { name: en.tab.today }), 'touchStart');
    server.closeSwap(server.swaps[0], 'accepted');
    await news();
    expect(flat(bar()!)).toMatchObject({ maxHeight: '50%', paddingVertical: 8 });
    // Yüzde, güvenli alanın altından başlayan kapsayıcıya göredir.
    expect(flat(bar()!.parent!)).toMatchObject({ position: 'absolute', top: expect.any(Number), bottom: 8 });
    const [scroll] = bar()!.queryAll(({ type }) => type === 'RCTScrollView');
    const text = within(scroll).getByText(en.swap.accepted);
    expect(text.props.numberOfLines).toBeUndefined();
    expect(within(scroll).queryByRole('button')).toBeNull();
    expect(within(bar()!).getByRole('button', { name: en.swap.ok })).toBeTruthy();
  });

  test.each([
    ['gelen istek', canAsks],
    ['gönderilen istek', adaAsks],
  ])('kart: kabul cümlesinin yeri açıkken de ayrılır (%s)', async (_name, ask) => {
    await openToday({ before: () => void ask() });
    const card = within(screen.getByTestId('swap-card'));
    expect(card.queryByText(tr.swap.accepted)).toBeNull();
    const layer = card.getByText(tr.swap.accepted, hidden).parent!;
    expect(flat(layer)).toMatchObject({ width: '100%', flexShrink: 0, opacity: 0 });
    // Düğmelerle yan yanadır: yükseklik ikisinden uzun olanınkidir.
    expect(flat(layer.parent!).flexDirection).toBe('row');
    const action = ask === canAsks ? tr.swap.accept : tr.swap.withdraw;
    expect(within(layer.parent as typeof layer).getByText(action)).toBeTruthy();
  });

  test.each<[string, typeof tr]>([
    ['tr', tr],
    ['en', en],
  ])('kart: düğmelerde kelime bölünmez (%s)', async (language, texts) => {
    setLanguage(language);
    await resize(3.1);
    await openToday({ texts, before: () => void [canAsks(), adaAsks()] });
    // 320'den ekranın, kartın ve düğmenin iki yanındaki boşluk ve kenarlıklar çıkar.
    const room = 320 - 2 * 24 - 2 * 17 - 2 * 25;
    for (const label of [texts.swap.accept, texts.swap.decline, texts.swap.withdraw]) {
      const scale = screen.getByText(label).props.maxFontSizeMultiplier;
      const widest = Math.max(...label.split(' ').map((word) => textWidth(word, 16)));
      expect(widest * scale).toBeLessThanOrEqual(room + 0.01);
    }
  });

  test.each<[string, typeof tr]>([
    ['tr', tr],
    ['en', en],
  ])('form: takas düğmesinde kelime bölünmez (%s)', async (language, texts) => {
    setLanguage(language);
    await resize(3.1);
    await openToday({ texts });
    await pressTab(texts.tab.tasks);
    await fireEvent.press(row('Süpürme'));
    await seeTitle(texts.taskForm.editTitle);
    const label = within(button(texts.swap.action)).getByText(texts.swap.action);
    const widest = Math.max(...texts.swap.action.split(' ').map((word) => textWidth(word, 16)));
    expect(widest * label.props.maxFontSizeMultiplier).toBeLessThanOrEqual(188.01);
  });
});

describe('gönderen', () => {
  test('sonuç ekran açıkken çubukta, kartta da yazar; bir kez duyurulur ve görüldü sayılır', async () => {
    await openToday({ before: () => void adaAsks() });
    await touch();
    server.closeSwap(server.swaps[0], 'accepted');
    await news();
    expect(within(bar()!).getByText(tr.swap.accepted)).toBeTruthy();
    expect(within(screen.getByTestId('swap-card')).getByText(tr.swap.accepted)).toBeTruthy();
    expect(said(tr.swap.accepted)).toBe(1);
    expect(bodies('dismiss_swap_result')).toEqual([{ p_swap_id: 'takas-1' }]);
    await wait(500);
    expect(bar()).not.toBeNull();
    await press(tr.swap.ok);
    expect(bar()).toBeNull();
  });

  test.each(['declined', 'dropped'] as const)('H34.4: %s ayırt edilmez, neden yazmaz', async (state) => {
    await openToday({ before: () => void adaAsks() });
    await touch();
    server.closeSwap(server.swaps[0], state);
    await news();
    expect(screen.getAllByText(tr.swap.failed)).toHaveLength(2);
  });

  test('çubuk açıkken gelen aynı sonuç da görülmüş sayılır, farklı sonuç sırasını bekler', async () => {
    await openToday({
      tasks: [...TASKS, { title: 'Ütü', assignee: ADA }, { title: 'Cam', assignee: CAN }],
      before: () => void [adaAsks(), server.addSwap(ADA, task(3), task(4)), server.addSwap(ADA, task(3), task(4))],
    });
    const dismissed = () => bodies('dismiss_swap_result').map(({ p_swap_id: id }) => id);
    await touch();
    server.swaps[0].state = 'declined';
    await news();
    server.swaps[1].state = 'declined';
    server.swaps[2].state = 'accepted';
    await news();
    expect(dismissed()).toEqual(['takas-1', 'takas-2']);
    expect(said(tr.swap.failed)).toBe(1);
    await press(tr.swap.ok);
    await news();
    expect(within(bar()!).getByText(tr.swap.accepted)).toBeTruthy();
    expect(dismissed()).toEqual(['takas-1', 'takas-2', 'takas-3']);
    await press(tr.swap.ok);
    await news();
    expect(bar()).toBeNull();
  });

  test('"Bugün" kapalıyken gelen sonuç açılışta üstteki kutuda, bir kez', async () => {
    await openToday({ before: () => server.closeSwap(adaAsks(), 'declined') });
    expect(shown(tr.swap.failed)).toBe(true);
    expect(bar()).toBeNull();
    await pressTab(tr.tab.tasks);
    await pressTab(tr.tab.today);
    await wait(300);
    expect(shown(tr.swap.failed)).toBe(false);
    expect(bodies('dismiss_swap_result')).toHaveLength(1);
  });

  test('sonuç geç gelir ve kişi dokunmuşsa kutuda değil çubukta çıkar', async () => {
    await openToday({ before: () => void adaAsks() });
    await appState('background');
    await wait(200);
    server.closeSwap(server.swaps[0], 'accepted');
    server.delays.set('get_tasks', 500);
    await appState('active');
    await touch();
    await wait(2_000);
    expect(within(bar()!).getByText(tr.swap.accepted)).toBeTruthy();
  });

  test('görüldüğü yazılamasa da yinelenmez', async () => {
    server.failures.set('dismiss_swap_result', { status: 500, body: {} });
    await openToday({ before: () => server.closeSwap(adaAsks(), 'accepted') });
    expect(shown(tr.swap.accepted)).toBe(true);
    await pressTab(tr.tab.tasks);
    await pressTab(tr.tab.today);
    await wait(300);
    expect(shown(tr.swap.accepted)).toBe(false);
  });

  test('geri çekerken E18: kartta E18, çubukta kabul', async () => {
    await openToday({ before: () => void adaAsks() });
    await touch();
    server.delays.set('withdraw_swap', 1_000);
    await answer(tr.swap.withdraw, 'Banyo', 'Süpürme');
    server.closeSwap(server.swaps[0], 'accepted');
    await news();
    expect(bar()).toBeNull();
    await wait(1_500);
    expect(within(screen.getByTestId('swap-card')).getByText(tr.error.swapChanged)).toBeTruthy();
    expect(within(bar()!).getByText(tr.swap.accepted)).toBeTruthy();
  });

  test('geri çekmede E8 düğmenin üstünde, aynı düğme yineler', async () => {
    await openToday({ before: () => void adaAsks() });
    live.drop();
    server.lostReplies.add('withdraw_swap');
    await answer(tr.swap.withdraw, 'Banyo', 'Süpürme');
    await see(tr.error.offline);
    server.lostReplies.clear();
    await answer(tr.swap.withdraw, 'Banyo', 'Süpürme');
    await see(tr.swap.withdrawn);
  });

  test('karttaki hata liste yeniden kurulunca kalkar', async () => {
    await openToday({ before: () => void adaAsks() });
    server.failures.set('withdraw_swap', { status: 500, body: {} });
    await answer(tr.swap.withdraw, 'Banyo', 'Süpürme');
    await see(tr.error.unexpected);
    await pull();
    expect(shown(tr.swap.pending)).toBe(true);
    expect(shown(tr.error.unexpected)).toBe(false);
  });
});

test('başka sekmedeyken "Bugün"de nokta; yalnızca gelen istekte', async () => {
  await openToday({ before: () => void adaAsks() });
  await pressTab(tr.tab.tasks);
  expect(screen.queryByTestId('swap-dot', hidden)).toBeNull();
  server.closeSwap(server.swaps[0], 'withdrawn');
  const swap = canAsks();
  await news();
  const marked = fill(tr.swap.tabLabel, { tab: tr.tab.today });
  expect(screen.getByRole('tab', { name: marked })).toBeTruthy();
  expect(screen.getByTestId('swap-dot', hidden)).toBeTruthy();
  server.closeSwap(swap, 'dropped');
  await news();
  expect(screen.queryByTestId('swap-dot', hidden)).toBeNull();
});

test('H35.1: takaslı iş "Bugün"de ve "Görevler"de yeni sorumlusuyla; bitince işaret kalkar', async () => {
  await openToday({ before: () => server.closeSwap(adaAsks(), 'accepted') });
  expect(row('Süpürme').props.accessibilityLabel).toBe('Süpürme, Can (takas)');
  await pressTab(tr.tab.tasks);
  expect(row('Banyo').props.accessibilityLabel).toContain('Sen (takas)');
  await pressTab(tr.tab.today);
  await wait(300);
  await fireEvent.press(
    screen.getByRole('checkbox', { name: fill(tr.task.completeLabel, { task: 'Süpürme' }) }),
  );
  await see(tr.task.done.me);
  expect(screen.queryByText('Can (takas)')).toBeNull();
});

test.each([1, 2])('ikili büyük yazıda alt alta iner (%s kat)', async (fontScale) => {
  Dimensions.set({ window: { ...originalWindow, width: 375, fontScale } });
  await openToday({ before: () => void canAsks() });
  expect(styleOf('swap-pair').flexDirection).toBe(fontScale > 1 ? undefined : 'row');
});
