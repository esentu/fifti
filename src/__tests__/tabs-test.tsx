import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, Alert, AppState, ScrollView, StyleSheet } from 'react-native';

import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { fakeFetch, server, storeSession } from '@/testing/fake-supabase';
import { spacing } from '@/theme';

const mockInsets = { top: 47, right: 0, bottom: 34, left: 0 };
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  const { createElement } = jest.requireActual('react');
  return {
    ...actual,
    useSafeAreaInsets: () => mockInsets,
    SafeAreaInsetsContext: {
      ...actual.SafeAreaInsetsContext,
      Consumer: ({ children }: { children: (insets: typeof mockInsets) => unknown }) =>
        createElement(actual.SafeAreaInsetsContext.Consumer, null, () => children(mockInsets)),
    },
  };
});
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

const tab = (name: string) => screen.getByRole('tab', { name });
const pressTab = (name: string) => fireEvent.press(tab(name));
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const labels = (role: string) =>
  screen.queryAllByRole(role as 'button').map((item) => item.props.accessibilityLabel);

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
const appStateListeners = new Set<(state: string) => void>();
const originalFetch = globalThis.fetch;

beforeEach(() => {
  server.reset();
  setLanguage('tr');
  globalThis.fetch = fakeFetch as typeof fetch;
  appStateListeners.clear();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListeners.add(listener as (state: string) => void);
    return { remove: () => appStateListeners.delete(listener as (state: string) => void) };
  });
});

afterEach(async () => {
  await cleanup();
  await getSupabase().auth.stopAutoRefresh();
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
});

/** Ada'nın evinde "Bugün"ü açar; `full` ise Can da evdedir. */
async function openToday({ full = false, texts = tr } = {}) {
  const ada = server.addAccount('ada@example.com', 'sifre-1234', 'Ada');
  const can = server.addAccount('can@example.com', 'sifre-1234', 'Can');
  storeSession(ada);
  const home = server.addHousehold(full ? [ada, can] : [ada]);
  const app = await renderRouter('./app');
  await seeTitle(texts.tab.today);
  await waitFor(() => expect(screen.getByText(texts.today.empty.title)).toBeTruthy());
  return { app, home, can };
}

const pull = () => {
  const [control] = screen.container.queryAll(({ type }) => type === 'RCTRefreshControl');
  return fireEvent(control, 'refresh');
};
const confirmDelete = () =>
  act(async () => {
    const confirm = alert.mock.lastCall![2]!.find(({ text }) => text === tr.homeDelete.confirm);
    confirm!.onPress?.();
  });
const returnToApp = () =>
  act(async () => {
    for (const state of ['background', 'active']) appStateListeners.forEach((run) => run(state));
  });

describe.each([
  ['tr', tr],
  ['en', en],
])('metinler (%s)', (language, texts) => {
  beforeEach(() => setLanguage(language));

  test('H16.1: dört sekme, seçili sekme ekran okuyucuya bildirilir', async () => {
    const { app } = await openToday({ texts });
    expect(labels('tab')).toEqual([
      texts.tab.today,
      texts.tab.tasks,
      texts.tab.expenses,
      texts.tab.home,
    ]);
    expect(app.getPathname()).toBe('/today');
    expect(tab(texts.tab.today)).toBeSelected();
    expect(tab(texts.tab.tasks)).not.toBeSelected();
    expect(screen.getByText(texts.today.empty.title)).toBeTruthy();
    expect(screen.getByText(texts.today.empty.body)).toBeTruthy();

    await pressTab(texts.tab.tasks);
    await seeTitle(texts.tab.tasks);
    expect(tab(texts.tab.tasks)).toBeSelected();
    expect(tab(texts.tab.today)).not.toBeSelected();
    expect(screen.getByText(texts.today.empty.title)).toBeTruthy();
    expect(screen.getByText(texts.tasks.empty.body)).toBeTruthy();
    expect(labels('button')).toEqual([texts.today.empty.add]);
  });

  test('H8.1: ev kuran, "Bugün"den tek dokunuşla davet koduna ulaşır', async () => {
    const { app, home } = await openToday({ texts });
    expect(labels('button')).toEqual([texts.today.invite.title, texts.today.empty.add]);
    expect(screen.getByText(texts.today.invite.body)).toBeTruthy();
    await press(texts.today.invite.title);
    await seeTitle(home.name);
    expect(app.getPathname()).toBe('/home');
    expect(tab(texts.tab.home)).toBeSelected();
    expect(screen.getByText(home.invite.code)).toBeTruthy();
    expect(screen.getByRole('button', { name: texts.common.signOut })).toBeTruthy();
  });
});

describe('"Bugün"', () => {
  test('iki üyeli evde davet kartı yok', async () => {
    await openToday({ full: true });
    expect(labels('button')).toEqual([tr.today.empty.add]);
  });

  test('ikinci kişi katılınca, uygulama öne gelince davet kartı kalkar', async () => {
    const { home, can } = await openToday();
    home.members.push(can);
    await returnToApp();
    await waitFor(() => expect(labels('button')).toEqual([tr.today.empty.add]));
  });

  test('kapalı sekmede beliren mesaj okunmaz, "Ev" açılınca bir kez okunur', async () => {
    const { home } = await openToday();
    await pressTab(tr.tab.home);
    await wait(100);
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockClear();
    let release = () => {};
    server.gate = new Promise((resolve) => (release = resolve));
    await press(tr.home.invite.renew);
    await pressTab(tr.tab.tasks);
    await act(async () => release());
    await wait(100);
    // "Ev" arka planda yeni kodu aldı ama okunmadı.
    expect(
      screen.getByText(tr.home.invite.renewed, { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(say).not.toHaveBeenCalled();
    for (const name of [tr.tab.home, tr.tab.today, tr.tab.home]) {
      await pressTab(name);
      await wait(100);
    }
    await seeTitle(home.name);
    expect(say.mock.calls.map(([message]) => message)).toEqual([tr.home.invite.renewed]);
  });

  test.each([
    ['E10', tr.error.deleteHomeFull, () => press(tr.homeDelete.action).then(confirmDelete)],
    ['E11', tr.error.renewHomeFull, () => press(tr.home.invite.renew)],
  ])('%s mesajı yalnızca "Ev"de görünür', async (_no, message, reject) => {
    const { home, can } = await openToday();
    await pressTab(tr.tab.home);
    await wait(100);
    home.members.push(can);
    await reject();
    await waitFor(() => expect(screen.getByText(message)).toBeTruthy());
    await pressTab(tr.tab.today);
    await wait(100);
    expect(screen.queryByText(message)).toBeNull();
    // Sekme açılınca ev yeniden okunur; ev iki kişilik kaldıkça mesaj durur.
    await pressTab(tr.tab.home);
    await wait(100);
    expect(screen.getByText(message)).toBeTruthy();
    server.leave(can);
    await returnToApp();
    await wait(100);
    expect(screen.queryByText(message)).toBeNull();
  });

  test.each([
    ['E10', tr.error.deleteHomeFull, tr.homeLeave.hint, tr.homeDelete.action],
    ['E11', tr.error.renewHomeFull, tr.home.invite.full, tr.home.manage],
  ])('%s mesajı basılan düğmenin bölümündedir', async (no, message, above, below) => {
    const { home, can } = await openToday();
    await pressTab(tr.tab.home);
    await wait(100);
    home.members.push(can);
    if (no === 'E10') await press(tr.homeDelete.action).then(confirmDelete);
    else await press(tr.home.invite.renew);
    await waitFor(() => expect(screen.getByText(above)).toBeTruthy());
    const texts = screen.getAllByText(/./).map((item) => item.props.children);
    const at = texts.indexOf(message);
    expect([texts[at - 1], texts[at + 1]]).toEqual([above, below]);
  });

  test('kod yenilenirken sekme değişince ev bilgisi istenmez', async () => {
    const { home } = await openToday();
    await pressTab(tr.tab.home);
    await wait(100);
    const before = server.count('get_my_household');
    let release = () => {};
    server.gate = new Promise((resolve) => (release = resolve));
    await press(tr.home.invite.renew);
    for (const name of [tr.tab.today, tr.tab.home]) {
      await pressTab(name);
      await wait(100);
    }
    expect(server.count('get_my_household')).toBe(before);
    await act(async () => release());
    await waitFor(() => expect(screen.getByText(tr.home.invite.renewed)).toBeTruthy());
    expect(screen.getByText(home.invite.code)).toBeTruthy();
  });

  test('aşağı çekince ikinci kişi görünür', async () => {
    const { home, can } = await openToday();
    await wait(50);
    home.members.push(can);
    await pull();
    await waitFor(() => expect(labels('button')).toEqual([tr.today.empty.add]));
  });

  test.each([
    ['aşağı çekince', () => pull()],
    ['uygulama öne gelince', () => returnToApp()],
  ])('%s yenileme başarısızsa hata üstte, yeniden denenir', async (_name, refresh) => {
    const { home, can } = await openToday();
    await wait(50);
    server.online = false;
    await refresh();
    await waitFor(() => expect(screen.getByText(tr.error.offline)).toBeTruthy());
    expect(labels('button')).toEqual([
      tr.common.retry,
      tr.today.invite.title,
      tr.today.empty.add,
    ]);

    server.online = true;
    home.members.push(can);
    await press(tr.common.retry);
    await waitFor(() => expect(labels('button')).toEqual([tr.today.empty.add]));
    expect(screen.queryByText(tr.error.offline)).toBeNull();
  });
});

describe('gezinme', () => {
  test('geri hareketi "Bugün"e döner, oradan başka ekrana gitmez', async () => {
    const { app } = await openToday();
    for (const name of [tr.tab.tasks, tr.tab.expenses, tr.tab.home]) {
      await pressTab(tr.tab.tasks);
      await pressTab(name);
      await act(async () => router.back());
      expect(app.getPathname()).toBe('/today');
      expect(router.canGoBack()).toBe(false);
    }
  });

  test('H8.5: çıkıştan sonra sekmelere dönülemez, yeniden girince "Bugün" açılır', async () => {
    const { app } = await openToday();
    await pressTab(tr.tab.tasks);
    await pressTab(tr.tab.home);
    await press(tr.common.signOut);
    await seeTitle(tr.signIn.title);
    expect(router.canGoBack()).toBe(false);
    expect(labels('tab')).toEqual([]);
    for (const path of ['/today', '/tasks', '/expenses', '/home'] as const) {
      await act(async () => router.navigate(path));
      expect(app.getPathname()).toBe('/sign-in');
    }

    await fireEvent.changeText(screen.getByLabelText(tr.field.email.label), 'ada@example.com');
    await fireEvent.changeText(screen.getByLabelText(tr.field.password.label), 'sifre-1234');
    await press(tr.signIn.submit);
    await seeTitle(tr.tab.today);
    expect(app.getPathname()).toBe('/today');
  });

  test('H8.5: ev silmeden sonra sekmelere dönülemez, yeni ev "Bugün"ü açar', async () => {
    const { app } = await openToday();
    await pressTab(tr.tab.home);
    await press(tr.homeDelete.action);
    await confirmDelete();
    await seeTitle(tr.homeChoice.title);
    expect(router.canGoBack()).toBe(false);
    for (const path of ['/today', '/tasks', '/expenses', '/home'] as const) {
      await act(async () => router.navigate(path));
      expect(app.getPathname()).toBe('/home-choice');
    }

    await press(tr.homeChoice.createTitle);
    await seeTitle(tr.homeCreate.title);
    await fireEvent.changeText(screen.getByLabelText(tr.field.homeName.label), 'Yeni ev');
    await fireEvent.press(screen.getByRole('radio', { name: tr.home.type.couple }));
    await press(tr.homeCreate.submit);
    await seeTitle(tr.tab.today);
    expect(app.getPathname()).toBe('/today');
    expect(router.canGoBack()).toBe(false);
  });

  test('sekme değişince ekran okuyucu odağı yeni başlığa gelir', async () => {
    await openToday();
    await wait(1_000);
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockClear();
    for (const name of [tr.tab.tasks, tr.tab.today]) {
      await pressTab(name);
      await wait(1_000);
    }
    expect(focus).toHaveBeenCalledTimes(2);
  });

  test('yalnızca seçili sekmeye yeniden dokununca ekran başa kayar', async () => {
    await openToday();
    // Taklit ScrollView'larda bu işlev ortaktır.
    const { scrollTo } = new (ScrollView as any)({}) as { scrollTo: jest.Mock };
    scrollTo.mockClear();
    await pressTab(tr.tab.tasks);
    await wait(100);
    expect(scrollTo).not.toHaveBeenCalled();
    await pressTab(tr.tab.tasks);
    await wait(100);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
  });
});

test('alt güvenli alan bir kez eklenir', async () => {
  await openToday();
  const [scroll] = screen.container.queryAll(({ type }) => type === 'RCTScrollView');
  expect(StyleSheet.flatten(scroll.props.contentContainerStyle).paddingBottom).toBe(spacing.lg);
  const [bar] = screen.container.queryAll((item) => item.props.accessibilityRole === 'tablist');
  expect(StyleSheet.flatten(bar.props.style).paddingBottom).toBe(mockInsets.bottom);
});
