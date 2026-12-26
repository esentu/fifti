import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Alert, Appearance, Share, StyleSheet } from 'react-native';

import { setLanguage } from '@/i18n';
import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { fakeFetch, server, storage, storeSession } from '@/testing/fake-supabase';
import { darkColors, lightColors, setAppearance } from '@/theme';

/** Telefonun ayarları; değişince uygulama gerçekteki gibi haber alır. */
const mockPhone = {
  settings: { languageCode: 'tr', scheme: 'light' as 'light' | 'dark' },
  listeners: new Set<() => void>(),
};
const mockUsePhone = () =>
  jest.requireActual<typeof import('react')>('react').useSyncExternalStore(
    (listener) => {
      mockPhone.listeners.add(listener);
      return () => mockPhone.listeners.delete(listener);
    },
    () => mockPhone.settings,
  );
const setPhone = (languageCode: string, scheme: 'light' | 'dark') => {
  mockPhone.settings = { languageCode, scheme };
  mockPhone.listeners.forEach((listener) => listener());
};

jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: mockUsePhone().languageCode }],
  useCalendars: () => [],
}));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockUsePhone().scheme,
}));
jest.mock('expo-secure-store', () => {
  const { storage: store } = jest.requireActual('@/testing/fake-supabase');
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    getItemAsync: async (key: string) => store.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
/** Sırasıyla görünüm ve dil listesinin satırları */
const rows = () => screen.getAllByRole('radio');
const checked = () =>
  rows().flatMap((row, index) => (row.props.accessibilityState.checked ? [index] : []));
const choose = (index: number) => fireEvent.press(rows()[index]);
const titleColor = (name: string) =>
  StyleSheet.flatten(screen.getByRole('header', { name }).props.style).color;

const systemViews = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
const originalFetch = globalThis.fetch;

beforeEach(() => {
  setPhone('tr', 'light');
  setAppearance('system');
  setLanguage('system');
  server.reset();
  systemViews.mockClear();
  globalThis.fetch = fakeFetch as typeof fetch;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  await cleanup();
  await getSupabase().auth.stopAutoRefresh();
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
});

/** Ada'nın evinden "Fifti ayarları"nı açar. */
async function openSettings(texts = tr) {
  storeSession(server.addAccount('ada@example.com', 'sifre-1234', 'Ada'));
  const home = server.addHousehold(['user-1']);
  const app = await renderRouter('./app');
  await seeTitle(texts.tab.today);
  await fireEvent.press(screen.getByRole('tab', { name: texts.tab.home }));
  await press(texts.settings.title);
  await seeTitle(texts.settings.title);
  return { app, home };
}

test.each([
  ['tr', tr],
  ['en', en],
])('metinler ve varsayılan seçim (%s)', async (language, texts) => {
  setPhone(language, 'light');
  const { app, home } = await openSettings(texts);
  expect(app.getPathname()).toBe('/settings');
  expect(screen.getByText(texts.settings.subtitle)).toBeTruthy();
  expect(rows().map((row) => row.props.accessibilityLabel)).toEqual([
    texts.settings.sameAsPhone,
    texts.settings.appearance.light,
    texts.settings.appearance.dark,
    texts.settings.sameAsPhone,
    'Türkçe',
    'English',
  ]);
  expect(rows().map((row) => row.props.accessibilityLanguage)).toEqual([
    undefined,
    undefined,
    undefined,
    undefined,
    'tr',
    'en',
  ]);
  expect(checked()).toEqual([0, 3]);
  expect(screen.queryAllByRole('tab')).toEqual([]);

  await press(texts.common.back);
  await seeTitle(home.name);
  expect(app.getPathname()).toBe('/home');
});

test('görünüm hemen uygulanır ve saklanır, telefonun ayarını izlemez', async () => {
  const { app } = await openSettings();
  expect(titleColor(tr.settings.title)).toBe(lightColors.text);

  await choose(2);
  expect(checked()).toEqual([2, 3]);
  expect(titleColor(tr.settings.title)).toBe(darkColors.text);
  expect(systemViews).toHaveBeenLastCalledWith('dark');
  expect(storage.get('fifti-appearance')).toBe('dark');
  expect(app.getPathname()).toBe('/settings');

  await act(async () => setPhone('tr', 'dark'));
  await choose(1);
  expect(titleColor(tr.settings.title)).toBe(lightColors.text);
  expect(systemViews).toHaveBeenLastCalledWith('light');

  await choose(0);
  expect(titleColor(tr.settings.title)).toBe(darkColors.text);
  expect(systemViews).toHaveBeenLastCalledWith('unspecified');
  expect(storage.get('fifti-appearance')).toBe('system');
});

test('dil hemen uygulanır: ekran, uyarı penceresi, tarih ve davet metni', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({
    action: 'dismissedAction',
    activityType: undefined,
  });
  const { app, home } = await openSettings();
  await choose(5);
  expect(app.getPathname()).toBe('/settings');
  expect(screen.getByRole('header', { name: en.settings.title })).toBeTruthy();
  expect(checked()).toEqual([0, 5]);
  expect(storage.get('fifti-language')).toBe('en');

  await press(en.common.back);
  await seeTitle(home.name);
  expect(screen.getByRole('tab', { name: en.tab.home })).toBeTruthy();
  expect(screen.getByText(/Saturday, January 2 at 14:30/)).toBeTruthy();
  await press(en.home.invite.share);
  expect(share.mock.lastCall![0]).toEqual({
    message: expect.stringContaining('Saturday, January 2 at 14:30'),
  });
  await press(en.homeDelete.action);
  expect(alert.mock.lastCall![0]).toBe(en.homeDelete.confirmTitle);
});

test('"Telefonla aynı" seçiliyken telefonun ayarı değişince uyar', async () => {
  await openSettings();
  await choose(5);
  await choose(3);
  await choose(2);
  await choose(0);
  await act(async () => setPhone('en', 'dark'));
  expect(titleColor(en.settings.title)).toBe(darkColors.text);
  await act(async () => setPhone('tr', 'light'));
  expect(titleColor(tr.settings.title)).toBe(lightColors.text);
});

test('seçimler çıkışta ve ev silinince kalır', async () => {
  const { home } = await openSettings();
  await choose(2);
  await choose(5);
  await press(en.common.back);
  await seeTitle(home.name);

  await press(en.homeDelete.action);
  await act(async () => {
    const confirm = alert.mock.lastCall![2]!.find(({ text }) => text === en.homeDelete.confirm);
    confirm!.onPress?.();
  });
  await seeTitle(en.homeChoice.title);
  await press(en.common.signOut);
  await seeTitle(en.signIn.title);
  expect(titleColor(en.signIn.title)).toBe(darkColors.text);
  expect(Object.fromEntries(storage)).toEqual({
    'fifti-appearance': 'dark',
    'fifti-language': 'en',
  });
});
