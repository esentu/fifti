import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Alert, Appearance, Share, StyleSheet } from 'react-native';

import { setLanguage } from '@/i18n';
import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { live } from '@/testing/fake-socket';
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
/** Sırasıyla görünüm ve dil listesinin satırları; evi olanda üstlerinde oyunlaştırma listesi vardır. */
const rows = () => screen.getAllByRole('radio').slice(-6);
const checked = () =>
  rows().flatMap((row, index) => (row.props.accessibilityState.checked ? [index] : []));
const choose = (index: number) => fireEvent.press(rows()[index]);
const titleColor = (name: string) =>
  StyleSheet.flatten(screen.getByRole('header', { name }).props.style).color;

const nameField = (texts = tr) => screen.getByLabelText(texts.field.memberName.label);
const typeName = (name: string) => fireEvent.changeText(nameField(), name);
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const gone = (text: string) => expect(screen.queryByText(text)).toBeNull();
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));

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
  // Canlı bağlantı kapanır; sonraki testin bağlantısı onu beklemez.
  await jest.advanceTimersByTimeAsync(1_000);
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
  // "Yalnızca bu telefon" açıklaması adın altında, görünüm ve dilin üstünde
  expect(
    screen
      .getAllByText(/./)
      .map((item) => item.props.children)
      .filter((text) =>
        [
          texts.settings.name.save,
          texts.settings.phone,
          texts.settings.subtitle,
          texts.settings.appearance.label,
        ].includes(text),
      ),
  ).toEqual([
    texts.settings.name.save,
    texts.settings.phone,
    texts.settings.subtitle,
    texts.settings.appearance.label,
  ]);
  expect(nameField(texts).props.accessibilityHint).toBe(texts.field.memberName.hint);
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

/** Adı geçen isteğin yanıtı, dönen işlev çağrılana kadar bekler; sunucu isteği hemen işler. */
function holdReply(name: string) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let waiting = true;
  const next = globalThis.fetch;
  globalThis.fetch = (async (input: string, init: RequestInit) => {
    const reply = await next(input, init);
    if (waiting && String(input).includes(name)) {
      waiting = false;
      await held;
    }
    return reply;
  }) as typeof fetch;
  return () => act(async () => release());
}

describe('görünen ad', () => {
  /** Ada ile Can'ın evi; Can'ın telefonu da aynı sahte sunucuyu görür. */
  async function openWithCan() {
    const opened = await openSettings();
    server.addAccount('can@example.com', 'sifre-1234', 'Can');
    opened.home.members.push('user-2');
    await wait(1_000);
    return opened;
  }
  const requests = () => server.count('update_display_name');

  test('alan evdeki güncel adla açılır, kayıttaki eski ad kullanılmaz', async () => {
    await openSettings();
    expect(nameField().props.value).toBe('Ada');
  });

  test('kaydedilen ad canlı bağlantı kopukken de her yerde görünür', async () => {
    const { home } = await openWithCan();
    const task = server.addTask(home.id, { title: 'Çöp' });
    server.addCompletion(task, ['user-1']);
    live.drop();
    await typeName('  Adacığım ');
    expect(requests()).toBe(0);
    await press(tr.settings.name.save);
    await see(tr.settings.name.saved);
    expect(nameField().props.value).toBe('Adacığım');
    expect(screen.getByRole('button', { name: tr.settings.name.save })).toBeEnabled();
    const reads = server.count('get_tasks');
    await wait(1_000);
    expect(server.count('get_tasks')).toBe(reads + 1);

    // Form yeniden kullanılır.
    await typeName('Ada B');
    gone(tr.settings.name.saved);
    await fireEvent(nameField(), 'submitEditing');
    await see(tr.settings.name.saved);
    await press(tr.common.back);
    await waitFor(() => expect(screen.getByLabelText('Ada B, sen')).toBeTruthy());
  });

  test('kendi haberi ve yanıtı tek yenilemede birleşir', async () => {
    await openWithCan();
    const before = server.count('get_my_household');
    await typeName('Defne');
    await press(tr.settings.name.save);
    await wait(1_000);
    expect(server.count('get_my_household')).toBe(before + 1);
  });

  test('eşin değişen adı açık ekranda canlı görünür', async () => {
    const { home } = await openWithCan();
    await press(tr.common.back);
    await seeTitle(home.name);
    await waitFor(() => expect(screen.getByLabelText('Can')).toBeTruthy());
    server.accounts.get('can@example.com')!.name = 'Cancan';
    live.announce(home.members, 'household_changed');
    await waitFor(() => expect(screen.getByLabelText('Cancan')).toBeTruthy());
  });

  test('ad başka telefondan değişirse alan da değişir, yazılan taslak ezilmez', async () => {
    await openWithCan();
    const change = async (name: string) => {
      server.accounts.get('ada@example.com')!.name = name;
      live.announce(['user-1'], 'household_changed');
      await wait(1_000);
    };
    await change('Ada 2');
    expect(nameField().props.value).toBe('Ada 2');
    await typeName('Taslak');
    await change('Ada 3');
    expect(nameField().props.value).toBe('Taslak');
  });

  test.each([
    ['   ', tr.field.memberName.required],
    ['a'.repeat(21), tr.field.memberName.tooLong],
  ])('kural kayıttakiyle aynı (%j)', async (name, message) => {
    await openSettings();
    await typeName(name);
    await press(tr.settings.name.save);
    await see(message);
    expect(requests()).toBe(0);
    await typeName('Ada');
    gone(message);
  });

  test('E8: ad eski hâlinde kalır, yazılan durur, yeniden denenir', async () => {
    await openWithCan();
    server.online = false;
    await typeName('Defne');
    await press(tr.settings.name.save);
    await see(tr.error.offline);
    await wait(1_000);
    expect(nameField().props.value).toBe('Defne');
    expect(server.accounts.get('ada@example.com')!.name).toBe('Ada');
    gone(tr.settings.name.saved);
    server.online = true;
    await press(tr.common.retry);
    await see(tr.settings.name.saved);
    gone(tr.error.offline);
    expect(server.accounts.get('ada@example.com')!.name).toBe('Defne');
  });

  test('ad değiştirilmeden gönderilip başarısız olursa kaydedildi yazmaz', async () => {
    await openWithCan();
    server.online = false;
    await press(tr.settings.name.save);
    await see(tr.error.offline);
    await wait(1_000);
    expect(screen.getByText(tr.error.offline)).toBeTruthy();
    gone(tr.settings.name.saved);
  });

  test('kaydedilen ad yeniden gönderilip başarısız olursa önceki sonuç kalkar', async () => {
    await openWithCan();
    await typeName('Defne');
    await press(tr.settings.name.save);
    await see(tr.settings.name.saved);
    server.online = false;
    await press(tr.settings.name.save);
    await see(tr.error.offline);
    gone(tr.settings.name.saved);
  });

  test('yanıt kaybolmuş ama ad kaydedilmişse hatanın yerine sonuç gelir', async () => {
    await openWithCan();
    live.drop();
    server.lostReplies.add('update_display_name');
    await typeName('Defne');
    await press(tr.settings.name.save);
    await see(tr.settings.name.saved);
    gone(tr.error.offline);
    expect(nameField().props.value).toBe('Defne');

    // Ad sonra başka telefondan değişirse eski hata geri gelmez.
    server.accounts.get('ada@example.com')!.name = 'Ada 2';
    live.online = true;
    await wait(12_000);
    expect(nameField().props.value).toBe('Ada 2');
    gone(tr.error.offline);
    gone(tr.settings.name.saved);
  });

  test('sunucu adı reddederse E9; sürerken alan kapalı, tek istek', async () => {
    await openWithCan();
    server.failures.set('/update_display_name', { status: 500, body: { message: 'ham' } });
    let release = () => {};
    server.gate = new Promise((resolve) => (release = resolve));
    await typeName('Defne');
    await press(tr.settings.name.save);
    expect(screen.getByRole('button', { name: tr.settings.name.saving })).toBeBusy();
    expect(nameField().props.editable).toBe(false);
    await press(tr.settings.name.saving);
    // Görünüm bu sırada da değişir.
    await choose(2);
    expect(checked()).toEqual([2, 3]);
    await act(async () => release());
    await see(tr.error.unexpected);
    expect(requests()).toBe(1);
    await typeName('Def');
    gone(tr.error.unexpected);
  });

  test('kaydetmeden önce başlamış okuma yeni adı ezmez, üyelik değişikliği kaybolmaz', async () => {
    const { home } = await openSettings();
    server.addAccount('can@example.com', 'sifre-1234', 'Can');
    await wait(1_000);
    const release = holdReply('get_my_household');
    home.members.push('user-2');
    live.announce(['user-1'], 'household_changed');
    await wait(250);
    await typeName('Defne');
    await press(tr.settings.name.save);
    await see(tr.settings.name.saved);
    // Sonraki okumalar başarısız olsa da eski ad geri gelmez.
    server.online = false;
    await release();
    expect(nameField().props.value).toBe('Defne');
    expect(screen.getByText(tr.settings.name.saved)).toBeTruthy();
    await wait(1_000);
    expect(nameField().props.value).toBe('Defne');
    await press(tr.common.back);
    await waitFor(() => expect(screen.getByLabelText('Defne, sen')).toBeTruthy());
    expect(screen.getByLabelText('Can')).toBeTruthy();
  });

  test('kod yenilenirken kaydedilen ad, yenileme bitince eski hâline dönmez', async () => {
    const { home } = await openSettings();
    await wait(1_000);
    await press(tr.common.back);
    const release = holdReply('renew_invite_code');
    await press(tr.home.invite.renew);
    await press(tr.settings.title);
    await typeName('Defne');
    await press(tr.settings.name.save);
    await see(tr.settings.name.saved);
    server.online = false;
    await release();
    expect(nameField().props.value).toBe('Defne');
    await press(tr.common.back);
    await waitFor(() => expect(screen.getByLabelText('Defne, sen')).toBeTruthy());
    expect(screen.getByText(home.invite.code)).toBeTruthy();
  });

  test('sonradan katılan kişi kendi adını görür; kaydedince yalnızca onunki değişir', async () => {
    storeSession(server.addAccount('ada@example.com', 'sifre-1234', 'Ada'));
    server.addHousehold([server.addAccount('can@example.com', 'sifre-1234', 'Can'), 'user-1']);
    await renderRouter('./app');
    await seeTitle(tr.tab.today);
    await fireEvent.press(screen.getByRole('tab', { name: tr.tab.home }));
    await press(tr.settings.title);
    await wait(1_000);
    expect(nameField().props.value).toBe('Ada');
    // Harf ve işareti ayrı yazılmış "ş" tek harf olarak gider.
    await typeName(' Ays\u0327e ');
    await press(tr.settings.name.save);
    await see(tr.settings.name.saved);
    server.online = false;
    expect(server.requests.find(({ path }) => path.includes('update_display_name'))!.body).toEqual({
      p_display_name: 'Ay\u015fe',
    });
    await press(tr.common.back);
    await waitFor(() => expect(screen.getByLabelText('Ay\u015fe, sen')).toBeTruthy());
    expect(screen.getByLabelText('Can')).toBeTruthy();
  });

  test('çıkıştan sonra gelen yanıt, sonraki hesabın adını değiştirmez', async () => {
    await openWithCan();
    const release = holdReply('update_display_name');
    await typeName('Defne');
    await press(tr.settings.name.save);
    await press(tr.common.back);
    await press(tr.common.signOut);
    await seeTitle(tr.signIn.title);
    await fireEvent.changeText(screen.getByLabelText(tr.field.email.label), 'can@example.com');
    await fireEvent.changeText(screen.getByLabelText(tr.field.password.label), 'sifre-1234');
    await press(tr.signIn.submit);
    await seeTitle(tr.tab.today);
    await fireEvent.press(screen.getByRole('tab', { name: tr.tab.home }));
    await press(tr.settings.title);
    await wait(1_000);
    server.online = false;
    await release();
    await wait(1_000);
    expect(nameField().props.value).toBe('Can');
  });
});

describe('evi olmayan kişi', () => {
  async function openWithoutHome(texts = tr) {
    storeSession(server.addAccount('ada@example.com', 'sifre-1234', 'Ada'));
    const app = await renderRouter('./app');
    await seeTitle(texts.homeChoice.title);
    // Canlı bağlantı kurulur.
    await wait(1_000);
    await press(texts.settings.title);
    await seeTitle(texts.settings.title);
    return app;
  }
  const seeName = (name: string) =>
    waitFor(() => expect(nameField().props).toMatchObject({ value: name, editable: true }));
  const save = () => screen.getByRole('button', { name: tr.settings.name.save });

  test.each([
    ['tr', tr],
    ['en', en],
  ])('ev seçiminden açılır, ad profilden gelir, geri dönülür (%s)', async (language, texts) => {
    setPhone(language, 'light');
    const app = await openWithoutHome(texts);
    await waitFor(() => expect(nameField(texts).props.value).toBe('Ada'));
    expect(screen.getByText(texts.settings.subtitle)).toBeTruthy();
    await press(texts.common.back);
    await seeTitle(texts.homeChoice.title);
    expect(app.getPathname()).toBe('/home-choice');
    expect(router.canGoBack()).toBe(false);
  });

  test('ad değiştirilir ve sonraki açılışta da görünür; görünüm ve dil çalışır', async () => {
    await openWithoutHome();
    await seeName('Ada');
    await typeName(' Defne ');
    await press(tr.settings.name.save);
    await see(tr.settings.name.saved);
    expect(nameField().props.value).toBe('Defne');
    await wait(1_000);
    expect(screen.getByText(tr.settings.name.saved)).toBeTruthy();
    await press(tr.common.back);
    await seeTitle(tr.homeChoice.title);
    await press(tr.settings.title);
    await seeName('Defne');
    await choose(2);
    await choose(5);
    await press(en.common.back);
    await seeTitle(en.homeChoice.title);
    expect(titleColor(en.homeChoice.title)).toBe(darkColors.text);
  });

  test('ad okunana kadar kapalı; okunamazsa nedeni yazar ve yeniden denenir', async () => {
    let release = () => {};
    const hold = () => (server.gate = new Promise((resolve) => (release = resolve)));
    storeSession(server.addAccount('ada@example.com', 'sifre-1234', 'Ada'));
    await renderRouter('./app');
    await seeTitle(tr.homeChoice.title);
    await wait(1_000);
    hold();
    await press(tr.settings.title);
    await seeTitle(tr.settings.title);
    expect(nameField().props).toMatchObject({ value: '', editable: false });
    expect(screen.getByRole('button', { name: tr.common.loading })).toBeBusy();
    server.online = false;
    await act(async () => release());
    await see(tr.error.offline);
    expect(nameField().props.editable).toBe(false);
    expect(save()).toBeDisabled();
    await choose(1);
    expect(checked()).toEqual([1, 3]);

    server.online = true;
    server.gate = null;
    await press(tr.common.retry);
    await seeName('Ada');
    gone(tr.error.offline);
    expect(save()).toBeEnabled();
  });

  test('E8: yazılan durur, yeniden denenir; kaybolan yanıtın adı sonradan görünür', async () => {
    await openWithoutHome();
    await seeName('Ada');
    server.online = false;
    await typeName('Defne');
    await press(tr.settings.name.save);
    await see(tr.error.offline);
    await wait(1_000);
    expect(screen.getAllByText(tr.error.offline)).toHaveLength(1);
    expect(nameField().props.value).toBe('Defne');
    server.online = true;
    live.drop();
    server.lostReplies.add('update_display_name');
    await press(tr.common.retry);
    await see(tr.settings.name.saved);
    gone(tr.error.offline);
  });

  test('kaydedilen ad, profil sonradan okunamasa da görünür', async () => {
    await openWithoutHome();
    await seeName('Ada');
    live.drop();
    const release = holdReply('update_display_name');
    await typeName('Defne');
    await press(tr.settings.name.save);
    server.online = false;
    await release();
    await see(tr.settings.name.saved);
    await wait(1_000);
    expect(nameField().props).toMatchObject({ value: 'Defne', editable: true });
    expect(screen.getByText(tr.settings.name.saved)).toBeTruthy();
  });

  test('kaydetmeden önce başlamış profil okuması yeni adı ezmez', async () => {
    await openWithoutHome();
    await seeName('Ada');
    const release = holdReply('/profiles');
    live.announce(['user-1'], 'household_changed');
    await wait(250);
    await typeName('Defne');
    await press(tr.settings.name.save);
    await see(tr.settings.name.saved);
    server.online = false;
    await release();
    await wait(1_000);
    expect(nameField().props.value).toBe('Defne');
    expect(screen.getByText(tr.settings.name.saved)).toBeTruthy();
  });

  test('ad başka telefondan değişirse alan yenilenir', async () => {
    await openWithoutHome();
    await seeName('Ada');
    server.accounts.get('ada@example.com')!.name = 'Ada 2';
    live.announce(['user-1'], 'household_changed');
    await seeName('Ada 2');
  });

  test('ayarlar açıkken başka telefondan eve katılınca ev açılır', async () => {
    const app = await openWithoutHome();
    await seeName('Ada');
    await typeName('Taslak');
    server.addAccount('can@example.com', 'sifre-1234', 'Can');
    const home = server.addHousehold(['user-2', 'user-1']);
    live.announce(home.members, 'household_changed');
    await seeTitle(tr.tab.today);
    expect(app.getPathname()).toBe('/today');
    expect(router.canGoBack()).toBe(false);
    // Evi olanın ayarları "Ev"e döner.
    await fireEvent.press(screen.getByRole('tab', { name: tr.tab.home }));
    await press(tr.settings.title);
    expect(app.getPathname()).toBe('/settings');
    expect(nameField().props.value).toBe('Ada');
    await press(tr.common.back);
    expect(app.getPathname()).toBe('/home');
  });

  test('evsiz ekranlar kapandıktan sonra gelen ev okuması ayrılınan evi geri getirmez', async () => {
    storeSession(server.addAccount('ada@example.com', 'sifre-1234', 'Ada'));
    const home = server.addHousehold([server.addAccount('can@example.com', 'sifre-1234', 'Can')]);
    const app = await renderRouter('./app');
    await seeTitle(tr.homeChoice.title);
    await wait(1_000);
    await press(tr.homeChoice.joinTitle);
    // Katılma haberi yanıttan önce gelir; başlattığı okuma çok gecikir.
    const releaseRead = holdReply('get_my_household');
    const releaseJoin = holdReply('join_household');
    await fireEvent.changeText(screen.getByLabelText(tr.field.code.label), home.invite.code);
    await press(tr.homeJoin.submit);
    await wait(1_000);
    await releaseJoin();
    await seeTitle(tr.tab.today);
    await fireEvent.press(screen.getByRole('tab', { name: tr.tab.home }));
    await seeTitle(home.name);
    await press(tr.homeLeave.action);
    await act(async () => alert.mock.lastCall![2]!.at(-1)!.onPress!());
    await see(tr.homeLeave.done);
    await wait(1_000);
    await releaseRead();
    expect(screen.getByText(tr.homeLeave.done)).toBeTruthy();
    expect(app.getPathname()).toBe('/home-choice');
  });

  test('ayarlar açıkken katılıp ayrılan kişiye geç gelen eski okuma evi göstermez', async () => {
    const app = await openWithoutHome();
    await seeName('Ada');
    server.addAccount('can@example.com', 'sifre-1234', 'Can');
    const home = server.addHousehold(['user-2', 'user-1']);
    const release = holdReply('get_my_household');
    live.announce(['user-1'], 'household_changed');
    await wait(1_000);
    home.members.pop();
    live.announce(['user-1'], 'household_changed');
    await wait(1_000);
    await release();
    expect(app.getPathname()).toBe('/no-home-settings');
  });

  test('görev haberi ve ayarlar kapandıktan sonraki haber ad okutmaz', async () => {
    await openWithoutHome();
    await seeName('Ada');
    await wait(1_000);
    const before = server.count('/profiles');
    live.announce(['user-1'], 'tasks_changed');
    await wait(1_000);
    expect(server.count('/profiles')).toBe(before);
    await press(tr.common.back);
    await seeTitle(tr.homeChoice.title);
    live.announce(['user-1'], 'household_changed');
    await wait(1_000);
    expect(server.count('/profiles')).toBe(before);
  });

  test('hesap silinmişse oturum kapanır ve giriş açılır', async () => {
    storeSession(server.addAccount('ada@example.com', 'sifre-1234', 'Ada'));
    await renderRouter('./app');
    await seeTitle(tr.homeChoice.title);
    await wait(1_000);
    server.accounts.clear();
    await press(tr.settings.title);
    await seeTitle(tr.signIn.title);
    expect(storage.size).toBe(0);
  });

  test('ayarlar açıkken evden çıkılınca ev seçimi açılır, ayarlar oradan da çalışır', async () => {
    const { app, home } = await openSettings();
    await wait(1_000);
    home.members.length = 0;
    live.announce(['user-1'], 'household_changed');
    await seeTitle(tr.homeChoice.title);
    expect(app.getPathname()).toBe('/home-choice');
    expect(router.canGoBack()).toBe(false);
    await press(tr.settings.title);
    await seeName('Ada');
  });

  test('"Ev silindi" bilgisi ayarlardan dönünce görünmez', async () => {
    const { home } = await openSettings();
    await press(tr.common.back);
    await seeTitle(home.name);
    await press(tr.homeDelete.action);
    await act(async () => alert.mock.lastCall![2]!.at(-1)!.onPress!());
    await see(tr.homeDelete.done);
    await press(tr.settings.title);
    await seeName('Ada');
    await press(tr.common.back);
    await seeTitle(tr.homeChoice.title);
    gone(tr.homeDelete.done);
  });
});
