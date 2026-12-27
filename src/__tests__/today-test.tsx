import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, AppState, StyleSheet } from 'react-native';

import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { live } from '@/testing/fake-socket';
import { forgetSection, placeSection } from '@/testing/fake-scroll';
import { fakeFetch, server, storeSession } from '@/testing/fake-supabase';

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
const gone = (text: string) => expect(screen.queryByText(text)).toBeNull();
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const bodies = (name: string) =>
  server.requests.filter(({ path }) => path.includes(name)).map(({ body }) => body);

const circle = (title: string, texts = tr) =>
  screen.getByRole('checkbox', { name: fill(texts.task.completeLabel, { task: title }) });
const complete = (title: string, texts = tr) => fireEvent.press(circle(title, texts));
const undoLabel = (title: string, texts = tr) => fill(texts.task.undoLabel, { task: title });
const canUndo = (title: string) =>
  screen.queryByRole('button', { name: undoLabel(title) }) !== null;
/** Ekrandaki bölüm başlıkları ve dairelerin adları, yukarıdan aşağıya */
const outline = (texts = tr) => {
  const sections = Object.values(texts.today.section);
  const prefix = fill(texts.task.completeLabel, { task: '' });
  return screen.container
    .queryAll(({ props }) => ['header', 'checkbox'].includes(props.accessibilityRole))
    .map((item) => String(item.props.accessibilityLabel ?? item.children[0]))
    .map((text) => text.replace(prefix, '- '))
    .filter((text) => text.startsWith('- ') || sections.includes(text));
};
/** Satırın paneli açan kısmı */
const row = (title: string) =>
  screen
    .getAllByRole('button')
    .find(({ props }) => props.accessibilityLabel.startsWith(`${title}, `))!;

const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
const said = () => say.mock.calls.map(([message]) => message);
const appStateListeners = new Set<(state: string) => void>();
const appState = (...states: string[]) =>
  act(async () => {
    for (const state of states) appStateListeners.forEach((run) => run(state));
  });
const pull = async () => {
  const [control] = screen.container.queryAll(({ type }) => type === 'RCTRefreshControl');
  await fireEvent(control, 'refresh');
  await wait(50);
};
const originalFetch = globalThis.fetch;

/** İstekleri, dönen işlev çağrılana kadar bekletir. */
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
  forgetSection();
  await getSupabase().auth.stopAutoRefresh();
  // Canlı bağlantı kapanır; sonraki testin bağlantısı onu beklemez.
  await jest.advanceTimersByTimeAsync(1_000);
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
});

type Tasks = Parameters<typeof server.addTask>[1][];

const ADA = 'user-1';
const CAN = 'user-2';
const overdue = (dueOn: string) => ({ status: 'overdue' as const, due_on: dueOn });

/** Ada'nın telefonunda "Bugün"; `alone` değilse Can da evdedir. */
async function openToday(
  tasks: Tasks,
  { alone = false, texts = tr, before = () => {} }: { alone?: boolean; texts?: typeof tr; before?: () => void } = {},
) {
  server.addAccount('ada@example.com', 'sifre-1234', 'Ada');
  server.addAccount('can@example.com', 'sifre-1234', 'Can');
  storeSession(ADA);
  const home = server.addHousehold(alone ? [ADA] : [ADA, CAN]);
  tasks.forEach((task) => server.addTask(home.id, task));
  before();
  const app = await renderRouter('./app');
  await seeTitle(texts.tab.today);
  // Canlı bağlantı kurulur, ilk okumaları biter.
  await wait(1_000);
  return { app, home };
}

/** Can kendi telefonunda tamamlar; haber Ada'ya gelir. */
const canCompletes = async (index: number) => {
  const completion = server.addCompletion(server.tasks[index], [CAN]);
  live.announce([ADA, CAN], 'tasks_changed');
  await wait(300);
  return completion;
};

describe.each<[string, typeof tr]>([
  ['tr', tr],
  ['en', en],
])('metinler (%s)', (language, texts) => {
  test('H11.1, H11.2, H12.1: bölümler, tamamlama, geri alma', async () => {
    setLanguage(language);
    await openToday(
      [
        { title: 'Çamaşır', repeat: 'weekly', weekday: 4, state: overdue('2026-12-24') },
        { title: 'Bulaşık' },
        { title: 'Ampul', repeat: 'as_needed' },
        { title: 'Yatak' },
      ],
      { texts, before: () => void server.addCompletion(server.tasks[3], [CAN]) },
    );
    expect(outline(texts)).toEqual([
      texts.today.section.overdue,
      '- Çamaşır',
      texts.today.section.due,
      '- Bulaşık',
      texts.today.section.asNeeded,
      '- Ampul',
      texts.today.section.done,
      '- Yatak',
    ]);
    expect(screen.getByText(fill(texts.today.remaining, { count: 2 }))).toBeTruthy();
    expect(screen.getByText(fill(texts.task.done.other, { name: 'Can' }))).toBeTruthy();
    const thursday = language === 'tr' ? '24 Aralık Perşembe' : 'Thursday, December 24';
    expect(screen.getByText(fill(texts.today.dueOn, { date: thursday }))).toBeTruthy();
    expect(circle('Bulaşık', texts).props.accessibilityHint).toBe(texts.task.choose.together);

    await complete('Bulaşık', texts);
    await see(texts.task.done.together);
    expect(circle('Bulaşık', texts)).toBeChecked();
    expect(screen.getByText(fill(texts.today.remaining, { count: 1 }))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: undoLabel('Bulaşık', texts) }));
    await wait(50);
    expect(circle('Bulaşık', texts)).not.toBeChecked();
    expect(said()).toEqual([texts.task.done.together, texts.task.undone]);
  });
});

describe('sıra ve boş durumlar', () => {
  test('gecikenlerde eski gün önce, sonra başlık', async () => {
    await openToday([
      { title: 'Zemin', state: overdue('2026-12-25') },
      { title: 'Ütü', state: overdue('2026-12-25') },
      { title: 'Çöp', state: overdue('2026-12-23') },
      { title: 'Çiçek' },
      { title: 'Cam' },
      { title: 'Kira', repeat: 'monthly', month_day: 31 },
    ]);
    expect(outline()).toEqual([
      tr.today.section.overdue,
      '- Çöp',
      '- Ütü',
      '- Zemin',
      tr.today.section.due,
      '- Cam',
      '- Çiçek',
    ]);
  });

  test('H11.8: bugüne iş düşmüyorsa sıradaki yazar, "Gerektiğinde" altında kalır', async () => {
    await openToday([{ title: 'Ütü', repeat: 'weekly', weekday: 7 }, { title: 'Ampul', repeat: 'as_needed' }]);
    expect(screen.getByText(tr.today.nothing.title)).toBeTruthy();
    expect(screen.getByText('Sıradaki: Ütü, yarın')).toBeTruthy();
    expect(outline()).toEqual([tr.today.section.asNeeded, '- Ampul']);
  });

  test('H11.8: son iş bitince satırlar kaymaz, kart liste yeniden dizilince gelir', async () => {
    await openToday([{ title: 'Bulaşık' }]);
    await complete('Bulaşık');
    await see(tr.today.allDone.title);
    gone(tr.today.allDone.body);
    expect(outline()).toEqual([tr.today.section.due, '- Bulaşık']);
    expect(said()).toEqual([tr.task.done.together, tr.today.allDone.title]);

    await pressTab(tr.tab.tasks);
    await pressTab(tr.tab.today);
    await wait(300);
    expect(screen.getByText(tr.today.allDone.body)).toBeTruthy();
    expect(outline()).toEqual([tr.today.section.done, '- Bulaşık']);

    // Geri alınan iş kendi bölümüne döner; yeniden bitince kart yine satırları kaydırmaz.
    await press(undoLabel('Bulaşık'));
    await see(fill(tr.today.remaining, { count: 1 }));
    expect(outline()).toEqual([tr.today.section.due, '- Bulaşık']);
    await complete('Bulaşık');
    await see(tr.today.allDone.title);
    gone(tr.today.allDone.body);
  });
});

describe('tamamlama', () => {
  test('H11.3: ön seçim sorumluya göre; istek satırın gününü taşır', async () => {
    await openToday([
      { title: 'Çöp', assignee: CAN, state: overdue('2026-12-25') },
      { title: 'Bulaşık' },
    ]);
    await complete('Çöp');
    await see(tr.task.done.me);
    await complete('Bulaşık');
    await see(tr.task.done.together);
    expect(bodies('complete_task')).toEqual([
      {
        p_task_id: 'gorev-1',
        p_due_on: '2026-12-25',
        p_together: false,
        p_request_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      },
      expect.objectContaining({ p_task_id: 'gorev-2', p_due_on: '2026-12-26', p_together: true }),
    ]);
  });

  test('panelden öbür seçim yapılır; "⋯" de paneli açar', async () => {
    const { app } = await openToday([{ title: 'Bulaşık' }]);
    await fireEvent.press(row('Bulaşık'));
    const names = [tr.task.choose.together, tr.task.choose.me, tr.task.edit, tr.common.cancel];
    for (const name of names) expect(button(name)).toBeEnabled();
    gone(tr.task.choose.togetherLater);
    await press(tr.common.cancel);
    gone(tr.task.choose.me);

    await fireEvent.press(screen.getByTestId('row-more', { includeHiddenElements: true }));
    await fireEvent.press(screen.getByTestId('sheet-backdrop', { includeHiddenElements: true }));
    gone(tr.task.choose.me);

    await fireEvent.press(row('Bulaşık'));
    await press(tr.task.choose.me);
    await see(tr.task.done.me);
    gone(tr.task.choose.me);
    expect(app.getPathname()).toBe('/today');
  });

  test('panelden düzenleme açılır, "Bugün"e dönülür', async () => {
    const { app } = await openToday([{ title: 'Bulaşık' }]);
    await fireEvent.press(row('Bulaşık'));
    await press(tr.task.edit);
    await seeTitle(tr.taskForm.editTitle);
    await press(tr.common.cancel);
    expect(app.getPathname()).toBe('/today');
    gone(tr.task.choose.me);
  });

  test('panel açıkken iş biterse panel kapanır, geri alınınca kendiliğinden açılmaz', async () => {
    await openToday([{ title: 'Bulaşık' }]);
    await fireEvent.press(row('Bulaşık'));
    const completion = await canCompletes(0);
    gone(tr.task.choose.me);
    completion.undone = true;
    live.announce([ADA], 'tasks_changed');
    await wait(300);
    expect(circle('Bulaşık')).not.toBeChecked();
    gone(tr.task.choose.me);
  });

  test('H11.4: tek üyeli evde hep "Ben yaptım"; "Birlikte" kapalı', async () => {
    await openToday([{ title: 'Bulaşık' }], { alone: true });
    expect(circle('Bulaşık').props.accessibilityHint).toBe(tr.task.choose.me);
    await fireEvent.press(row('Bulaşık'));
    expect(button(tr.task.choose.together)).toBeDisabled();
    expect(screen.getByText(tr.task.choose.togetherLater)).toBeTruthy();
    await press(tr.common.cancel);
    await complete('Bulaşık');
    await see(tr.task.done.me);
    expect(bodies('complete_task')[0].p_together).toBe(false);
  });

  test('çift dokunuş tek istek gönderir, satır bu sırada kapalıdır', async () => {
    await openToday([{ title: 'Bulaşık' }]);
    const release = hold();
    const target = circle('Bulaşık');
    await act(async () => {
      target.props.onClick?.({ stopPropagation() {} });
      target.props.onClick?.({ stopPropagation() {} });
    });
    await wait(10);
    expect(circle('Bulaşık')).toBeBusy();
    expect(row('Bulaşık')).toBeDisabled();
    await release();
    await see(tr.task.done.together);
    expect(server.count('complete_task')).toBe(1);
  });

  test('art arda dokununca satırlar yerinde kalır, hepsi tamamlanır', async () => {
    await openToday([{ title: 'A' }, { title: 'B' }, { title: 'C' }]);
    const expected = [tr.today.section.due, '- A', '- B', '- C'];
    const release = hold();
    for (const title of ['A', 'B', 'C']) await complete(title);
    expect(outline()).toEqual(expected);
    await release();
    await wait(300);
    expect(outline()).toEqual(expected);
    for (const title of ['A', 'B', 'C']) expect(circle(title)).toBeChecked();
    expect(server.completions).toHaveLength(3);
  });

  test('tamamlanan satır kısalmaz, alttakiler yukarı kaymaz', async () => {
    await openToday([{ title: 'Çöp', state: overdue('2026-12-24') }]);
    await fireEvent(row('Çöp'), 'layout', { nativeEvent: { layout: { height: 71 } } });
    await complete('Çöp');
    const by = await screen.findByText(tr.task.done.together);
    expect(StyleSheet.flatten(by.parent!.props.style).minHeight).toBe(71);
  });

  test('H11.5: diğer kişi önce tamamladıysa hata yok, onun adı yazar', async () => {
    await openToday([{ title: 'Bulaşık' }]);
    server.addCompletion(server.tasks[0], [CAN]);
    await complete('Bulaşık');
    await see(fill(tr.task.done.other, { name: 'Can' }));
    expect(server.completions).toHaveLength(1);
    gone(tr.error.unexpected);
  });

  test.each([
    ['E8', tr.error.offline, () => void (server.online = false)],
    [
      'E9',
      tr.error.unexpected,
      () => void server.failures.set('complete_task', { status: 500, body: {} }),
    ],
  ])('H12.7, %s: satır eski hâline döner, yeniden denenir', async (_no, message, breakIt) => {
    await openToday([{ title: 'Bulaşık' }]);
    breakIt();
    await complete('Bulaşık');
    await see(message);
    expect(circle('Bulaşık')).not.toBeChecked();
    expect(circle('Bulaşık')).toBeEnabled();
    expect(screen.getByText(fill(tr.today.remaining, { count: 1 }))).toBeTruthy();

    server.online = true;
    server.failures.clear();
    await press(tr.common.retry);
    await see(tr.task.done.together);
    gone(message);
    const [first, second] = bodies('complete_task');
    if (second) expect(second.p_request_id).toBe(first.p_request_id);
  });

  test('H11.7: yanıtı kaybolan "Gerektiğinde" isteği yinelenince ikinci kayıt oluşmaz', async () => {
    await openToday([{ title: 'Ampul', repeat: 'as_needed' }]);
    live.drop();
    server.lostReplies.add('complete_task');
    await complete('Ampul');
    await see(tr.error.offline);
    server.lostReplies.clear();
    // "Yeniden dene" yerine daireye yeniden dokunulsa da
    await complete('Ampul');
    await see(tr.task.done.together);
    await wait(1_500);
    expect(server.completions).toHaveLength(1);

    await complete('Ampul');
    await wait(1_500);
    expect(server.completions).toHaveLength(2);
  });

  test('yanıtı kaybolan istek sunucuda kaydedilmişse hata yenilemede kalkar', async () => {
    await openToday([{ title: 'Bulaşık' }]);
    live.drop();
    server.lostReplies.add('complete_task');
    await complete('Bulaşık');
    await see(tr.error.offline);
    await pull();
    gone(tr.error.offline);
    expect(circle('Bulaşık')).toBeChecked();
  });

  /** Tamamlama kaydedilir ama yanıtı kaybolur; canlı bağlantı da yoktur. */
  async function loseReply(title: string) {
    live.drop();
    server.lostReplies.add('complete_task');
    await complete(title);
    await see(tr.error.offline);
    server.lostReplies.clear();
  }
  const active = () => server.completions.filter(({ undone }) => !undone);

  test('H11.6: "Gerektiğinde" kaydı listede görününce sonraki dokunuş yeni kayıt açar', async () => {
    await openToday([{ title: 'Ampul', repeat: 'as_needed' }]);
    await loseReply('Ampul');
    await pull();
    gone(tr.error.offline);
    await wait(3_600_000);
    await complete('Ampul');
    await wait(1_500);
    expect(active()).toHaveLength(2);
  });

  test('H11.6: "Gerektiğinde" hatası ertesi güne kalmaz, dokunuş yeni kayıt açar', async () => {
    await openToday([{ title: 'Ampul', repeat: 'as_needed' }]);
    await loseReply('Ampul');
    server.today = '2026-12-27';
    await pull();
    gone(tr.error.offline);
    await complete('Ampul');
    await wait(1_500);
    expect(active().map(({ on }) => on)).toEqual(['2026-12-26', '2026-12-27']);
  });

  test.each([
    ['görüldükten sonra', true],
    ['hiç görülmeden', false],
  ])('H11.6: "Gerektiğinde" kaydı %s geri alınmışsa dokunuş yeni kayıt açar', async (_no, seen) => {
    await openToday([{ title: 'Ampul', repeat: 'as_needed' }]);
    await loseReply('Ampul');
    if (seen) await pull();
    server.completions[0].undone = true;
    await pull();
    await complete('Ampul');
    await wait(1_500);
    expect(active()).toHaveLength(1);
  });

  test.each([
    ['görüldükten sonra', true],
    ['hiç görülmeden', false],
  ])('her gün: kayıt %s geri alınmışsa dokunuş boşa gitmez', async (_no, seen) => {
    await openToday([{ title: 'Bulaşık' }]);
    await loseReply('Bulaşık');
    if (seen) {
      await pull();
      await press(undoLabel('Bulaşık'));
      await wait(50);
      gone(tr.error.offline);
    } else server.completions[0].undone = true;
    await pull();
    await complete('Bulaşık');
    await wait(50);
    expect(active()).toHaveLength(1);
    expect(circle('Bulaşık')).toBeChecked();
  });

  test('H11.7: kayıt listede yoksa yenileme isteğin kimliğini korur', async () => {
    await openToday([{ title: 'Ampul', repeat: 'as_needed', assignee: ADA }]);
    const old = server.addCompletion(server.tasks[0], [ADA]);
    await pull();
    server.failures.set('/complete_task', { status: 500, body: {} });
    await complete('Ampul');
    await see(tr.error.unexpected);
    server.failures.clear();
    // Can'ın kendi kaydı ve eskisinin geri alınması bizim isteğimizin sonucu değildir.
    old.undone = true;
    await canCompletes(0);
    expect(screen.getByText(tr.error.unexpected)).toBeTruthy();
    await complete('Ampul');
    await wait(1_500);
    const [first, second, ...rest] = bodies('complete_task');
    expect(second.p_request_id).toBe(first.p_request_id);
    expect(rest).toEqual([]);
  });

  test('kaydedilmemiş "Gerektiğinde" hatası da ertesi güne kalmaz', async () => {
    await openToday([{ title: 'Ampul', repeat: 'as_needed' }]);
    server.failures.set('/complete_task', { status: 500, body: {} });
    await complete('Ampul');
    await see(tr.error.unexpected);
    server.today = '2026-12-27';
    await pull();
    gone(tr.error.unexpected);
  });

  test('işi bu arada diğer kişi yapıp geri aldıysa eski hata geri gelmez', async () => {
    await openToday([{ title: 'Bulaşık' }]);
    server.failures.set('/complete_task', { status: 500, body: {} });
    await complete('Bulaşık');
    await see(tr.error.unexpected);
    const completion = await canCompletes(0);
    gone(tr.error.unexpected);
    completion.undone = true;
    await pull();
    expect(circle('Bulaşık')).not.toBeChecked();
    gone(tr.error.unexpected);
  });

  test('kayıt canlı haberle yanıttan önce gelmişse hata hiç görünmez', async () => {
    await openToday([{ title: 'Ampul', repeat: 'as_needed' }]);
    let lose = () => {};
    globalThis.fetch = (async (input: string, init: RequestInit) => {
      const reply = await fakeFetch(input, init);
      if (!String(input).includes('complete_task')) return reply;
      await new Promise<void>((resolve) => (lose = resolve));
      throw new TypeError('Network request failed');
    }) as typeof fetch;
    await complete('Ampul');
    await wait(1_000);
    await act(async () => lose());
    await wait(50);
    gone(tr.error.offline);
    globalThis.fetch = fakeFetch as typeof fetch;
    await complete('Ampul');
    await wait(1_500);
    expect(active()).toHaveLength(2);
  });

  test('gün değişince dünkü işin hatası yeni güne taşınmaz', async () => {
    await openToday([{ title: 'Bulaşık' }]);
    server.online = false;
    await complete('Bulaşık');
    await see(tr.error.offline);
    server.online = true;
    server.today = '2026-12-27';
    live.announce([ADA], 'tasks_changed');
    await see('27 Aralık Pazar');
    gone(tr.error.offline);
    expect(circle('Bulaşık')).toBeEnabled();
  });

  test('E12: görev silinmişse satır kalkar, nedeni üstte yazar', async () => {
    await openToday([{ title: 'Bulaşık' }, { title: 'Çöp' }]);
    server.tasks[0].deleted = true;
    await complete('Bulaşık');
    await see(tr.error.taskDeleted);
    await wait(50);
    expect(outline()).toEqual([tr.today.section.due, '- Çöp']);
  });

  test('#83: sonuç mesajı, liste aşağı kaydırılmışken de görünür', async () => {
    await openToday([{ title: 'Bulaşık' }, { title: 'Çöp' }]);
    const scrolledTo = await placeSection({ scrolledBy: 1_000, top: -700, height: 60 });
    await complete('Çöp');
    await wait(50);
    // Tamamlama mesajsızdır; ekran yerinden oynamaz.
    expect(scrolledTo()).toBeUndefined();
    server.tasks[0].deleted = true;
    await complete('Bulaşık');
    await see(tr.error.taskDeleted);
    expect(scrolledTo()).toBe(300 - 16);
  });

  test('E14: eş ayrılmışsa görev yapılacak kalır, tek üyeli hâl gelir', async () => {
    const { home } = await openToday([{ title: 'Bulaşık' }]);
    home.members.pop();
    await complete('Bulaşık');
    await see(tr.error.memberLeft);
    await see(tr.today.invite.title);
    expect(circle('Bulaşık')).not.toBeChecked();
    expect(circle('Bulaşık').props.accessibilityHint).toBe(tr.task.choose.me);
    await complete('Bulaşık');
    await see(tr.task.done.me);
  });

  test('dönem değiştiyse hata yazmaz, liste yenilenir', async () => {
    await openToday([{ title: 'Bulaşık' }]);
    live.drop();
    server.today = '2026-12-27';
    await complete('Bulaşık');
    await see('27 Aralık Pazar');
    expect(server.completions).toHaveLength(0);
    expect(circle('Bulaşık')).not.toBeChecked();
    expect(circle('Bulaşık')).toBeEnabled();
    for (const text of [tr.error.unexpected, tr.error.offline]) gone(text);
  });

  test('kişi evden çıkmışsa ev seçimi açılır', async () => {
    const { home } = await openToday([{ title: 'Bulaşık' }]);
    home.members.shift();
    await complete('Bulaşık');
    await seeTitle(tr.homeChoice.title);
  });
});

describe('"Gerektiğinde"', () => {
  test('bölümünde kalır, bir saniye dolu görünür, her kayıt ayrı geri alınır', async () => {
    await openToday([{ title: 'Ampul', repeat: 'as_needed', assignee: ADA }]);
    await complete('Ampul');
    await see(tr.task.done.me);
    expect(circle('Ampul')).toBeChecked();
    await complete('Ampul');
    await wait(1_100);
    expect(circle('Ampul')).not.toBeChecked();
    expect(server.count('complete_task')).toBe(1);

    await fireEvent.press(row('Ampul'));
    await press(tr.task.choose.together);
    await see(tr.task.done.together);
    await wait(1_100);
    await pull();
    expect(outline()).toEqual([tr.today.section.asNeeded, '- Ampul']);
    expect(screen.getByText(tr.task.done.me)).toBeTruthy();

    const [first] = screen.getAllByRole('button', { name: undoLabel('Ampul') });
    await fireEvent.press(first);
    await wait(50);
    gone(tr.task.done.me);
    expect(screen.getByText(tr.task.done.together)).toBeTruthy();
    expect(server.completions.map(({ undone }) => undone)).toEqual([true, false]);
  });
});

describe('geri alma', () => {
  test('H12.4: diğer kişi önce geri aldıysa hata yok', async () => {
    await openToday([{ title: 'Bulaşık' }], {
      before: () => void server.addCompletion(server.tasks[0], [CAN]),
    });
    server.completions[0].undone = true;
    await press(undoLabel('Bulaşık'));
    await see(fill(tr.today.remaining, { count: 1 }));
    expect(circle('Bulaşık')).not.toBeChecked();
  });

  test('E13: hata satırda, düğmesiz; görev tamamlanmış kalır', async () => {
    await openToday([{ title: 'Bulaşık' }], {
      before: () => void server.addCompletion(server.tasks[0], [ADA]),
    });
    server.completions[0].expired = true;
    await press(undoLabel('Bulaşık'));
    await see(tr.error.undoExpired);
    await wait(50);
    expect(circle('Bulaşık')).toBeChecked();
    expect(canUndo('Bulaşık')).toBe(false);
    expect(screen.queryByRole('button', { name: tr.common.retry })).toBeNull();
  });

  test('E8: satır tamamlanmış kalır, yeniden denenir', async () => {
    await openToday([{ title: 'Bulaşık' }]);
    await complete('Bulaşık');
    await see(tr.task.done.together);
    server.online = false;
    await press(undoLabel('Bulaşık'));
    await see(tr.error.offline);
    expect(circle('Bulaşık')).toBeChecked();
    server.online = true;
    await press(tr.common.retry);
    await see(fill(tr.today.remaining, { count: 1 }));
    gone(tr.error.offline);
  });

  test('H14.5: evden ayrılan kişinin adı yazmaz', async () => {
    const { home } = await openToday([{ title: 'Bulaşık' }], {
      before: () => void server.addCompletion(server.tasks[0], [CAN]),
    });
    home.members.pop();
    live.announce([ADA], 'household_changed');
    await see(fill(tr.task.done.other, { name: tr.task.formerMember }));
  });
});

describe('canlı eşitleme ve gün', () => {
  test('H12.5: diğer telefonda biten iş yerinde kalır, duyurulmaz; sekme dönünce taşınır', async () => {
    const { home } = await openToday([{ title: 'A' }, { title: 'B' }, { title: 'C' }]);
    await canCompletes(1);
    expect(circle('B')).toBeChecked();
    expect(screen.getByText(fill(tr.task.done.other, { name: 'Can' }))).toBeTruthy();
    // Alfabede başa gelecek görev bile bölümün sonuna eklenir.
    server.addTask(home.id, { title: 'AA' });
    live.announce([ADA], 'tasks_changed');
    await see('AA');
    expect(outline()).toEqual([tr.today.section.due, '- A', '- B', '- C', '- AA']);
    expect(said()).toEqual([]);

    await pressTab(tr.tab.tasks);
    await pressTab(tr.tab.today);
    await wait(300);
    const arranged = [
      tr.today.section.due,
      '- A',
      '- AA',
      '- C',
      tr.today.section.done,
      '- B',
    ];
    expect(outline()).toEqual(arranged);
  });

  test.each<[string, () => Promise<void>]>([
    ['aşağı çekince', pull],
    [
      'uygulama öne gelince',
      async () => {
        await appState('background', 'active');
        await wait(300);
      },
    ],
  ])('%s liste baştan dizilir', async (_name, refresh) => {
    await openToday([{ title: 'A' }, { title: 'B' }]);
    await complete('A');
    await see(tr.task.done.together);
    await refresh();
    expect(outline()).toEqual([tr.today.section.due, '- B', tr.today.section.done, '- A']);
  });

  test('H11.9: gün bitince liste kendiliğinden yeni güne geçer', async () => {
    await openToday([{ title: 'Bulaşık' }], {
      before: () => void (server.dayEndsAt = new Date(Date.now() + 60_000).toISOString()),
    });
    await complete('Bulaşık');
    await see(tr.today.allDone.title);
    live.drop();
    server.today = '2026-12-27';
    server.dayEndsAt = null;
    await wait(62_000);
    await see('27 Aralık Pazar');
    expect(circle('Bulaşık')).not.toBeChecked();
    expect(screen.getByText(fill(tr.today.remaining, { count: 1 }))).toBeTruthy();
  });

  test('H11.9: gün biterken okuma başarısızsa bağlantı gelince kendiliğinden yenilenir', async () => {
    await openToday([{ title: 'Bulaşık' }], {
      before: () => void (server.dayEndsAt = new Date(Date.now() + 60_000).toISOString()),
    });
    live.drop();
    server.online = false;
    server.today = '2026-12-27';
    server.dayEndsAt = null;
    await wait(150_000);
    await see(tr.error.offline);
    server.online = true;
    await wait(61_000);
    await see('27 Aralık Pazar');
    gone(tr.error.offline);
    const before = server.count('get_tasks');
    await wait(600_000);
    expect(server.count('get_tasks')).toBe(before);
  });

  test('telefonun saati ileriyse sunucu sürekli sorgulanmaz', async () => {
    await openToday([{ title: 'Bulaşık' }], {
      before: () => void (server.dayEndsAt = new Date(Date.now() - 3_600_000).toISOString()),
    });
    const before = server.count('get_tasks');
    for (let i = 0; i < 50; i++) await wait(100);
    expect(server.count('get_tasks')).toBe(before);
    await wait(60_000);
    expect(server.count('get_tasks')).toBe(before + 1);
  });
});

test('Android geri tuşu paneli kapatır', async () => {
  const { app } = await openToday([{ title: 'Bulaşık' }]);
  await fireEvent.press(row('Bulaşık'));
  const [modal] = screen.container.queryAll(({ props }) => !!props.onRequestClose);
  await act(async () => modal.props.onRequestClose());
  gone(tr.task.choose.me);
  expect(app.getPathname()).toBe('/today');
  expect(router.canGoBack()).toBe(false);
});
