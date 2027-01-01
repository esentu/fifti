import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';
import { renderRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, Alert, Dimensions, StyleSheet } from 'react-native';

import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { live } from '@/testing/fake-socket';
import { fakeFetch, server, storeSession } from '@/testing/fake-supabase';
import { lightColors } from '@/theme/colors';

jest.mock('expo-localization', () => ({
  useLocales: jest.fn(),
  useCalendars: () => [{ uses24hourClock: true, timeZone: 'Europe/Berlin' }],
}));
jest.mock('expo-secure-store', () => {
  const { storage: store } = jest.requireActual('@/testing/fake-supabase');
  return {
    getItemAsync: async (key: string) => store.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

const ADA = 'user-1';
const CAN = 'user-2';
/** Sunucunun günü cumartesidir; geçen haftanın pazartesisi */
const LAST_WEEK = '2026-12-14';
const BROKEN = { status: 500, body: {} };

const fill = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce(
    (result, [key, value]) => result.replace(`%{${key}}`, String(value)),
    text,
  );
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const shown = (text: string) => screen.queryByText(text) !== null;
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const bodies = (name: string) =>
  server.requests.filter(({ path }) => path.includes(name)).map(({ body }) => body);
const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
const said = () => say.mock.calls.map(([message]) => message);
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
/** Açılan uyarı penceresinde son düğmeye basar. */
const confirm = () => act(async () => alert.mock.lastCall![2]!.at(-1)!.onPress!());
const pull = async () => {
  const [control] = screen.container.queryAll(({ type }) => type === 'RCTRefreshControl').slice(-1);
  await fireEvent(control, 'refresh');
  await wait(50);
};
const change = async (event: 'tasks_changed' | 'household_changed' = 'tasks_changed') => {
  live.announce([ADA], event);
  await wait(1_000);
};
const setLanguage = (languageCode: string) =>
  jest
    .mocked(useLocales)
    .mockReturnValue([{ languageCode }] as unknown as ReturnType<typeof useLocales>);
const strip = (texts = tr) => button(new RegExp(`^${texts.week.title}, `));
const stripLabel = (texts = tr) => strip(texts).props.accessibilityLabel;
const noStrip = (texts = tr) =>
  expect(screen.queryByRole('button', { name: new RegExp(`^${texts.week.title}`) })).toBeNull();
const colorOf = (view: ReturnType<typeof button>) =>
  StyleSheet.flatten(view.props.style).backgroundColor;

const originalFetch = globalThis.fetch;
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
  live.reset();
  setLanguage('tr');
  globalThis.fetch = fakeFetch as typeof fetch;
  say.mockClear();
  alert.mockClear();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  await cleanup();
  await getSupabase().auth.stopAutoRefresh();
  await jest.advanceTimersByTimeAsync(1_000);
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
});

type Setup = {
  week?: Parameters<typeof server.setWeek>[1];
  tasks?: Parameters<typeof server.addTask>[1][];
  /** Bekleyen ödül */
  reward?: string;
  alone?: boolean;
  game?: boolean;
  texts?: typeof tr;
  before?: (homeId: string) => void;
};

/** Ada'nın telefonunda "Bugün"; varsayılan olarak hedef 52, puan 35. */
async function openToday({
  week = { goal: 52, points: 35 },
  tasks = [{ title: 'Çöp' }],
  reward,
  alone = false,
  game = true,
  texts = tr,
  before = () => {},
}: Setup = {}) {
  server.addAccount('ada@example.com', 'sifre-1234', 'Ada');
  server.addAccount('can@example.com', 'sifre-1234', 'Can');
  storeSession(ADA);
  const home = server.addHousehold(alone ? [ADA] : [ADA, CAN]);
  tasks.forEach((task) => server.addTask(home.id, task));
  server.setGame(home.id, game);
  server.setWeek(home.id, week);
  if (reward) server.addReward(home.id, reward);
  before(home.id);
  await renderRouter('./app');
  await seeTitle(texts.tab.today);
  await wait(1_000);
  return home;
}

async function openWeek(setup: Setup = {}) {
  const texts = setup.texts ?? tr;
  const home = await openToday(setup);
  await fireEvent.press(strip(texts));
  await seeTitle(texts.week.title);
  await wait(50);
  return home;
}

async function openForm(setup: Setup = {}) {
  const texts = setup.texts ?? tr;
  const home = await openWeek(setup);
  await press(setup.reward ? texts.reward.change : texts.reward.add);
  await waitFor(() => expect(input(texts)).toBeTruthy());
  expect(input(texts).props.accessibilityHint).toBe(texts.field.reward.hint);
  return home;
}
const input = (texts = tr) => screen.getByLabelText(texts.field.reward.label);
const write = (text: string) => fireEvent.changeText(input(), text);
const isToday = () => screen.getByRole('tab', { name: tr.tab.today, selected: true });

describe('hafta şeridi', () => {
  test.each([
    ['tr', tr, 'Evin haftası, 35 puan, hedef 52, 2 gün kaldı', '35 / 52 puan'],
    ['en', en, "Your home's week, 35 points, goal 52, 2 days left", '35 / 52 points'],
  ])('H29.2: puan, hedef ve kalan gün (%s)', async (language, texts, spoken, progress) => {
    setLanguage(language);
    await openToday({ texts });
    expect(stripLabel(texts)).toBe(spoken);
    expect(screen.getByText(progress)).toBeTruthy();
    expect(colorOf(strip(texts))).toBe(lightColors.surface);
  });

  test.each<[string, Setup, string]>([
    ['hedefe ulaşıldı', { week: { goal: 52, points: 55 } }, '55 puan, hedef 52, 2 gün kaldı, Hedef tamam'],
    [
      'ödül açıldı',
      { week: { goal: 52, points: 55 }, reward: 'Film gecesi' },
      '55 puan, hedef 52, 2 gün kaldı, Ödül açıldı',
    ],
    ['gelecek hafta hedef var', { week: { points: 15 } }, '15 puan, Yeni hedef pazartesi başlıyor'],
    [
      'gelecek haftaya da gün düşmüyor',
      { week: { points: 15, nextWeekHasGoal: false } },
      '15 puan, Bu hafta hedef yok',
    ],
    [
      'tekrarlı görev yok',
      { week: { points: 0 }, tasks: [{ title: 'Ampul', repeat: 'as_needed' }] },
      '0 puan',
    ],
    ['ulaşılmış hedefin planı 0', { week: { points: 20, reached: true } }, '20 puan, Hedef tamam'],
    ['dört haneli', { week: { goal: 1000, points: 1250 } }, '1.250 puan, hedef 1.000, 2 gün kaldı, Hedef tamam'],
  ])('hâller: %s', async (_name, setup, spoken) => {
    await openToday(setup);
    expect(stripLabel()).toBe(`Evin haftası, ${spoken}`);
    const reached = spoken.includes('Hedef tamam') || spoken.includes('Ödül açıldı');
    expect(colorOf(strip())).toBe(reached ? lightColors.highlightSurface : lightColors.surface);
  });

  test('H30.5: önceki haftanın ödülü duruyorsa haber verir, zemin sarı olmaz', async () => {
    await openToday({ before: (id) => void server.addReward(id, 'Uzun kahvaltı', LAST_WEEK) });
    expect(stripLabel()).toBe('Evin haftası, 35 puan, hedef 52, 2 gün kaldı, Ödül açıldı');
    expect(colorOf(strip())).toBe(lightColors.surface);
  });

  test('pazar günü "Haftanın son günü"', async () => {
    server.today = '2026-12-27';
    await openToday();
    expect(stripLabel()).toContain(tr.week.lastDay);
  });

  test.each<[string, Setup, boolean]>([
    ['işlerin üstündedir', {}, true],
    ['davet kartı varken en alttadır', { alone: true }, false],
  ])('yeri: %s', async (_name, setup, first) => {
    const order = () => {
      const names = screen.container
        .queryAll(({ props }) => !!props.accessibilityLabel || props.children === tr.today.section.due)
        .map(({ props }) => String(props.accessibilityLabel ?? props.children));
      const at = (name: string) => names.findIndex((text) => text.startsWith(name));
      expect(Math.min(at(tr.week.title), at(tr.today.section.due))).toBeGreaterThan(-1);
      return at(tr.week.title) < at(tr.today.section.due);
    };
    await openToday(setup);
    expect(order()).toBe(first);
  });

  test('görev yokken de görünür', async () => {
    await openToday({ tasks: [], week: { points: 0 } });
    expect(shown(tr.today.empty.title)).toBe(true);
    expect(stripLabel()).toBe('Evin haftası, 0 puan');
  });

  test('H32.9: gelmeden yeri ayrılır, hata işleri etkilemez; açılan ekran yeniden dener', async () => {
    server.delays.set('get_home_week', 3_000);
    server.failures.set('get_home_week', BROKEN);
    await openToday();
    expect(stripLabel()).toBe(`Evin haftası, ${tr.common.loading}`);
    expect(shown('Çöp')).toBe(true);
    await wait(5_000);
    expect(stripLabel()).toBe(`Evin haftası, ${tr.week.unavailable}`);
    expect(shown(tr.error.unexpected)).toBe(false);
    server.failures.clear();
    await fireEvent.press(strip());
    await seeTitle(tr.week.title);
    // Yüklenirken 0, hedef yok cümlesi ve özet satırı yazmaz.
    for (const title of [tr.week.goal.title, tr.reward.title, tr.health.title]) {
      expect(shown(title)).toBe(true);
    }
    expect(shown(tr.error.unexpected)).toBe(false);
    expect(screen.queryByRole('button', { name: tr.summary.title })).toBeNull();
    await wait(5_000);
    expect(screen.getByLabelText(/^Haftanın hedefi, 35 puan, hedef 52/)).toBeTruthy();
  });

  test('H29.5: ekran açıkken ulaşılınca bir kez duyurulur; geri alınca sessizce döner', async () => {
    const home = await openToday({ reward: 'Film gecesi' });
    say.mockClear();
    server.setWeek(home.id, { points: 40 });
    await change();
    expect(said()).toEqual([]);
    server.setWeek(home.id, { points: 55 });
    await change();
    await change();
    expect(said()).toEqual([tr.week.short.reward]);
    server.setWeek(home.id, { points: 35 });
    await change();
    expect(stripLabel()).toBe('Evin haftası, 35 puan, hedef 52, 2 gün kaldı');
    expect(said()).toHaveLength(1);
  });

  test('H29.2: tamamlanan iş canlı haber olmadan da şeride eklenir', async () => {
    await openToday({ week: { goal: 52 } });
    live.drop();
    await fireEvent.press(
      screen.getByRole('checkbox', { name: fill(tr.task.completeLabel, { task: 'Çöp' }) }),
    );
    await wait(1_000);
    expect(stripLabel()).toContain('10 puan, hedef 52');
  });

  test('H32.1, H32.8: kapalıyken yok; kapatılınca hemen kalkar, açılınca liste kurulunca gelir', async () => {
    const home = await openToday({ game: false });
    noStrip();
    server.setGame(home.id, true);
    await change('household_changed');
    noStrip();
    await pull();
    expect(strip()).toBeTruthy();
    // Görev listesi okunamasa da haftanın yanıtı oyunu kapatır.
    server.failures.set('get_tasks', BROKEN);
    server.setGame(home.id, false);
    await change('household_changed');
    noStrip();
  });

  test('H32.8: gün değişince yeni hafta kendiliğinden gelir', async () => {
    server.today = '2026-12-27';
    server.dayEndsAt = new Date(Date.now() + 60_000).toISOString();
    const home = await openToday();
    server.today = '2026-12-28';
    server.dayEndsAt = null;
    server.setWeek(home.id, { points: 0, goal: 40 });
    await wait(61_000);
    expect(stripLabel()).toBe('Evin haftası, 0 puan, hedef 40, 7 gün kaldı');
  });

  test('bütün hâllerin yeri ayrılır, büyük yazıda parçalar alt alta', async () => {
    const scale = (fontScale: number) =>
      act(async () =>
        Dimensions.set({ window: { width: 320, height: 667, scale: 2, fontScale } } as never),
      );
    await scale(1);
    await openToday();
    const hidden = () =>
      within(strip())
        .getAllByText(/./, { includeHiddenElements: true })
        .map(({ props }) => [props.children].flat().join(''));
    for (const text of [tr.week.unavailable, tr.week.goal.startsMonday, tr.week.short.reached]) {
      expect(hidden()).toContain(text);
      expect(shown(text)).toBe(false);
    }
    const line = () => StyleSheet.flatten(screen.getByText('35 / 52 puan').parent!.props.style);
    expect(line().flexDirection).toBe('row');
    await scale(2);
    expect(line()?.flexDirection).toBeUndefined();
  });
});

test('#124: şeridin ayrılan yeri haftanın kendi sayılarıyladır, hedefe ulaşınca da aynı kalır', async () => {
  const home = await openToday({ week: { goal: 1000, points: 985 } });
  const reserved = () =>
    within(strip())
      .getAllByText(/ \/ /, { includeHiddenElements: true })
      .map(({ props }) => props.children)
      .slice(1);
  const before = reserved();
  expect(before.length).toBeGreaterThan(0);
  expect(new Set(before)).toEqual(new Set(['2.000 / 1.000 puan'.replace(/ /g, '\u00a0')]));
  server.setWeek(home.id, { points: 1005 });
  await change();
  expect(stripLabel()).toContain('1.005 puan, hedef 1.000');
  expect(reserved()).toEqual(before);
});

/** Haftanın sıradaki yanıtı sunucudan çıkar ama telefona ancak bırakılınca ulaşır. */
function holdNextWeek() {
  let release = () => {};
  const arrival = new Promise<void>((resolve) => (release = resolve));
  let held = false;
  globalThis.fetch = (async (input: any, init: any) => {
    const reply = await fakeFetch(input, init);
    if (!held && String(input).includes('get_home_week')) {
      held = true;
      await arrival;
    }
    return reply;
  }) as typeof fetch;
  return () => act(async () => release());
}

test('#124: eski okumanın geç yanıtı yenisini ezmez', async () => {
  const home = await openToday();
  const release = holdNextWeek();
  await change();
  server.setWeek(home.id, { points: 45 });
  await change();
  expect(stripLabel()).toContain('45 puan');
  await release();
  await wait(50);
  expect(stripLabel()).toContain('45 puan');
});

describe('evin haftası', () => {
  test('hedef sürüyor, ödül bekliyor; geri "Bugün"e döner', async () => {
    await openWeek({
      week: { goal: 52, points: 35, health: { value: 50, waiting: 1 } },
      reward: 'Film gecesi',
    });
    expect(
      screen.getByLabelText(
        'Haftanın hedefi, 35 puan, hedef 52, 2 gün kaldı, Birlikte yaptığınız iş hedefe bir kez sayılır',
      ),
    ).toBeTruthy();
    expect(screen.getByLabelText('Film gecesi, Hedefe ulaşınca açılır')).toBeTruthy();
    expect(screen.getByLabelText('Ev sağlığı, 100 üzerinden 50, 1 iş bekliyor')).toBeTruthy();
    expect(button(tr.reward.change)).toBeTruthy();
    await press(tr.common.back);
    await seeTitle(tr.tab.today);
    expect(isToday()).toBeTruthy();
  });

  test.each<[string, Setup, string[], string[]]>([
    [
      'hedefe ulaşıldı, ödül yazılmamıştı',
      { week: { goal: 52, points: 55 } },
      ['Haftanın hedefi tamam, Birlikte başardınız, 55 puan, hedef 52, 2 gün kaldı, Birlikte yaptığınız iş hedefe bir kez sayılır', 'Ev sağlığı, 100 üzerinden 100, Bekleyen iş yok'],
      [tr.reward.nextWeek],
    ],
    [
      'gelecek hafta hedef var',
      { week: { points: 1 } },
      ['Haftanın hedefi, 1 puan, Yeni hedef pazartesi başlıyor'],
      [tr.reward.prompt],
    ],
    [
      'gelecek haftaya da gün düşmüyor',
      { week: { points: 15, nextWeekHasGoal: false } },
      ['Haftanın hedefi, 15 puan, Bu hafta hedef yok'],
      [tr.reward.prompt],
    ],
    [
      'tekrarlı görev yok',
      { week: { points: 0 }, tasks: [{ repeat: 'as_needed' }] },
      [
        'Haftanın hedefi, 0 puan, Hedef, tekrarlayan görevlerden oluşur',
        'Ev sağlığı, Tekrarlayan bir görev eklenince burada görünür',
      ],
      [tr.reward.prompt],
    ],
    [
      'ulaşılmış hedefin planı 0',
      { week: { points: 20, reached: true } },
      ['Haftanın hedefi tamam, Birlikte başardınız, 20 puan'],
      [tr.reward.nextWeek],
    ],
    [
      'tek üye',
      { alone: true },
      ['Haftanın hedefi, 35 puan, hedef 52, 2 gün kaldı'],
      [tr.reward.promptSingle],
    ],
    [
      'tek üye, hedefe ulaşıldı',
      { alone: true, week: { goal: 52, points: 60 }, reward: 'Uzun yürüyüş' },
      ['Haftanın hedefi tamam, Eline sağlık, 60 puan, hedef 52, 2 gün kaldı', 'Ödülün açıldı, Uzun yürüyüş'],
      [tr.reward.nextWeek, tr.reward.doneSingle],
    ],
    [
      'ödülü yapılmış haftada hedefin altına düşüldü',
      { week: { goal: 52, points: 40, done: true } },
      ['Haftanın hedefi, 35 puan'.replace('35', '40') + ', hedef 52, 2 gün kaldı, Birlikte yaptığınız iş hedefe bir kez sayılır'],
      [tr.reward.nextWeek],
    ],
  ])('hâller: %s', async (_name, setup, labels, texts) => {
    await openWeek(setup);
    for (const label of labels) expect(screen.getByLabelText(label)).toBeTruthy();
    for (const text of texts) expect(shown(text)).toBe(true);
    if (texts.includes(tr.reward.nextWeek)) {
      expect(screen.queryByRole('button', { name: tr.reward.add })).toBeNull();
      expect(screen.queryByRole('button', { name: tr.reward.change })).toBeNull();
    }
  });

  test('H32.10: İngilizcede tekil ve çoğul', async () => {
    setLanguage('en');
    await openWeek({
      texts: en,
      week: { points: 1, health: { value: 62, waiting: 1 } },
    });
    expect(shown('1 point')).toBe(true);
    expect(shown('1 chore is waiting')).toBe(true);
    server.setWeek(server.households[0].id, { points: 2, health: { value: 40, waiting: 3 } });
    await change();
    expect(shown('2 points')).toBe(true);
    expect(screen.getByLabelText('Home health, 40 out of 100, 3 chores are waiting')).toBeTruthy();
  });

  test('H30.5, H30.6: eski ödül üstte durur, yenisi de yazılabilir', async () => {
    await openWeek({
      reward: 'Film gecesi',
      before: (id) => void server.addReward(id, 'Uzun kahvaltı', LAST_WEEK),
    });
    expect(screen.getByLabelText('Ödülünüz açıldı, Uzun kahvaltı')).toBeTruthy();
    expect(button('Yaptık: Uzun kahvaltı')).toBeTruthy();
    expect(button(tr.reward.change)).toBeTruthy();
  });

  test('"Yaptık": onay sorar, kutu kalkar, mesaj çıkmaz', async () => {
    await openWeek({ week: { goal: 52, points: 55 }, reward: 'Film gecesi' });
    await press('Yaptık: Film gecesi');
    expect(alert.mock.lastCall!.slice(0, 2)).toEqual([
      tr.reward.confirmTitle,
      'Film gecesi\nEkrandan kalkar. Bu işlem geri alınamaz.',
    ]);
    expect(alert.mock.lastCall![2]!.map(({ text, style }) => [text, style])).toEqual([
      [tr.common.cancel, 'cancel'],
      [tr.reward.done, undefined],
    ]);
    expect(bodies('finish_reward')).toEqual([]);
    const release = hold();
    await confirm();
    expect(button(tr.reward.doing)).toBeBusy();
    await release();
    await wait(300);
    expect(shown('Film gecesi')).toBe(false);
    expect(shown(tr.reward.nextWeek)).toBe(true);
    expect(bodies('finish_reward')).toEqual([{ p_reward_id: 'odul-1' }]);
  });

  test.each([
    ['E8', tr.error.offline, () => void server.lostReplies.add('finish_reward')],
    ['E9', tr.error.unexpected, () => void server.failures.set('finish_reward', BROKEN)],
  ])('"Yaptık" %s: kutunun içinde, aynı düğmeyle yeniden denenir', async (no, message, breakIt) => {
    await openWeek({ week: { goal: 52, points: 55 }, reward: 'Film gecesi' });
    breakIt();
    await press('Yaptık: Film gecesi');
    await confirm();
    await see(message);
    server.failures.clear();
    server.lostReplies.clear();
    await press('Yaptık: Film gecesi');
    await confirm();
    await wait(300);
    expect(shown(message)).toBe(false);
    expect(shown('Film gecesi')).toBe(false);
    expect(bodies('finish_reward')).toHaveLength(2);
  });

  test('#124: "Yaptık" hatası, ödül geri alınıp yeniden açılınca geri gelmez', async () => {
    const home = await openWeek({ week: { goal: 52, points: 55 }, reward: 'Film gecesi' });
    server.failures.set('finish_reward', BROKEN);
    await press('Yaptık: Film gecesi');
    await confirm();
    await see(tr.error.unexpected);
    // Araya giren yenileme hatayı silmez.
    await change();
    expect(shown(tr.error.unexpected)).toBe(true);
    server.setWeek(home.id, { points: 35 });
    await change();
    expect(shown(tr.error.unexpected)).toBe(false);
    server.setWeek(home.id, { points: 55 });
    await change();
    expect(button('Yaptık: Film gecesi')).toBeTruthy();
    expect(shown(tr.error.unexpected)).toBe(false);
  });

  test('reward_not_open: iş geri alınmışsa hata yok, ödül yeniden bekler (H30.4)', async () => {
    const home = await openWeek({ week: { goal: 52, points: 55 }, reward: 'Film gecesi' });
    await press('Yaptık: Film gecesi');
    server.setWeek(home.id, { points: 35 });
    await confirm();
    await wait(300);
    expect(screen.getByLabelText('Film gecesi, Hedefe ulaşınca açılır')).toBeTruthy();
    for (const text of [tr.error.unexpected, tr.error.offline]) expect(shown(text)).toBe(false);
  });

  test('H32.9: hiç alınamadıysa kart yok, yeniden denenir; bilgi ekrandayken kalır', async () => {
    server.failures.set('get_home_week', BROKEN);
    await openWeek();
    expect(shown(tr.error.unexpected)).toBe(true);
    expect(shown(tr.reward.title)).toBe(false);
    server.failures.clear();
    await press(tr.common.retry);
    await wait(50);
    expect(shown('35 / 52 puan')).toBe(true);
    expect(shown(tr.error.unexpected)).toBe(false);

    server.failures.set('get_home_week', BROKEN);
    await pull();
    expect(shown(tr.week.notUpdated)).toBe(true);
    expect(shown('35 / 52 puan')).toBe(true);
    server.failures.clear();
    await press(tr.common.retry);
    await wait(50);
    expect(shown(tr.week.notUpdated)).toBe(false);
  });

  test('H32.1: oyun bu sırada kapatılırsa ekran kapanır, "Bugün" söyler', async () => {
    const home = await openWeek();
    server.setGame(home.id, false);
    await change('household_changed');
    expect(isToday()).toBeTruthy();
    expect(shown(tr.week.gameOff)).toBe(true);
    noStrip();
  });

  test('#124: üstünde "Ayın özeti" varken oyun kapanırsa ona dönülünce kapanır', async () => {
    const home = await openWeek();
    await press(tr.summary.title);
    await seeTitle(tr.summary.title);
    server.setGame(home.id, false);
    await change('household_changed');
    expect(screen.getByRole('header', { name: tr.summary.title })).toBeTruthy();
    await press(tr.common.back);
    await wait(300);
    expect(isToday()).toBeTruthy();
    expect(shown(tr.week.gameOff)).toBe(true);
  });

  test('ikinci kişi ayrılınca metinler tek kişilik olur, ödüller kalkar', async () => {
    await openWeek({ reward: 'Film gecesi' });
    server.leave(CAN);
    await change('household_changed');
    expect(shown(tr.reward.promptSingle)).toBe(true);
    expect(shown(tr.week.goal.together)).toBe(false);
  });

  test('"Ayın özeti" içinde bulunulan ayla açılır, "Geri" buraya döner', async () => {
    await openToday();
    await pressTab(tr.tab.expenses);
    await wait(300);
    await press(tr.summary.title);
    await seeTitle(tr.summary.title);
    await press(tr.expenses.previousMonth);
    await see('Kasım 2026');
    await press(tr.common.back);
    await pressTab(tr.tab.today);
    await fireEvent.press(strip());
    await seeTitle(tr.week.title);
    await press(tr.summary.title);
    await see('Aralık 2026');
    await press(tr.common.back);
    await seeTitle(tr.week.title);
  });
});

describe('ödül formu', () => {
  test.each([
    ['tr', tr],
    ['en', en],
  ])('öneri alana yazılır, kaydedilince döner (%s)', async (language, texts) => {
    setLanguage(language);
    const home = await openForm({ texts });
    expect(shown(texts.reward.subtitle)).toBe(true);
    expect(screen.queryByRole('button', { name: texts.reward.remove })).toBeNull();
    const idea = () => button(texts.reward.idea.walk);
    expect(idea()).not.toBeSelected();
    await fireEvent.press(idea());
    expect(input(texts).props.value).toBe(texts.reward.idea.walk);
    expect(idea()).toBeSelected();
    expect(said()).toContain(texts.reward.idea.walk);
    expect(bodies('set_reward')).toEqual([]);
    await press(texts.reward.save);
    await see(texts.reward.saved);
    expect(shown(texts.reward.idea.walk)).toBe(true);
    expect(bodies('set_reward')).toEqual([
      {
        p_household_id: home.id,
        p_title: texts.reward.idea.walk,
        p_request_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      },
    ]);
    await press(texts.common.back);
    await fireEvent.press(strip(texts));
    await seeTitle(texts.week.title);
    expect(shown(texts.reward.saved)).toBe(false);
  });

  test('alan hataları; kenar boşluğu atılır', async () => {
    await openForm({ alone: true });
    expect(shown(tr.reward.subtitleSingle)).toBe(true);
    await write('  ');
    await press(tr.reward.save);
    await see(tr.field.reward.required);
    await write('a'.repeat(51));
    await press(tr.reward.save);
    await see(tr.field.reward.tooLong);
    expect(bodies('set_reward')).toEqual([]);
    await write(`  ${'a'.repeat(50)} `);
    await press(tr.reward.save);
    await see(tr.reward.saved);
    expect(bodies('set_reward')[0].p_title).toBe('a'.repeat(50));
  });

  test('değiştirmeden kaydedince istek gitmez; kaldırma onay sormaz', async () => {
    await openForm({ reward: 'Film gecesi' });
    await press(tr.reward.save);
    await seeTitle(tr.week.title);
    expect(bodies('set_reward')).toEqual([]);
    await press(tr.reward.change);
    const release = hold();
    await press(tr.reward.remove);
    expect(button(tr.reward.removing)).toBeBusy();
    expect(button(tr.reward.save)).toBeDisabled();
    await release();
    await see(tr.reward.removed);
    expect(shown(tr.reward.prompt)).toBe(true);
    expect(alert).not.toHaveBeenCalled();
  });

  test('H32.9: yanıtı kaybolan kayıt aynı kimlikle yinelenir, eşin yazdığını ezmez', async () => {
    const home = await openForm();
    await write('Piknik');
    server.lostReplies.add('set_reward');
    await press(tr.reward.save);
    await see(tr.error.offline);
    expect(input().props.value).toBe('Piknik');
    const week = server.week(home.id);
    week.rewards[0].title = 'Uzun kahvaltı';
    server.lostReplies.clear();
    await press(tr.reward.save);
    await see(tr.reward.saved);
    expect(shown('Uzun kahvaltı')).toBe(true);
    const [first, second] = bodies('set_reward');
    expect(second).toEqual(first);
  });

  test('eş bu sırada değiştirince açık alan değişmez, son kaydedilen kalır', async () => {
    const home = await openForm({ reward: 'Film gecesi' });
    await write('Piknik');
    server.week(home.id).rewards[0].title = 'Oyun akşamı';
    await change();
    expect(input().props.value).toBe('Piknik');
    await press(tr.reward.save);
    await see(tr.reward.saved);
    expect(server.week(home.id).rewards.map(({ title }) => title)).toEqual(['Piknik']);
  });

  test.each([
    ['canlı haberle', true],
    ['kaydederken', false],
  ])('H30.4: bu sırada hedefe ulaşıldıysa form kapanır (%s)', async (_name, told) => {
    const home = await openForm();
    await write('Piknik');
    server.setWeek(home.id, { points: 55 });
    if (told) await change();
    else await press(tr.reward.save);
    await see(tr.reward.locked);
    expect(shown(tr.field.reward.label)).toBe(false);
    expect(server.week(home.id).rewards).toEqual([]);
    await wait(300);
    expect(shown(tr.reward.nextWeek)).toBe(true);
  });

  test.each([
    ['canlı haberle', true],
    ['kaydederken', false],
  ])('H32.1: oyun bu sırada kapatıldıysa "Bugün" açılır (%s)', async (_name, told) => {
    const home = await openForm();
    await write('Piknik');
    server.setGame(home.id, false);
    if (told) await change('household_changed');
    else await press(tr.reward.save);
    await see(tr.week.gameOff);
    expect(isToday()).toBeTruthy();
    expect(shown(tr.error.unexpected)).toBe(false);
  });
});

describe('#125: formun sonucu ödül değişince kalkar', () => {
  const saveReward = async () => {
    const home = await openForm();
    await write('Piknik');
    await press(tr.reward.save);
    await see(tr.reward.saved);
    await change();
    // Ödüle dokunmayan yenilemede kalır.
    server.setWeek(home.id, { points: 40 });
    await change();
    expect(shown('40 / 52 puan')).toBe(true);
    expect(shown(tr.reward.saved)).toBe(true);
    return home;
  };

  test.each<[string, (homeId: string) => void, string]>([
    ['kaldırınca', (id) => void (server.week(id).rewards = []), tr.reward.prompt],
    ['değiştirince', (id) => void (server.week(id).rewards[0].title = 'Oyun akşamı'), 'Oyun akşamı'],
  ])('eş %s', async (_name, partner, text) => {
    const home = await saveReward();
    partner(home.id);
    await change();
    expect(shown(text)).toBe(true);
    expect(shown(tr.reward.saved)).toBe(false);
  });

  test('hedefe ulaşılınca', async () => {
    const home = await saveReward();
    server.setWeek(home.id, { points: 55 });
    await change();
    expect(button('Yaptık: Piknik')).toBeTruthy();
    expect(shown(tr.reward.saved)).toBe(false);
  });

  test('kaydederken açılmış ödüle "Yaptık" denince', async () => {
    const home = await openForm();
    await write('Piknik');
    server.lostReplies.add('set_reward');
    await press(tr.reward.save);
    await see(tr.error.offline);
    server.lostReplies.clear();
    server.setWeek(home.id, { points: 55 });
    await press(tr.reward.save);
    await see(tr.reward.saved);
    await press('Yaptık: Piknik');
    await confirm();
    await wait(300);
    expect(shown(tr.reward.nextWeek)).toBe(true);
    expect(shown(tr.reward.saved)).toBe(false);
  });

  test('"Ödül kaldırıldı", eş yenisini yazınca', async () => {
    const home = await openForm({ reward: 'Film gecesi' });
    await press(tr.reward.remove);
    await see(tr.reward.removed);
    server.addReward(home.id, 'Piknik');
    await change();
    expect(shown('Piknik')).toBe(true);
    expect(shown(tr.reward.removed)).toBe(false);
  });

  test('"Artık değişmez" kilit sürdükçe durur, açılınca kalkar', async () => {
    const home = await openForm();
    await write('Piknik');
    server.setWeek(home.id, { points: 55 });
    await press(tr.reward.save);
    await see(tr.reward.locked);
    await change();
    expect(shown(tr.reward.nextWeek)).toBe(true);
    expect(shown(tr.reward.locked)).toBe(true);
    server.setWeek(home.id, { points: 35 });
    await change();
    expect(button(tr.reward.add)).toBeTruthy();
    expect(shown(tr.reward.locked)).toBe(false);
  });
});

describe('#124: ayrılma onayından önce ödül bilinmiyorsa', () => {
  const body = fill(tr.homeLeave.confirmBody, { name: 'Can' });
  const openHome = async (reward?: string, failFrom: 'start' | 'later' = 'start') => {
    const fail = () => void server.failures.set('get_home_week', BROKEN);
    if (failFrom === 'start') fail();
    const home = await openToday({ reward });
    fail();
    await pressTab(tr.tab.home);
    await wait(300);
    return home;
  };

  test.each([
    ['ödül varsa söyler', 'Film gecesi', `${body} ${tr.homeLeave.confirmReward}`],
    ['ödül yoksa söylemez', undefined, body],
  ])('yeniden okunur: %s', async (_name, reward, text) => {
    await openHome(reward);
    server.failures.clear();
    const release = hold();
    await press(tr.homeLeave.action);
    expect(button(tr.common.loading)).toBeBusy();
    expect(alert).not.toHaveBeenCalled();
    await release();
    await wait(300);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.lastCall![1]).toBe(text);
    await confirm();
    await seeTitle(tr.homeChoice.title);
  });

  test('önce okunmuş ama yenilenememiş bilgiye güvenilmez', async () => {
    const home = await openHome(undefined, 'later');
    server.addReward(home.id, 'Film gecesi');
    server.failures.clear();
    await press(tr.homeLeave.action);
    await wait(300);
    expect(alert.mock.lastCall![1]).toBe(`${body} ${tr.homeLeave.confirmReward}`);
  });

  test('yine okunamazsa onay açılmaz, hata yazar', async () => {
    await openHome('Film gecesi');
    await press(tr.homeLeave.action);
    await see(tr.error.unexpected);
    expect(alert).not.toHaveBeenCalled();
    expect(bodies('leave_household')).toEqual([]);
    expect(button(tr.homeLeave.action)).toBeEnabled();
  });

  test('H14.8: ayrılmanın yanıtı kaybolduysa yeniden basınca "Evden ayrıldın" yazar', async () => {
    await openToday();
    await pressTab(tr.tab.home);
    await wait(300);
    // Ayrılma sunucuda tamamlanır; yanıtı da ardından gelen okumalar da telefona ulaşmaz.
    for (const name of ['leave_household', 'get_my_household', 'get_home_week']) {
      server.lostReplies.add(name);
    }
    await press(tr.homeLeave.action);
    await confirm();
    await see(tr.error.offline);
    expect(server.households[0].members).toEqual([CAN]);
    // Haftanın okunamadığı sekme açılınca görülür; ödül artık bilinmez.
    await pressTab(tr.tab.today);
    await pressTab(tr.tab.home);
    await wait(300);
    server.lostReplies.clear();
    await press(tr.homeLeave.action);
    await seeTitle(tr.homeChoice.title);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(bodies('leave_household')).toHaveLength(1);
    await see(tr.homeLeave.done);
  });

  test('bu sırada başka sekmeye geçildiyse onay açılmaz', async () => {
    await openHome('Film gecesi');
    server.failures.clear();
    const release = hold();
    await press(tr.homeLeave.action);
    await pressTab(tr.tab.today);
    await release();
    await wait(300);
    expect(alert).not.toHaveBeenCalled();
  });
});

test.each([
  ['ödül varsa söyler', true, true],
  ['oyun kapalıyken de söyler', false, true],
  ['ödül yoksa söylemez', true, false],
])('H32.5: ayrılma onayı %s', async (_name, game, reward) => {
  await openToday({ game, reward: reward ? 'Film gecesi' : undefined });
  await pressTab(tr.tab.home);
  await wait(300);
  await press(tr.homeLeave.action);
  const body = fill(tr.homeLeave.confirmBody, { name: 'Can' });
  expect(alert.mock.lastCall![1]).toBe(reward ? `${body} ${tr.homeLeave.confirmReward}` : body);
});
