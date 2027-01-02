import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';
import { renderRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, AppState } from 'react-native';

import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { live } from '@/testing/fake-socket';
import { fakeFetch, server, storeSession } from '@/testing/fake-supabase';

jest.mock('expo-localization', () => ({ useLocales: jest.fn(), useCalendars: () => [] }));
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

const ADA = 'user-1';
const CAN = 'user-2';
const EX = 'user-3';
const NOV = '2026-11-10';
const DEC = '2026-12-10';
const OFFLINE_BODY = { status: 500, body: { message: 'ham' } };

const tl = (amount: string) => `${amount}\u00a0TL`;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const shown = (text: string) => screen.queryAllByText(text).length > 0;
const label = (text: string) => screen.queryByLabelText(text) !== null;
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const named = (text: string, name: string) => text.replace('%{name}', name);
const pull = () => {
  const controls = screen.container.queryAll(({ type }) => type === 'RCTRefreshControl');
  return fireEvent(controls.at(-1)!, 'refresh');
};
/** Ekrandaki bütün yazılar, yukarıdan aşağıya */
const texts = () =>
  screen.getAllByText(/./).map(({ props }) => [props.children].flat().join(''));
const positions = (...wanted: string[]) => wanted.map((text) => texts().indexOf(text));
const inOrder = (...wanted: string[]) => {
  const found = positions(...wanted);
  expect(found).not.toContain(-1);
  expect(found).toEqual([...found].sort((a, b) => a - b));
};

const originalFetch = globalThis.fetch;
const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
  jest.spyOn(console, level),
);
const appStateListeners = new Set<(state: string) => void>();
const appState = (state: string) =>
  act(async () => appStateListeners.forEach((run) => run(state)));
const announced = jest
  .spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions')
  .mockImplementation(() => {});

function hold() {
  let release = () => {};
  server.gate = new Promise((resolve) => (release = resolve));
  return () =>
    act(async () => {
      server.gate = null;
      release();
    });
}

beforeEach(() => {
  server.reset();
  setLanguage('tr');
  globalThis.fetch = fakeFetch as typeof fetch;
  logs.forEach((log) => log.mockReset());
  announced.mockClear();
  appStateListeners.clear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListeners.add(listener as (state: string) => void);
    return { remove: () => appStateListeners.delete(listener as (state: string) => void) };
  });
  server.addAccount('ada@example.com', 'sifre-1234', 'Ada');
  server.addAccount('can@example.com', 'sifre-1234', 'Can');
  server.addAccount('eski@example.com', 'sifre-1234', 'Ece');
  storeSession(ADA);
});

afterEach(async () => {
  await cleanup();
  await getSupabase().auth.stopAutoRefresh();
  await jest.advanceTimersByTimeAsync(1_000);
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
  // G.12: toplamlar ve sayılar hiçbir günlüğe yazılmaz.
  const logged = JSON.stringify(logs.flatMap((log) => log.mock.calls.map((call) => call.map(String))));
  for (const secret of ['2.400,50', '240050', '"total"', 'önde']) expect(logged).not.toContain(secret);
});

type Options = {
  game?: boolean;
  members?: string[];
  type?: string;
  expenses?: Parameters<typeof server.addExpense>[1][];
  /** Yapanlar ve adet */
  work?: [people: string[], count: number, on?: string][];
  texts?: typeof tr;
};

/** Her iş ortadır, 10 puan. */
const addWork = (homeId: string, people: string[], count: number, on = DEC) => {
  const task = server.addTask(homeId, { repeat: 'daily', deleted: true });
  return Array.from({ length: count }, () => server.addCompletion(task, people, { on }));
};

/** Ada'nın telefonunda "Giderler"i açar. */
async function openExpenses({
  game = false,
  members = [ADA, CAN],
  type = 'couple',
  expenses = [],
  work = [],
  texts: strings = tr,
}: Options = {}) {
  const home = server.addHousehold(members, { type });
  if (game) server.setGame(home.id, true);
  expenses.forEach((expense) => server.addExpense(home.id, expense));
  work.forEach(([people, count, on]) => addWork(home.id, people, count, on));
  const app = await renderRouter('./app');
  await seeTitle(strings.tab.today);
  await wait(1_000);
  await fireEvent.press(screen.getByRole('tab', { name: strings.tab.expenses }));
  await seeTitle(strings.tab.expenses);
  await wait(50);
  return { app, home };
}

async function openSummary(options: Options = {}) {
  const strings = options.texts ?? tr;
  const opened = await openExpenses(options);
  await press(strings.summary.title);
  await seeTitle(strings.summary.title);
  await wait(50);
  return opened;
}

/** Spec'teki örnek: Ayşe 10, Barış 7, birlikte 5 */
const RACE: Options['work'] = [
  [[ADA], 10],
  [[CAN], 7],
  [[ADA, CAN], 5],
];

describe.each<[string, typeof tr, (amount: string) => string]>([
  ['tr', tr, tl],
  ['en', en, (amount) => tl(amount.replace(/[.,]/g, (char) => (char === '.' ? ',' : '.')))],
])('metinler (%s)', (language, strings, money) => {
  beforeEach(() => setLanguage(language));
  const count = (number: number) =>
    strings.summary.choresCount[number === 1 ? 'one' : 'other'].replace('%{count}', String(number));

  test('H22: kategoriler büyükten küçüğe, eşitse formdaki sırayla; ödeyen yok', async () => {
    await openSummary({
      texts: strings,
      members: [ADA, CAN],
      expenses: [
        { amount: 45000, category: 'transport', payer: CAN },
        { amount: 30050, payer: EX },
        { amount: 45000, category: 'bills' },
        { amount: 120000, payer: ADA },
      ],
    });
    const { category } = strings.expense;
    expect(label(`${strings.expenses.total}, ${money('2.400,50')}`)).toBe(true);
    expect(label(`${category.groceries}, ${money('1.500,50')}`)).toBe(true);
    inOrder(category.groceries, category.bills, category.transport);
    expect(shown(category.other)).toBe(false);
    for (const payer of ['Ada', 'Can', 'Ece', ...Object.values(strings.expense.paidBy)]) {
      expect(screen.queryByText(new RegExp(`(^|\\s)${payer}`))).toBeNull();
    }
    expect(screen.queryByText(/%/)).toBeNull();
  });

  test('H23.9, H23.10: ortak görünümde 0, 1 ve çoğul', async () => {
    const { home } = await openSummary({ texts: strings });
    expect(label(`${strings.summary.chores}, ${strings.summary.noChores}`)).toBe(true);
    expect(label(`${strings.expenses.total}, ${strings.expenses.emptyMonth.title}`)).toBe(true);
    addWork(home.id, [CAN], 1);
    await pull();
    await see(count(1));
    addWork(home.id, [ADA], 1);
    await pull();
    await see(count(2));
    expect(shown(strings.summary.race.title)).toBe(false);
    expect(shown('Ada')).toBe(false);
  });

  test('H23.3-H23.5, H27.1: yarışta adlar, puanlar, sayılar, toplam ve birlikte cümlesi', async () => {
    const points = (number: number) => strings.points.count.other.replace('%{count}', String(number));
    await openSummary({ texts: strings, game: true, work: RACE });
    const { race } = strings.summary;
    expect(label(`${race.title}, ${named(race.leading, 'Ada')}`)).toBe(true);
    expect(label(`${strings.home.youLabel.replace('%{name}', 'Ada')}, ${points(150)}, ${count(15)}`)).toBe(true);
    expect(label(`Can, ${points(120)}, ${count(12)}`)).toBe(true);
    expect(label(`${strings.summary.chores}, ${count(22)}`)).toBe(true);
    inOrder('Ada', 'Can', strings.summary.chores, race.together);
    expect(shown(race.former)).toBe(false);
    expect(shown(race.thanks)).toBe(false);
  });
});

describe('açma ve aylar', () => {
  test('H21.2: bakılan ayla açılır, dönünce özette en son bakılan ay kalır', async () => {
    const { app } = await openExpenses({
      expenses: [{ spent_on: NOV, amount: 5000 }],
      work: [[[ADA], 3, NOV]],
    });
    await press(tr.expenses.previousMonth);
    await press(tr.summary.title);
    await seeTitle(tr.summary.title);
    await wait(50);
    expect(app.getPathname()).toBe('/month-summary');
    expect(screen.queryAllByRole('tab')).toEqual([]);
    expect(shown('Kasım 2026')).toBe(true);
    expect(shown('3 iş')).toBe(true);
    await press(tr.expenses.previousMonth);
    await wait(50);
    expect(shown('Ekim 2026')).toBe(true);
    await press(tr.common.back);
    await seeTitle(tr.tab.expenses);
    expect(app.getPathname()).toBe('/expenses');
    expect(shown('Ekim 2026')).toBe(true);
  });

  test('H21.2: ay sınırları giderlerinkidir; giderler okunamazsa 12 ay geriye gidilir', async () => {
    server.failures.set('get_expenses', OFFLINE_BODY);
    await openSummary();
    for (let i = 0; i < 12; i++) await press(tr.expenses.previousMonth);
    await wait(50);
    expect(shown('Aralık 2025')).toBe(true);
    expect(screen.getByRole('button', { name: tr.expenses.previousMonth })).toBeDisabled();
    await press(tr.expenses.backToThisMonth);
    expect(shown('Aralık 2026')).toBe(true);
    expect(screen.getByRole('button', { name: tr.expenses.nextMonth })).toBeDisabled();
  });

  test('giriş satırı ay yüklenirken yoktur, ay okunamasa da vardır', async () => {
    await openExpenses();
    const release = hold();
    await press(tr.expenses.previousMonth);
    expect(screen.queryByRole('button', { name: tr.summary.title })).toBeNull();
    await release();
    await wait(50);
    expect(screen.getByRole('button', { name: tr.summary.title })).toBeTruthy();
    server.online = false;
    await press(tr.expenses.previousMonth);
    await see(tr.error.offline);
    expect(screen.getByRole('button', { name: tr.summary.title })).toBeTruthy();
  });

  test.each([
    ['ikisi de okunuyor', false],
    ['giderler okunamıyor', true],
  ])('H21.4: ay dönünce bu aya bakan özet ilerler (%s)', async (_name, broken) => {
    await openSummary({ game: true, work: RACE });
    server.today = '2027-01-01';
    if (broken) server.failures.set('get_expenses', OFFLINE_BODY);
    await wait(6 * 3600 * 1000 + 1_000);
    expect(shown('Ocak 2027')).toBe(true);
    expect(shown(tr.summary.noChores)).toBe(true);
    await press(tr.expenses.previousMonth);
    await wait(50);
    expect(shown('Aralık 2026')).toBe(true);
    expect(shown(named(tr.summary.race.finishedAhead, 'Ada'))).toBe(true);
  });

  /** Telefonun saati geri: sunucuda yeni ay başladı, telefonun gün sayacı henüz dolmadı. */
  const newMonthFromPartner = async (homeId: string) => {
    server.today = '2027-01-01';
    addWork(homeId, [CAN], 1, '2027-01-01');
    live.announce([ADA], 'tasks_changed');
    await wait(1_000);
  };

  test('#105: yeni ay biten işlerden öğrenilince giderler de okunur', async () => {
    const { home } = await openSummary({ expenses: [{}] });
    server.addExpense(home.id, { spent_on: '2027-01-01', amount: 4200 });
    const before = server.count('get_expenses');
    await newMonthFromPartner(home.id);
    expect(shown('Ocak 2027')).toBe(true);
    expect(shown('1 iş')).toBe(true);
    expect(label(`${tr.expenses.total}, ${tl('42,00')}`)).toBe(true);
    expect(screen.queryByLabelText(tr.common.loading)).toBeNull();
    expect(server.count('get_expenses')).toBe(before + 1);
  });

  test('#105: giderler okunamıyorsa yeni ayda bir kez denenir', async () => {
    const { home } = await openSummary();
    server.failures.set('get_expenses', OFFLINE_BODY);
    const before = server.count('get_expenses');
    await newMonthFromPartner(home.id);
    await wait(10_000);
    expect(server.count('get_expenses')).toBe(before + 1);
    expect(shown(tr.error.unexpected)).toBe(true);
  });

  test('#105: geçmiş aya bakarken yeni ay öğrenilince giderler okunmaz', async () => {
    const { home } = await openSummary();
    await press(tr.expenses.previousMonth);
    await wait(50);
    const before = server.count('get_expenses');
    await newMonthFromPartner(home.id);
    expect(shown('Kasım 2026')).toBe(true);
    expect(server.count('get_expenses')).toBe(before);
  });

  test('H21.4: geçmiş aya bakan özet yerinde kalır', async () => {
    await openSummary();
    await press(tr.expenses.previousMonth);
    await wait(50);
    server.today = '2027-01-01';
    await wait(6 * 3600 * 1000 + 1_000);
    expect(shown('Kasım 2026')).toBe(true);
  });

  test('H24.5: geç gelen yanıt başka ayı göstermez', async () => {
    await openSummary({
      expenses: [{ spent_on: NOV, amount: 7700 }],
      work: [
        [[ADA], 7, NOV],
        [[ADA], 2, '2026-10-05'],
      ],
    });
    const release = hold();
    await press(tr.expenses.previousMonth);
    expect(shown(tr.summary.noChores)).toBe(false);
    expect(shown(tr.expenses.emptyMonth.title)).toBe(false);
    await press(tr.expenses.previousMonth);
    await release();
    await wait(50);
    expect(shown('Ekim 2026')).toBe(true);
    expect(shown('2 iş')).toBe(true);
    expect(shown('7 iş')).toBe(false);
    expect(shown(tl('77,00'))).toBe(false);
  });

  test('ay değişince ay hemen, bilgiler gelince bir kez okunur', async () => {
    await openSummary({ game: true, expenses: [{ spent_on: NOV }], work: [[[CAN], 2, NOV]] });
    announced.mockClear();
    await press(tr.expenses.previousMonth);
    await wait(50);
    await wait(500);
    expect(announced.mock.calls.map(([text]) => text)).toEqual([
      'Kasım 2026',
      `${tr.expenses.total}: ${tl('100,00')}, Can ayı önde bitirdi`,
    ]);
  });
});

describe('yarış', () => {
  /** Spec'teki örnek: Ada 10 kolay iş ve 2 teşekkür, Can 3 zor iş, bir orta iş birlikte */
  const exampleWork = (homeId: string) => {
    const easy = addWork(homeId, [ADA], 10);
    easy.forEach((item, index) =>
      Object.assign(item, { difficulty: 'easy', thankedBy: index < 2 ? CAN : null }),
    );
    addWork(homeId, [CAN], 3).forEach((item) => Object.assign(item, { difficulty: 'hard' }));
    addWork(homeId, [ADA, CAN], 1);
  };

  test.each([
    ['tr', tr, ['Can, 70 puan, 4 iş', 'Ada, sen, 64 puan, 11 iş']],
    ['en', en, ['Can, 70 points, 4 chores', 'Ada, you, 64 points, 11 chores']],
  ])('H27.1, H28.2: çok puan öndedir, teşekkür cümlesi yazar (%s)', async (language, strings, lanes) => {
    setLanguage(language);
    const { home } = await openSummary({ game: true, texts: strings });
    exampleWork(home.id);
    await pull();
    await see(named(strings.summary.race.leading, 'Can'));
    for (const lane of lanes) expect(label(lane)).toBe(true);
    inOrder('Can', 'Ada', strings.summary.race.together, strings.summary.race.thanks);
  });

  test('H32.8: eşin teşekkürü açık yarışa kendiliğinden gelir', async () => {
    const { home } = await openSummary({ game: true });
    const [item] = addWork(home.id, [ADA], 1);
    live.announce([ADA], 'tasks_changed');
    await see('10 puan');
    item.thankedBy = CAN;
    live.announce([ADA], 'tasks_changed');
    await see('12 puan');
    expect(shown(tr.summary.race.thanks)).toBe(true);
  });

  test('H23.7: eşitlikte berabere yazar, evi kuran üsttedir', async () => {
    await openSummary({ game: true, members: [CAN, ADA], work: [[[ADA, CAN], 1]] });
    expect(shown(tr.summary.race.tied)).toBe(true);
    inOrder('Can', 'Ada');
  });

  test('H23.7: bitmiş ayda berabere bitti yazar', async () => {
    await openSummary({ game: true, work: [[[ADA, CAN], 1, NOV]] });
    await press(tr.expenses.previousMonth);
    await see(tr.summary.race.finishedTied);
  });

  test('H23.8: biri 0 ise olağan yarış; suçlayan söz ve fark yok', async () => {
    await openSummary({ game: true, work: [[[CAN], 4]] });
    expect(shown('Can önde')).toBe(true);
    expect(label('Ada, sen, 0 puan, 0 iş')).toBe(true);
    expect(screen.queryByText(/geride|kaybet|kazan|fark/)).toBeNull();
    expect(shown(tr.summary.race.together)).toBe(false);
  });

  test('H23.6: ayrılanın işi toplamdadır, adı ve sayısı yoktur', async () => {
    await openSummary({ game: true, work: [[[EX], 2], [[ADA, EX], 1]] });
    expect(label(`${tr.summary.chores}, 3 iş`)).toBe(true);
    expect(label('Ada, sen, 10 puan, 1 iş')).toBe(true);
    expect(shown(tr.summary.race.former)).toBe(true);
    expect(shown(tr.summary.race.together)).toBe(false);
    expect(shown('Ece')).toBe(false);
  });

  test('H23.7: bütün işleri ayrılan kişi yaptıysa yalnızca toplam ve cümlesi', async () => {
    await openSummary({ game: true, work: [[[EX], 2]] });
    expect(label(`${tr.summary.chores}, 2 iş`)).toBe(true);
    expect(shown(tr.summary.race.former)).toBe(true);
    expect(shown(tr.summary.race.title)).toBe(false);
    expect(shown('Ada')).toBe(false);
  });

  test('H23.9: toplam 0 ise yarış yazmaz', async () => {
    await openSummary({ game: true });
    expect(shown(tr.summary.noChores)).toBe(true);
    expect(shown(tr.summary.race.title)).toBe(false);
  });

  test('H23.1: birinin katıldığı aydan önce ortak görünüm', async () => {
    server.joinedOn.set(CAN, '2026-12-03');
    await openSummary({ game: true, work: [...RACE!, [[ADA], 3, NOV]] });
    expect(shown(tr.summary.race.title)).toBe(true);
    await press(tr.expenses.previousMonth);
    await see('3 iş');
    expect(shown(tr.summary.race.title)).toBe(false);
    // Yarış ayı elde kalır, dönünce hemen görünür.
    const release = hold();
    await press(tr.expenses.nextMonth);
    expect(shown(tr.summary.race.title)).toBe(true);
    await release();
  });

  test('H21.6, H23.1: tek üyeli evde ortak görünüm, ikinci kişiden söz yok', async () => {
    await openSummary({ game: true, members: [ADA], work: [[[ADA], 3]] });
    expect(shown('3 iş')).toBe(true);
    expect(shown(tr.summary.race.title)).toBe(false);
    expect(shown(tr.settings.game.single)).toBe(false);
  });
});

test('H21.5: ev arkadaşı evinde bölüşme cümlesi bir kez, gider yokken de yazar', async () => {
  await openSummary({ type: 'roommates' });
  expect(screen.getAllByText(tr.expenses.notSplit)).toHaveLength(1);
});

describe('güncel kalma', () => {
  test('H24.1: eşin gideri, işi ve geri alması kendiliğinden görünür, okunmaz', async () => {
    const { home } = await openSummary({ work: [[[ADA], 1]] });
    announced.mockClear();
    server.addExpense(home.id, { amount: 12300, category: 'dining' });
    live.announce([ADA], 'expenses_changed');
    await wait(1_000);
    expect(label(`${tr.expense.category.diningOut}, ${tl('123,00')}`)).toBe(true);
    const [item] = addWork(home.id, [CAN], 1);
    live.announce([ADA], 'tasks_changed');
    await wait(1_000);
    expect(shown('2 iş')).toBe(true);
    item.undone = true;
    live.announce([ADA], 'tasks_changed');
    await wait(1_000);
    expect(shown('1 iş')).toBe(true);
    expect(announced).not.toHaveBeenCalled();
  });

  test('H25.5: ayar kapatılınca kişi sayıları hiçbir aydan gösterilmez', async () => {
    const { home } = await openSummary({ game: true, work: [...RACE!, [[CAN], 2, NOV]] });
    await press(tr.expenses.previousMonth);
    await see(named(tr.summary.race.finishedAhead, 'Can'));
    server.setGame(home.id, false);
    live.announce([ADA], 'household_changed');
    await wait(1_000);
    expect(shown('Can')).toBe(false);
    expect(shown('2 iş')).toBe(true);
    expect(screen.queryByText(/puan/)).toBeNull();
    const release = hold();
    await press(tr.expenses.nextMonth);
    expect(shown('Can')).toBe(false);
    expect(shown(tr.summary.race.title)).toBe(false);
    await release();
    await see('22 iş');
    server.setGame(home.id, true);
    live.announce([ADA], 'household_changed');
    await see(named(tr.summary.race.leading, 'Ada'));
  });

  test('#105: kapatma haberi kaçtıysa eski aydan dönünce kişi sayıları görünmez', async () => {
    const { home } = await openSummary({ game: true, work: [...RACE!, [[CAN], 2, NOV]] });
    expect(shown(tr.summary.race.title)).toBe(true);
    server.setGame(home.id, false);
    await press(tr.expenses.previousMonth);
    await see('2 iş');
    await wait(50);
    const release = hold();
    await press(tr.expenses.nextMonth);
    expect(shown('Aralık 2026')).toBe(true);
    expect(shown('Can')).toBe(false);
    expect(shown(tr.summary.race.title)).toBe(false);
    await release();
    await see('22 iş');
  });

  test('H24.6: eş ayrılınca toplam değişmez, ortak görünüm açılır', async () => {
    await openSummary({ game: true, work: RACE });
    server.leave(CAN);
    live.announce([ADA], 'household_changed');
    await wait(1_000);
    expect(shown('22 iş')).toBe(true);
    expect(shown('Can')).toBe(false);
  });

  test('H24.6: kişi başka eve geçince önceki evin bilgisi kalmaz', async () => {
    await openSummary({ expenses: [{}], work: RACE });
    server.leave(ADA);
    const other = server.addHousehold([ADA]);
    addWork(other.id, [ADA], 4);
    live.announce([ADA], 'household_changed');
    await wait(1_500);
    expect(shown('22 iş')).toBe(false);
    expect(shown(tl('100,00'))).toBe(false);
  });

  test('H24.2: uygulama öne gelince ve aşağı çekilince güncellenir', async () => {
    const { home } = await openSummary();
    await appState('background');
    addWork(home.id, [CAN], 2);
    await appState('active');
    await see('2 iş');
    addWork(home.id, [CAN], 1);
    server.addExpense(home.id);
    await pull();
    await see('3 iş');
    expect(label(`${tr.expenses.total}, ${tl('100,00')}`)).toBe(true);
  });
});

describe('hata ve yüklenme', () => {
  const neverEmpty = () => {
    for (const text of [tr.summary.noChores, tr.expenses.emptyMonth.title, tl('0,00'), '0 iş']) {
      expect(shown(text)).toBe(false);
    }
  };

  test('H24.4: yüklenirken kartların adı ve tek okunan gösterge vardır', async () => {
    await openExpenses();
    const release = hold();
    await press(tr.summary.title);
    await press(tr.expenses.previousMonth);
    expect(shown(tr.expenses.total)).toBe(true);
    expect(shown(tr.summary.chores)).toBe(true);
    expect(screen.getAllByLabelText(tr.common.loading)).toHaveLength(1);
    neverEmpty();
    await release();
    await see(tr.summary.noChores);
  });

  test.each([
    ['get_expenses', 'get_month_chores', '1 iş', tr.expenses.total],
    ['get_month_chores', 'get_expenses', tl('100,00'), tr.summary.chores],
  ])('H24.3: %s okunamazsa öbür bölüm görünür', async (broken, other, visible, title) => {
    server.failures.set(broken, OFFLINE_BODY);
    await openSummary({ expenses: [{}], work: [[[ADA], 1]] });
    expect(shown(visible)).toBe(true);
    expect(shown(title)).toBe(true);
    expect(screen.getAllByText(tr.error.unexpected)).toHaveLength(1);
    expect(shown(tr.summary.notUpdated)).toBe(false);
    neverEmpty();
    const before = server.count(other);
    server.failures.clear();
    await press(tr.common.retry);
    await wait(50);
    expect(shown(tr.error.unexpected)).toBe(false);
    expect(shown('1 iş') && shown(tr.expense.category.groceries)).toBe(true);
    expect(server.count(other)).toBe(before);
  });

  test('ikisi de okunamazsa tek hata kutusu, düğmesi ikisini de okur', async () => {
    await openSummary({ expenses: [{ spent_on: NOV }], work: [[[ADA], 1, NOV]] });
    server.online = false;
    await press(tr.expenses.previousMonth);
    await see(tr.error.offline);
    await wait(50);
    expect(screen.getAllByText(tr.error.offline)).toHaveLength(1);
    expect(shown(tr.expenses.total) || shown(tr.summary.chores)).toBe(false);
    expect(shown('Kasım 2026')).toBe(true);
    neverEmpty();
    server.online = true;
    await press(tr.common.retry);
    await see('1 iş');
    expect(label(`${tr.expenses.total}, ${tl('100,00')}`)).toBe(true);
    expect(shown(tr.error.offline)).toBe(false);
  });

  test('H24.4: bağlantı koparsa bilgi kalır, güncellenemediği yazar', async () => {
    await openSummary({ expenses: [{}], work: [[[ADA], 1]] });
    server.online = false;
    await pull();
    await see(tr.summary.notUpdated);
    expect(shown('1 iş') && shown(tr.expense.category.groceries)).toBe(true);
    expect(shown(tr.error.offline)).toBe(false);
    server.online = true;
    await press(tr.common.retry);
    await waitFor(() => expect(shown(tr.summary.notUpdated)).toBe(false));
  });
});
