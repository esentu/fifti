import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, Alert, AppState } from 'react-native';

import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { live } from '@/testing/fake-socket';
import { forgetSection, placeSection, revealedSection } from '@/testing/fake-scroll';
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

const fill = (text: string, values: Record<string, string>) =>
  Object.entries(values).reduce((result, [key, value]) => result.replace(`%{${key}}`, value), text);
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const radio = (name: string) => screen.getByRole('radio', { name });
const choose = (name: string) => fireEvent.press(radio(name));
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const gone = (text: string) => expect(screen.queryByText(text)).toBeNull();
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const typeTitle = (text: string, texts = tr) =>
  fireEvent.changeText(screen.getByLabelText(texts.field.taskTitle.label), text);
const checked = () =>
  screen
    .getAllByRole('radio')
    .filter((item) => item.props.accessibilityState.checked)
    .map((item) => item.props.accessibilityLabel);
const rows = () =>
  screen
    .queryAllByRole('button')
    .filter((item) => item.props.accessibilityHint === tr.task.edit)
    .map((item) => item.props.accessibilityLabel);
const bodies = (name: string) =>
  server.requests.filter(({ path }) => path.includes(name)).map(({ body }) => body);

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
const answerAlert = (label: string) =>
  act(async () => alert.mock.lastCall![2]!.find(({ text }) => text === label)!.onPress?.());
const appStateListeners = new Set<(state: string) => void>();
const returnToApp = () =>
  act(async () => {
    for (const state of ['background', 'active']) appStateListeners.forEach((run) => run(state));
  });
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
  alert.mockClear();
  appStateListeners.clear();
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

/** Ada'nın oturumuyla "Görevler"i açar; `alone` değilse Can da evdedir. */
async function openTasks({ alone = false, tasks = [] as Tasks, texts = tr } = {}) {
  const ada = server.addAccount('ada@example.com', 'sifre-1234', 'Ada');
  const can = server.addAccount('can@example.com', 'sifre-1234', 'Can');
  storeSession(ada);
  const home = server.addHousehold(alone ? [ada] : [ada, can]);
  tasks.forEach((task) => server.addTask(home.id, task));
  const app = await renderRouter('./app');
  await seeTitle(texts.tab.today);
  await wait(50);
  await pressTab(texts.tab.tasks);
  await seeTitle(texts.tab.tasks);
  await wait(50);
  return { app, home, ada, can };
}

async function openAdd(options: Parameters<typeof openTasks>[0] = {}) {
  const opened = await openTasks(options);
  const texts = options.texts ?? tr;
  await press(options.tasks?.length ? texts.task.add : texts.today.empty.add);
  await seeTitle(texts.taskForm.addTitle);
  await wait(50);
  return opened;
}

async function openEdit(task: Tasks[number] = {}, options: Parameters<typeof openTasks>[0] = {}) {
  const opened = await openTasks({ ...options, tasks: [task] });
  await fireEvent.press(screen.getByHintText(tr.task.edit));
  await seeTitle(tr.taskForm.editTitle);
  await wait(50);
  return { ...opened, task: server.tasks[0] };
}

describe.each<[string, typeof tr]>([
  ['tr', tr],
  ['en', en],
])('metinler (%s)', (language, texts) => {
  beforeEach(() => setLanguage(language));

  test('H9.1, H9.2, H9.5: yalnızca başlıkla eklenir, ilk gün söylenir', async () => {
    const { app, home } = await openAdd({ texts });
    expect(checked()).toEqual([
      texts.task.repeat.weekly,
      texts.weekday.long.sat,
      texts.task.assignee.together,
      texts.task.difficulty.medium,
    ]);
    await typeTitle('  Çöp  ', texts);
    await press(texts.taskForm.add);
    await see(fill(texts.task.added, { date: texts.date.today }));
    expect(app.getPathname()).toBe('/tasks');
    expect(screen.getByText('Çöp')).toBeTruthy();
    expect(
      screen.getByText(fill(texts.task.repeat.weeklyOn, { day: texts.weekday.long.sat })),
    ).toBeTruthy();
    expect(bodies('create_task')).toEqual([
      {
        p_household_id: home.id,
        p_title: 'Çöp',
        p_difficulty: 'medium',
        p_repeat: 'weekly',
        p_weekday: 6,
        p_month_day: null,
        p_assignee_member_id: null,
        p_request_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      },
    ]);
  });
});

describe('ekleme', () => {
  test('"Bugün"den açılan form "Bugün"e döner; sekme değişince bilgi kalkar', async () => {
    const { app } = await openTasks();
    await pressTab(tr.tab.today);
    await seeTitle(tr.tab.today);
    await press(tr.today.empty.add);
    await seeTitle(tr.taskForm.addTitle);
    await typeTitle('Çöp');
    await choose(tr.weekday.long.sun);
    await press(tr.taskForm.add);
    const added = fill(tr.task.added, { date: tr.date.tomorrow });
    await see(added);
    expect(app.getPathname()).toBe('/today');
    await pressTab(tr.tab.tasks);
    await wait(50);
    gone(added);
    await pressTab(tr.tab.today);
    await wait(50);
    gone(added);
  });

  test.each([
    ['', tr.field.taskTitle.required],
    [' \u200b ', tr.field.taskTitle.required],
    ['a'.repeat(51), tr.field.taskTitle.tooLong],
  ])('H9.3: %j başlığı gönderilmez', async (title, message) => {
    await openAdd();
    await typeTitle(title);
    await press(tr.taskForm.add);
    await see(message);
    expect(server.count('create_task')).toBe(0);
    await typeTitle('Çöp');
    gone(message);
  });

  test('H9.4: ayda bir; kısa ay notu ve seçimlerin korunması', async () => {
    await openAdd();
    await choose(tr.weekday.long.mon);
    await choose(tr.task.repeat.monthly);
    const day = (value: number) => fill(tr.field.monthDay.dayLabel, { day: String(value) });
    expect(radio(day(26))).toBeChecked();
    gone(tr.field.monthDay.shortMonths);
    for (const value of [29, 30, 31]) {
      await choose(day(value));
      expect(screen.getByText(tr.field.monthDay.shortMonths)).toBeTruthy();
    }
    await choose(tr.task.repeat.weekly);
    expect(radio(tr.weekday.long.mon)).toBeChecked();
    await choose(tr.task.repeat.monthly);
    expect(radio(day(31))).toBeChecked();
    await typeTitle('Kira kontrolü');
    await press(tr.taskForm.add);
    await see(fill(tr.task.added, { date: '31 Aralık Perşembe' }));
    expect(bodies('create_task')[0]).toMatchObject({ p_weekday: null, p_month_day: 31 });
  });

  test('H9.7: tek üyeli evde "Birlikte"nin ne olacağı yazar', async () => {
    await openAdd({ alone: true });
    expect(screen.getByText(tr.task.assignee.togetherLater)).toBeTruthy();
    expect(radio(tr.task.assignee.me)).toBeTruthy();
  });

  test('sorumlu diğer kişi olabilir', async () => {
    const { can } = await openAdd();
    gone(tr.task.assignee.togetherLater);
    await typeTitle('Çöp');
    await choose('Can');
    await press(tr.taskForm.add);
    await see('Can');
    expect(server.tasks[0].assignee).toBe(can);
  });

  test('"Gerektiğinde": gün sorulmaz, nerede bulunacağı söylenir', async () => {
    await openAdd();
    await typeTitle('Ampul');
    await choose(tr.task.repeat.asNeeded);
    gone(tr.field.weekday.label);
    await press(tr.taskForm.add);
    await see(tr.task.addedAsNeeded);
    expect(rows()).toEqual([`Ampul, ${tr.task.repeat.asNeeded}, ${tr.task.assignee.together}`]);
  });

  test('H9.8: çift dokunuş tek istek gönderir', async () => {
    await openAdd();
    await typeTitle('Çöp');
    const release = hold();
    const add = button(tr.taskForm.add);
    await act(async () => {
      add.props.onClick?.({ stopPropagation() {} });
      add.props.onClick?.({ stopPropagation() {} });
    });
    await wait(10);
    expect(button(tr.taskForm.adding)).toBeBusy();
    expect(button(tr.common.cancel)).toBeEnabled();
    expect(radio(tr.task.repeat.daily)).toBeDisabled();
    await release();
    await see('Çöp');
    expect(server.count('create_task')).toBe(1);
    expect(server.tasks).toHaveLength(1);
  });

  test('E8: bilgiler kalır, aynı kimlikle yinelenen istek ikinci görev oluşturmaz', async () => {
    await openAdd();
    await typeTitle('Çöp');
    await choose(tr.task.difficulty.hard);
    server.lostReplies.add('create_task');
    await press(tr.taskForm.add);
    await see(tr.error.offline);
    expect(screen.getByLabelText(tr.field.taskTitle.label).props.value).toBe('Çöp');
    expect(radio(tr.task.difficulty.hard)).toBeChecked();

    server.lostReplies.clear();
    await press(tr.taskForm.add);
    await see(fill(tr.task.added, { date: tr.date.today }));
    const [first, second] = bodies('create_task');
    expect(second.p_request_id).toBe(first.p_request_id);
    expect(server.tasks).toHaveLength(1);
    expect(server.count('update_task')).toBe(0);
  });

  test('yanıtı kaybolan istekten sonra form değiştirilirse son hâli kaydedilir', async () => {
    await openAdd();
    await typeTitle('Çöp');
    server.lostReplies.add('create_task');
    await press(tr.taskForm.add);
    await see(tr.error.offline);
    server.lostReplies.clear();
    await typeTitle('Çöpü çıkar');
    await choose(tr.task.repeat.daily);
    await press(tr.taskForm.add);
    await see('Çöpü çıkar');
    expect(server.tasks).toHaveLength(1);
    expect(server.tasks[0]).toMatchObject({ title: 'Çöpü çıkar', repeat: 'daily' });
  });

  test('E9: sunucu hatasında form kalır', async () => {
    await openAdd();
    await typeTitle('Çöp');
    server.failures.set('create_task', { status: 500, body: { message: 'ham' } });
    await press(tr.taskForm.add);
    await see(tr.error.unexpected);
    expect(screen.getByLabelText(tr.field.taskTitle.label).props.value).toBe('Çöp');
  });

  test('E14: eş bu sırada ayrılmışsa seçim boşalır, öbür alanlar kalır', async () => {
    const { home } = await openAdd();
    await typeTitle('Çöp');
    await choose('Can');
    home.members.pop();
    await press(tr.taskForm.add);
    await see(tr.error.memberLeft);
    expect(screen.queryByRole('radio', { name: 'Can' })).toBeNull();
    expect(checked()).not.toContain(tr.task.assignee.together);
    expect(screen.getByLabelText(tr.field.taskTitle.label).props.value).toBe('Çöp');

    await press(tr.taskForm.add);
    await wait(50);
    expect(screen.getByText(tr.error.memberLeft)).toBeTruthy();
    expect(server.count('create_task')).toBe(1);

    await choose(tr.task.assignee.me);
    gone(tr.error.memberLeft);
    await press(tr.taskForm.add);
    await see(fill(tr.task.added, { date: tr.date.today }));
  });
});

test('ön seçim telefonun değil sunucunun gününden gelir', async () => {
  // Perşembe; ayın biri
  server.today = '2099-01-01';
  await openAdd();
  expect(radio(tr.weekday.long.thu)).toBeChecked();
  await choose(tr.task.repeat.monthly);
  expect(radio(fill(tr.field.monthDay.dayLabel, { day: '1' }))).toBeChecked();
});

test('E14: eşin ayrıldığı form açıkken öğrenilirse nedeni hemen yazar', async () => {
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
  const { home, can } = await openAdd();
  await typeTitle('Çöp');
  await choose('Can');
  say.mockClear();
  home.members.pop();
  live.announce(['user-1'], 'household_changed');
  await see(tr.error.memberLeft);
  expect(say.mock.calls.map(([message]) => message)).toEqual([tr.error.memberLeft]);
  expect(screen.queryByRole('radio', { name: 'Can' })).toBeNull();
  await press(tr.taskForm.add);
  expect(server.count('create_task')).toBe(0);
  await choose(tr.task.assignee.me);
  gone(tr.error.memberLeft);
  await press(tr.taskForm.add);
  await see(fill(tr.task.added, { date: tr.date.today }));
  expect(server.tasks[0].assignee).not.toBe(can);
});

describe('çıkış', () => {
  test('H8.3: vazgeç sormadan çıkar, kaydetmez', async () => {
    const { app } = await openAdd();
    await typeTitle('Çöp');
    await press(tr.common.cancel);
    await seeTitle(tr.tab.tasks);
    expect(app.getPathname()).toBe('/tasks');
    expect(alert).not.toHaveBeenCalled();
    expect(server.count('create_task')).toBe(0);
  });

  test('geri hareketi de çıkar', async () => {
    const { app } = await openAdd();
    await act(async () => router.back());
    expect(app.getPathname()).toBe('/tasks');
  });

  test('istek sürerken vazgeçilirse geç gelen yanıt ekranı bir daha değiştirmez', async () => {
    const { app } = await openAdd();
    await typeTitle('Çöp');
    const release = hold();
    await press(tr.taskForm.add);
    await press(tr.common.cancel);
    await pressTab(tr.tab.home);
    await release();
    await wait(100);
    expect(app.getPathname()).toBe('/home');
    await pressTab(tr.tab.tasks);
    await see('Çöp');
  });
});

describe('liste', () => {
  test('H10.1: sıra, tekrar, sorumlu ve gün', async () => {
    await openTasks({
      tasks: [
        { title: 'Ampul', repeat: 'as_needed' },
        { title: 'Süpürme', repeat: 'daily', assignee: 'user-2' },
        { title: 'Bulaşık', repeat: 'daily', assignee: 'user-1' },
        { title: 'Kira', repeat: 'monthly', month_day: 31 },
        {
          title: 'Çamaşır',
          repeat: 'weekly',
          weekday: 4,
          state: { status: 'overdue', due_on: '2026-12-24' },
        },
      ],
    });
    expect(rows()).toEqual([
      'Çamaşır, Haftada bir, perşembe, Birlikte, Gecikti: 24 Aralık Perşembe',
      'Bulaşık, Her gün, Sen, Sıradaki gün: bugün',
      'Süpürme, Her gün, Can, Sıradaki gün: bugün',
      'Kira, Ayda bir, ayın 31. günü, Birlikte, Sıradaki gün: 31 Aralık Perşembe',
      'Ampul, Gerektiğinde, Birlikte',
    ]);
  });

  test('satıra çift dokunuş tek form açar', async () => {
    const { app } = await openTasks({ tasks: [{}] });
    const row = screen.getByHintText(tr.task.edit);
    await act(async () => {
      row.props.onClick?.({ stopPropagation() {} });
      row.props.onClick?.({ stopPropagation() {} });
    });
    await seeTitle(tr.taskForm.editTitle);
    await act(async () => router.back());
    expect(app.getPathname()).toBe('/tasks');
  });

  test('ilk yüklemede boş hâl görünmez; bağlantı yoksa yeniden denenir', async () => {
    const ada = server.addAccount('ada@example.com', 'sifre-1234');
    storeSession(ada);
    server.addTask(server.addHousehold([ada]).id);
    server.failures.set('get_tasks', { status: 500, body: {} });
    await renderRouter('./app');
    await see(tr.error.unexpected);
    for (const text of [tr.today.empty.title, tr.today.nothing.title, tr.task.add]) gone(text);
    server.failures.clear();
    await press(tr.common.retry);
    await see(fill(tr.today.remaining, { count: '1' }));
    gone(tr.error.unexpected);
  });

  test('yenileme başarısızsa liste kalır, tek hata görünür', async () => {
    await openTasks({ tasks: [{}] });
    server.online = false;
    await returnToApp();
    await see(tr.error.offline);
    expect(screen.getAllByText(tr.error.offline)).toHaveLength(1);
    expect(rows()).toHaveLength(1);
  });

  test('ev değişince eski evin görevleri görünmez', async () => {
    const { home, ada, can } = await openTasks({ tasks: [{ title: 'Eski iş' }] });
    home.members.shift();
    const other = server.addHousehold([ada, can], { name: 'Yeni ev' });
    server.addTask(other.id, { title: 'Yeni iş' });
    await returnToApp();
    await see('Yeni iş');
    gone('Eski iş');
  });

  test('yeni evin listesi beklenirken eski liste görünmez', async () => {
    const { home, ada } = await openTasks({ tasks: [{ title: 'Eski iş' }] });
    home.members.shift();
    server.addTask(server.addHousehold([ada], { name: 'Yeni ev' }).id, { title: 'Yeni iş' });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    globalThis.fetch = (async (input: string, init: RequestInit) => {
      if (String(input).includes('get_tasks')) await held;
      return fakeFetch(input, init);
    }) as typeof fetch;
    await returnToApp();
    await wait(1_000);
    gone('Eski iş');
    gone('Yeni iş');
    expect(screen.getByLabelText(tr.common.loading)).toBeTruthy();
    await act(async () => release());
    await see('Yeni iş');
  });

  test('sekme açılınca liste yenilenir, ev bilgisi bir kez istenir', async () => {
    const { home } = await openTasks({ tasks: [{ title: 'İlk' }] });
    await wait(1_000);
    live.drop();
    server.addTask(home.id, { title: 'İkinci' });
    for (const name of [tr.tab.today, tr.tab.tasks, tr.tab.home]) {
      const before = server.count('get_my_household');
      await pressTab(name);
      await wait(50);
      expect(server.count('get_my_household')).toBe(before + 1);
      if (name !== tr.tab.home) expect(screen.getByText('İkinci')).toBeTruthy();
    }
  });

  test('ev değişince eski evin açık formu kapanır', async () => {
    const { app, home, ada } = await openEdit({ title: 'Eski iş' });
    home.members.shift();
    server.addHousehold([ada], { name: 'Yeni ev' });
    await returnToApp();
    await waitFor(() => expect(app.getPathname()).toBe('/today'));
    gone('Eski iş');
  });

  test('değişiklikten önce başlamış okumanın geç yanıtı listeyi eskitmez', async () => {
    const { home } = await openTasks({ tasks: [{ title: 'İlk' }] });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let waiting = true;
    globalThis.fetch = (async (input: string, init: RequestInit) => {
      const reply = await fakeFetch(input, init);
      if (waiting && String(input).includes('get_tasks')) {
        waiting = false;
        await held;
      }
      return reply;
    }) as typeof fetch;
    await returnToApp();
    server.addTask(home.id, { title: 'İkinci' });
    await returnToApp();
    await see('İkinci');
    await act(async () => release());
    await wait(50);
    expect(screen.getByText('İkinci')).toBeTruthy();
  });
});

describe('"Bugün" görev varken "görev yok" demez', () => {
  test.each<[string, Tasks, string[]]>([
    ['bugüne düşen iş', [{}, { repeat: 'as_needed' }], ['Kalan iş: 1']],
    [
      'yalnızca sonraki günler',
      [
        { title: 'Kira', repeat: 'monthly', month_day: 31 },
        { title: 'Ütü', repeat: 'weekly', weekday: 7 },
      ],
      [tr.today.nothing.title, 'Sıradaki: Ütü, yarın'],
    ],
    ['yalnızca "Gerektiğinde"', [{ repeat: 'as_needed' }], [tr.today.nothing.title]],
  ])('%s', async (_name, tasks, expected) => {
    await openTasks({ tasks });
    await pressTab(tr.tab.today);
    await wait(50);
    for (const text of ['26 Aralık Cumartesi', ...expected]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    gone(tr.today.empty.title);
  });
});

describe('düzenleme', () => {
  test('H10.2, H10.3: bilgiler dolu gelir, kural değişince not görünür', async () => {
    const { task } = await openEdit({ repeat: 'weekly', weekday: 4, difficulty: 'hard' });
    expect(checked()).toEqual([
      tr.task.repeat.weekly,
      tr.weekday.long.thu,
      tr.task.assignee.together,
      tr.task.difficulty.hard,
    ]);
    gone(tr.taskForm.ruleChange);
    await choose(tr.weekday.long.fri);
    expect(screen.getByText(tr.taskForm.ruleChange)).toBeTruthy();
    await choose(tr.weekday.long.thu);
    gone(tr.taskForm.ruleChange);
    await choose(tr.task.repeat.asNeeded);
    gone(tr.taskForm.ruleChange);
    await choose(tr.task.repeat.daily);
    expect(screen.getByText(tr.taskForm.ruleChange)).toBeTruthy();
    await typeTitle('Ütü');
    await press(tr.taskForm.save);
    await see(fill(tr.task.saved, { date: tr.date.today }));
    expect(task).toMatchObject({ title: 'Ütü', repeat: 'daily', weekday: null });
    expect(bodies('update_task')[0]).toEqual({
      p_task_id: task.id,
      p_title: 'Ütü',
      p_difficulty: 'hard',
      p_repeat: 'daily',
      p_weekday: null,
      p_month_day: null,
      p_assignee_member_id: null,
    });
  });

  test('H10.3: ayın günü değişince de not görünür', async () => {
    await openEdit({ repeat: 'monthly', month_day: 5 });
    const day = (value: number) => fill(tr.field.monthDay.dayLabel, { day: String(value) });
    gone(tr.taskForm.ruleChange);
    await choose(day(6));
    expect(screen.getByText(tr.taskForm.ruleChange)).toBeTruthy();
    await choose(day(5));
    gone(tr.taskForm.ruleChange);
  });

  test('H10.6, E12: görev silinmişse form kapanır, görev yeniden oluşmaz', async () => {
    const { app, task } = await openEdit();
    task.deleted = true;
    await press(tr.taskForm.save);
    await see(tr.error.taskDeleted);
    expect(app.getPathname()).toBe('/tasks');
    await wait(50);
    expect(rows()).toEqual([]);
    expect(screen.getByText(tr.today.empty.title)).toBeTruthy();
  });

  test('kişi evden çıkmışsa ev seçimi açılır', async () => {
    const { home } = await openEdit();
    home.members.shift();
    await press(tr.taskForm.save);
    await seeTitle(tr.homeChoice.title);
  });
});

describe('silme', () => {
  test('H10.4: onay ister, sonra listeden kalkar', async () => {
    const { task } = await openEdit({ title: 'Eski iş' });
    await press(tr.taskDelete.action);
    expect(alert.mock.lastCall!.slice(0, 2)).toEqual([
      tr.taskDelete.confirmTitle,
      fill(tr.taskDelete.confirmBody, { task: 'Eski iş' }),
    ]);
    expect(server.count('delete_task')).toBe(0);
    await answerAlert(tr.taskDelete.action);
    await see(tr.taskDelete.done);
    expect(task.deleted).toBe(true);
    gone('Eski iş');
  });

  test('soru açıkken ev değişirse onay eski evin görevini silmez', async () => {
    const { app, home, ada, task } = await openEdit({ title: 'Eski iş' });
    await press(tr.taskDelete.action);
    home.members.shift();
    server.addHousehold([ada], { name: 'Yeni ev' });
    await returnToApp();
    await waitFor(() => expect(app.getPathname()).toBe('/today'));
    await answerAlert(tr.taskDelete.action);
    await wait(50);
    expect(server.count('delete_task')).toBe(0);
    expect(task.deleted).toBe(false);
  });

  test('zaten silinmiş görevde sonuç aynı', async () => {
    const { task } = await openEdit();
    task.deleted = true;
    await press(tr.taskDelete.action);
    await answerAlert(tr.taskDelete.action);
    await see(tr.taskDelete.done);
  });

  test('E8: form açık kalır, yeniden denenir', async () => {
    const { app } = await openEdit();
    server.online = false;
    await press(tr.taskDelete.action);
    await answerAlert(tr.taskDelete.action);
    await see(tr.error.offline);
    expect(app.getPathname()).toBe('/task-form');
    server.online = true;
    await press(tr.taskDelete.action);
    await answerAlert(tr.taskDelete.action);
    await see(tr.taskDelete.done);
  });
});

test('#84: silme hatası ve düğmesi alt çubuğun arkasında kalmaz', async () => {
  await openEdit();
  const scrolledTo = await placeSection({ scrolledBy: 300, top: 520, height: 180 });
  server.online = false;
  await press(tr.taskDelete.action);
  await answerAlert(tr.taskDelete.action);
  await see(tr.error.offline);
  // Bölümün sonu (700), 16 boşlukla 600'e çıkar.
  expect(scrolledTo()).toBe(300 + 116);
  const section = within(revealedSection());
  expect(section.getByText(tr.error.offline)).toBeTruthy();
  expect(section.getByRole('button', { name: tr.taskDelete.action })).toBeTruthy();
});

test.each<[string, () => Promise<void>, string]>([
  ['kayıt', () => press(tr.taskForm.save), 'Kaydedildi. Sıradaki gün: bugün.'],
  [
    'silme',
    async () => {
      await press(tr.taskDelete.action);
      await answerAlert(tr.taskDelete.action);
    },
    tr.taskDelete.done,
  ],
])('#83: %s sonucu, liste aşağı kaydırılmışken de görünür', async (_name, finish, message) => {
  await openEdit();
  const scrolledTo = await placeSection({ scrolledBy: 1_000, top: -700, height: 60 });
  await finish();
  await see(message);
  expect(scrolledTo()).toBe(300 - 16);
});

test.each<[string, () => Promise<void>, string, string[]]>([
  [
    'kayıt',
    async () => {
      await typeTitle('Ütü');
      await press(tr.taskForm.save);
    },
    fill(tr.task.saved, { date: tr.date.today }),
    ['Ütü'],
  ],
  [
    'silme',
    async () => {
      await press(tr.taskDelete.action);
      await answerAlert(tr.taskDelete.action);
    },
    tr.taskDelete.done,
    [],
  ],
])(
  '#90: vazgeçilen formun geç gelen %s yanıtı listeye işlenir, ekran yerinde kalır',
  async (_name, send, message, titles) => {
    const { app } = await openEdit({ title: 'Eski iş' });
    const release = hold();
    await send();
    await press(tr.common.cancel);
    await seeTitle(tr.tab.tasks);
    const scrolledTo = await placeSection({ scrolledBy: 1_000, top: -700, height: 60 });
    await release();
    await wait(50);
    expect(app.getPathname()).toBe('/tasks');
    expect(rows().map((label) => label.split(',')[0])).toEqual(titles);
    expect(scrolledTo()).toBeUndefined();
    gone(message);
  },
);

describe('son tamamlama', () => {
  const undoLabel = fill(tr.task.undoLabel, { task: 'Çamaşır' });
  /** `completions`: eskiden yeniye */
  async function openCompleted(
    ...completions: [people: string[], values?: Parameters<typeof server.addCompletion>[2]][]
  ) {
    const opened = await openTasks({ tasks: [{ repeat: 'daily' }] });
    const [task] = server.tasks;
    const items = completions.map((item) => server.addCompletion(task, ...item));
    await returnToApp();
    await wait(50);
    await fireEvent.press(screen.getByHintText(tr.task.edit));
    await seeTitle(tr.taskForm.editTitle);
    await wait(50);
    return { ...opened, task, items };
  }

  test('hiç tamamlanmadıysa yazar; yeni görevde kart yok', async () => {
    await openCompleted();
    expect(screen.getByText(tr.taskForm.last.none)).toBeTruthy();
    expect(screen.queryByRole('button', { name: undoLabel })).toBeNull();
    await press(tr.common.cancel);
    await press(tr.task.add);
    await seeTitle(tr.taskForm.addTitle);
    gone(tr.taskForm.last.title);
  });

  test('H12.1: geri alınır, önceki kayıt görünür, yazılanlar kalır', async () => {
    // Saat telefonun değil evin diliminde yazılır.
    server.timezone = 'America/New_York';
    const { items } = await openCompleted(
      [['user-2'], { on: '2026-12-25', dueOn: '2026-12-25', completedAt: '2026-12-25T22:30:00Z' }],
      [['user-1', 'user-2']],
    );
    expect(screen.getByText(tr.task.done.together)).toBeTruthy();
    expect(screen.getByText('26 Aralık Cumartesi 05:30')).toBeTruthy();
    await typeTitle('Yeni ad');
    await press(undoLabel);
    await see(tr.task.undone);
    expect(items.map(({ undone }) => undone)).toEqual([false, true]);
    expect(screen.getByText(fill(tr.task.done.other, { name: 'Can' }))).toBeTruthy();
    expect(screen.getByText('25 Aralık Cuma 17:30')).toBeTruthy();
    expect(screen.getByLabelText(tr.field.taskTitle.label).props.value).toBe('Yeni ad');
  });

  test('24 saat geçtiyse düğme kapalıdır, nedeni yazar', async () => {
    await openCompleted([['user-1'], { expired: true }]);
    expect(button(undoLabel)).toBeDisabled();
    expect(screen.getByText(tr.taskForm.last.expired)).toBeTruthy();
  });

  test('E13: süre bu arada dolduysa hata yazar, düğme kapanır', async () => {
    const { items } = await openCompleted([['user-1']]);
    items[0].expired = true;
    await press(undoLabel);
    await see(tr.error.undoExpired);
    expect(button(undoLabel)).toBeDisabled();
    gone(tr.taskForm.last.expired);
  });

  test('E8: hata kartta, yeniden basınca geri alınır', async () => {
    const { items } = await openCompleted([['user-1']]);
    server.online = false;
    await press(undoLabel);
    await see(tr.error.offline);
    server.online = true;
    await press(undoLabel);
    await see(tr.task.undone);
    expect(items[0].undone).toBe(true);
    expect(screen.getByText(tr.taskForm.last.none)).toBeTruthy();
  });

  const thanksLabel = fill(tr.thanks.actionLabel, { task: 'Çamaşır' });
  const gameOn = (enabled = true) => server.setGame(server.households[0].id, enabled);
  /** Can'ın dün yaptığı iş, oyunlaştırma açıkken */
  const openThankable = async () => {
    const opened = await openTasks({ tasks: [{ repeat: 'daily' }] });
    gameOn();
    const values = { on: '2026-12-25', dueOn: '2026-12-25' };
    const item = server.addCompletion(server.tasks[0], ['user-2'], values);
    await returnToApp();
    await wait(50);
    await fireEvent.press(screen.getByHintText(tr.task.edit));
    await seeTitle(tr.taskForm.editTitle);
    await wait(50);
    return { ...opened, item };
  };

  test('H28.3: dünkü işe karttan teşekkür edilir, puanı yazar', async () => {
    const { item } = await openThankable();
    expect(screen.getByText('Can yaptı, 10 puan')).toBeTruthy();
    await press(thanksLabel);
    await see(tr.thanks.sent);
    expect(item.thankedBy).toBe('user-1');
    expect(screen.getByText('Can yaptı, 12 puan')).toBeTruthy();
    expect(screen.queryByRole('button', { name: thanksLabel })).toBeNull();
    expect(button(undoLabel)).toBeEnabled();
  });

  test('teşekkürün hatası kartta, yeniden denenir', async () => {
    await openThankable();
    server.online = false;
    await press(thanksLabel);
    await see(tr.error.offline);
    server.online = true;
    await press(tr.common.retry);
    await see(tr.thanks.sent);
    gone(tr.error.offline);
  });

  test('#124: teşekkürün eski hatası oyun kapanınca kalkar, açılınca geri gelmez', async () => {
    await openThankable();
    server.failures.set('thank_completion', { status: 500, body: {} });
    await press(thanksLabel);
    await see(tr.error.unexpected);
    gameOn(false);
    await returnToApp();
    await wait(300);
    gone(tr.error.unexpected);
    gameOn();
    await returnToApp();
    await wait(300);
    expect(button(thanksLabel)).toBeTruthy();
    gone(tr.error.unexpected);
  });

  test('H28.3: süre dolduysa yazar, düğme kalkar', async () => {
    const { item } = await openThankable();
    item.expired = true;
    await press(thanksLabel);
    await see(tr.thanks.expired);
    await wait(50);
    expect(screen.queryByRole('button', { name: thanksLabel })).toBeNull();
    expect(screen.queryByRole('button', { name: tr.common.retry })).toBeNull();
  });

  test('teşekkür alan kişide ayrı satırda yazar; oyun kapanınca puanla birlikte kalkar', async () => {
    const { item } = await openThankable();
    Object.assign(item, { people: ['user-1'], thankedBy: 'user-2' });
    await returnToApp();
    await see(tr.thanks.received);
    expect(screen.getByText('Sen yaptın, 12 puan')).toBeTruthy();
    gameOn(false);
    await returnToApp();
    await see(tr.task.done.me);
    gone(tr.thanks.received);
    expect(screen.queryByText(/puan/)).toBeNull();
  });

  test('H26.1: zorlukların puanı yalnızca oyun açıkken', async () => {
    await openThankable();
    expect(screen.getByRole('radio', { name: 'Kolay, 5 puan' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Orta, 10 puan' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Zor, 20 puan' })).toBeTruthy();
    gameOn(false);
    await returnToApp();
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Orta' })).toBeTruthy());
  });
});

test('ev kurulurken telefonun saat dilimi gönderilir', async () => {
  storeSession(server.addAccount('ada@example.com', 'sifre-1234'));
  await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await press(tr.homeChoice.createTitle);
  await seeTitle(tr.homeCreate.title);
  await fireEvent.changeText(screen.getByLabelText(tr.field.homeName.label), 'Yeni ev');
  await choose(tr.home.type.couple);
  await press(tr.homeCreate.submit);
  await seeTitle(tr.tab.today);
  expect(bodies('create_household')[0].p_timezone).toBe('Europe/Berlin');
});
