import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';
import { router } from 'expo-router';
import { deleteItemAsync } from 'expo-secure-store';
import { renderRouter } from 'expo-router/testing-library';

import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { fakeFetch, server, storage, storeSession } from '@/testing/fake-supabase';

jest.mock('expo-localization', () => ({ useLocales: jest.fn(), useCalendars: () => [] }));
jest.mock('expo-secure-store', () => {
  const { storage: store } = jest.requireActual('@/testing/fake-supabase');
  return {
    getItemAsync: async (key: string) => store.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
  };
});

const EMAIL = 'ada@example.com';
const PASSWORD = 'sifre-1234';

const setLanguage = (languageCode: string) =>
  jest
    .mocked(useLocales)
    .mockReturnValue([{ languageCode }] as unknown as ReturnType<typeof useLocales>);

const openApp = (initialUrl = '/') => renderRouter('./app', { initialUrl });
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const field = (label: string) => screen.getByLabelText(label);
const type = (label: string, text: string) => fireEvent.changeText(field(label), text);
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));

const originalFetch = globalThis.fetch;

beforeEach(() => {
  server.reset();
  setLanguage('tr');
  globalThis.fetch = fakeFetch as typeof fetch;
  // Bağlantı hatasında supabase-js geliştirici için konsola yazar.
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  await cleanup();
  await getSupabase().auth.stopAutoRefresh();
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
});

async function openSignUp(texts = tr) {
  await openApp();
  await seeTitle(texts.signIn.title);
  await press(texts.signIn.goToSignUp);
  await seeTitle(texts.signUp.title);
}

async function fillSignUp(name: string, email: string, password: string) {
  await type(tr.field.memberName.label, name);
  await type(tr.field.email.label, email);
  await type(tr.field.password.label, password);
}

async function signIn(email = EMAIL, password = PASSWORD) {
  await type(tr.field.email.label, email);
  await type(tr.field.password.label, password);
  await press(tr.signIn.submit);
}

describe.each([
  ['tr', tr],
  ['en', en],
])('metinler (%s)', (language, texts) => {
  beforeEach(() => setLanguage(language));

  test('giriş ekranı ve hataları', async () => {
    await openApp();
    await seeTitle(texts.signIn.title);
    expect(screen.getByText(texts.start.subtitle)).toBeTruthy();

    await press(texts.signIn.submit);
    expect(screen.getByText(texts.field.email.required)).toBeTruthy();
    expect(screen.getByText(texts.field.password.required)).toBeTruthy();
    expect(server.requests).toHaveLength(0);

    await type(texts.field.email.label, EMAIL);
    await type(texts.field.password.label, 'yanlis');
    await press(texts.signIn.submit);
    await see(texts.error.wrongCredentials);
    expect(screen.queryByText(/ham:/)).toBeNull();
    // H2.3: yazılanlar silinmez.
    expect(field(texts.field.email.label).props.value).toBe(EMAIL);
    expect(field(texts.field.password.label).props.value).toBe('yanlis');
  });

  test('kayıt ekranı ve alan hataları', async () => {
    await openSignUp(texts);
    expect(field(texts.field.memberName.label).props.accessibilityHint).toBe(
      texts.field.memberName.hint,
    );
    expect(field(texts.field.password.label).props.accessibilityHint).toBe(
      texts.field.password.hint,
    );

    await type(texts.field.memberName.label, 'a'.repeat(21));
    await type(texts.field.email.label, 'ada@');
    await type(texts.field.password.label, '1234567');
    await press(texts.signUp.submit);
    expect(screen.getByText(texts.field.memberName.tooLong)).toBeTruthy();
    expect(screen.getByText(texts.field.email.invalid)).toBeTruthy();
    expect(screen.getByText(texts.field.password.tooShort)).toBeTruthy();
    expect(server.requests).toHaveLength(0);

    // Düzenlenen alanın hatası kalkar, öbürleri kalır.
    await type(texts.field.memberName.label, 'Ada');
    expect(screen.queryByText(texts.field.memberName.tooLong)).toBeNull();
    expect(screen.getByText(texts.field.email.invalid)).toBeTruthy();
  });

  test('sunucunun kabul etmediği e-posta alanın altında yazar, yazılan silinmez', async () => {
    server.failures.set('/signup', {
      status: 400,
      body: { code: 'email_address_invalid', message: 'ham: adres' },
    });
    await openSignUp(texts);
    await type(texts.field.memberName.label, 'Ada');
    await type(texts.field.email.label, EMAIL);
    await type(texts.field.password.label, PASSWORD);
    await press(texts.signUp.submit);
    await see(texts.field.email.rejected);
    expect(screen.queryByText(texts.field.email.invalid)).toBeNull();
    expect(screen.queryByText(/ham:/)).toBeNull();
    expect(field(texts.field.email.label).props.value).toBe(EMAIL);
  });

  test('açılışta bağlantı yok', async () => {
    storeSession(server.addAccount(EMAIL, PASSWORD));
    server.online = false;
    await openApp();
    await see(texts.error.offline);
    expect(button(texts.common.retry)).toBeTruthy();
    expect(button(texts.common.signOut)).toBeTruthy();
  });

  test('evi olmayan kullanıcının ekranı', async () => {
    storeSession(server.addAccount(EMAIL, PASSWORD));
    await openApp();
    await seeTitle(texts.homeChoice.title);
    expect(screen.getByText(texts.homeChoice.subtitle)).toBeTruthy();
  });
});

describe('kayıt', () => {
  test('H1.1: hesap açılır, ad temizlenip gönderilir, geri dönülemez', async () => {
    await openSignUp();
    await fillSignUp(' g\u0306Ada\u200b ', ` ${EMAIL} `, PASSWORD);
    await press(tr.signUp.submit);
    await seeTitle(tr.homeChoice.title);

    const request = server.requests.find(({ path }) => path.includes('/signup'));
    expect(request?.body).toMatchObject({ email: EMAIL, data: { display_name: 'ğAda' } });
    expect(router.canGoBack()).toBe(false);
  });

  test('H1.4: kayıtlı e-posta girişe götürür ve e-postayı taşır', async () => {
    server.addAccount(EMAIL, PASSWORD);
    await openSignUp();
    await fillSignUp('Ada', EMAIL, 'baska-sifre');
    await press(tr.signUp.submit);
    await see(tr.error.emailTaken);

    await fireEvent.press(screen.getAllByRole('button', { name: tr.signUp.goToSignIn })[0]);
    await seeTitle(tr.signIn.title);
    expect(field(tr.field.email.label).props.value).toBe(EMAIL);
  });

  test('girişte yazılan e-posta kayda taşınır', async () => {
    await openApp();
    await seeTitle(tr.signIn.title);
    await type(tr.field.email.label, EMAIL);
    await press(tr.signIn.goToSignUp);
    await seeTitle(tr.signUp.title);
    expect(field(tr.field.email.label).props.value).toBe(EMAIL);
  });

  test('panelde e-posta doğrulaması açık kalmışsa beklenmeyen hata görünür', async () => {
    server.failures.set('/signup', { status: 200, body: { id: 'user-1', email: EMAIL } });
    await openSignUp();
    await fillSignUp('Ada', EMAIL, PASSWORD);
    await press(tr.signUp.submit);
    await see(tr.error.unexpected);
  });
});

describe('giriş', () => {
  test('H2.1, H3.3: evi olmayan ev seçimine, evi olan "Bugün"e gider', async () => {
    server.addHousehold([server.addAccount(EMAIL, PASSWORD)]);
    server.addAccount('can@example.com', PASSWORD);
    const app = await openApp();
    await seeTitle(tr.signIn.title);
    await signIn();
    await waitFor(() => expect(app.getPathname()).toBe('/today'));
    expect(router.canGoBack()).toBe(false);

    await fireEvent.press(screen.getByRole('tab', { name: tr.tab.home }));
    await press(tr.common.signOut);
    await seeTitle(tr.signIn.title);
    // Önceki hesabın e-postası da görünmez.
    expect(field(tr.field.email.label).props.value).toBe('');
    await signIn('can@example.com');
    await waitFor(() => expect(app.getPathname()).toBe('/home-choice'));
  });

  test('G.2: istek sürerken düğme ikinci kez çalışmaz, alanlar kapanır', async () => {
    server.addAccount(EMAIL, PASSWORD);
    await openApp();
    await seeTitle(tr.signIn.title);
    await type(tr.field.email.label, EMAIL);
    await type(tr.field.password.label, PASSWORD);

    let release = () => {};
    server.gate = new Promise((resolve) => (release = resolve));
    await press(tr.signIn.submit);
    await waitFor(() => expect(button(tr.signIn.submitting)).toBeDisabled());
    expect(button(tr.signIn.submitting)).toBeBusy();
    expect(field(tr.field.email.label).props.editable).toBe(false);
    await press(tr.signIn.submitting);
    expect(server.count('grant_type=password')).toBe(1);

    await act(async () => release());
    await seeTitle(tr.homeChoice.title);
    expect(server.count('grant_type=password')).toBe(1);
  });

  test.each([
    ['E7', 429, 'over_request_rate_limit', tr.error.tooManyAttempts],
    ['E9', 500, 'unexpected_failure', tr.error.unexpected],
  ])('%s mesajı görünür, ham metin görünmez', async (_no, status, code, message) => {
    server.failures.set('/token', { status, body: { code, message: 'ham metin' } });
    await openApp();
    await seeTitle(tr.signIn.title);
    await signIn();
    await see(message);
    expect(screen.queryByText(/ham metin/)).toBeNull();
  });

  test('E8 görünür, bağlantı gelince aynı düğmeyle girilir', async () => {
    server.addAccount(EMAIL, PASSWORD);
    server.online = false;
    await openApp();
    await seeTitle(tr.signIn.title);
    await signIn();
    await see(tr.error.offline);
    server.online = true;
    await press(tr.signIn.submit);
    await seeTitle(tr.homeChoice.title);
  });

  test('yanıt hiç gelmezse 15 saniyede E8 görünür', async () => {
    await openApp();
    await seeTitle(tr.signIn.title);
    server.gate = new Promise(() => {});
    await signIn();
    await wait(15_000);
    await see(tr.error.offline);
  });

  test('şifre gizli başlar, "Göster" ile görünür', async () => {
    await openApp();
    await seeTitle(tr.signIn.title);
    const secure = () => field(tr.field.password.label).props.secureTextEntry;
    expect(secure()).toBe(true);
    await press(tr.field.password.showLabel);
    expect(secure()).toBe(false);
    await press(tr.field.password.hideLabel);
    expect(secure()).toBe(true);
  });
});

describe('açılış', () => {
  test('oturum yoksa giriş açılır, korunan ekrana bağlantıyla gidilemez', async () => {
    const app = await openApp('/home');
    await seeTitle(tr.signIn.title);
    expect(app.getPathname()).toBe('/sign-in');
    await act(async () => router.navigate('/home-choice'));
    expect(screen.queryByText(tr.homeChoice.title)).toBeNull();
  });

  test('H2.4, H8.1: kayıtlı oturumla "Bugün" açılır', async () => {
    const id = server.addAccount(EMAIL, PASSWORD);
    server.addHousehold([id]);
    storeSession(id);
    const app = await openApp();
    await waitFor(() => expect(app.getPathname()).toBe('/today'));
  });

  test('E.3: bağlantı yokken oturum kapanmaz, yeniden deneyince devam eder', async () => {
    storeSession(server.addAccount(EMAIL, PASSWORD));
    server.online = false;
    await openApp();
    await see(tr.error.offline);
    expect(storage.has('fifti-session')).toBe(true);

    server.online = true;
    await press(tr.common.retry);
    await seeTitle(tr.homeChoice.title);
  });

  test('süresi dolmuş oturumda bağlantı yoksa E8 en geç 8 saniyede görünür', async () => {
    storeSession(server.addAccount(EMAIL, PASSWORD), -60);
    server.online = false;
    await openApp();
    await wait(8_000);
    expect(screen.getByText(tr.error.offline)).toBeTruthy();
    expect(storage.has('fifti-session')).toBe(true);

    // Bağlantı gelince süren deneme ekranı kendiliğinden geçirir.
    server.online = true;
    await wait(30_000);
    await seeTitle(tr.homeChoice.title);
  });

  test('sunucu hatası E9 gösterir ve oturumu kapatmaz', async () => {
    storeSession(server.addAccount(EMAIL, PASSWORD));
    server.failures.set('/get_my_household', { status: 500, body: { message: 'ham' } });
    await openApp();
    await see(tr.error.unexpected);
    expect(storage.has('fifti-session')).toBe(true);
  });

  test('sunucunun reddettiği oturum giriş ekranına düşer', async () => {
    storeSession('silinmis-kisi', -60);
    await openApp();
    await seeTitle(tr.signIn.title);
    expect(storage.has('fifti-session')).toBe(false);
  });
});

describe('çıkış', () => {
  test('H3.2: oturum silinir, sunucuya bildirilir, geri dönülemez', async () => {
    storeSession(server.addAccount(EMAIL, PASSWORD));
    const app = await openApp();
    await seeTitle(tr.homeChoice.title);
    await press(tr.common.signOut);
    await seeTitle(tr.signIn.title);

    expect(storage.size).toBe(0);
    await waitFor(() => expect(server.count('/logout?scope=local')).toBe(1));
    expect(router.canGoBack()).toBe(false);
    await act(async () => router.navigate('/home-choice'));
    expect(app.getPathname()).toBe('/sign-in');
  });

  test('H3.5: bağlantı yokken de çıkılır', async () => {
    storeSession(server.addAccount(EMAIL, PASSWORD));
    await openApp();
    await seeTitle(tr.homeChoice.title);
    server.online = false;
    await press(tr.common.signOut);
    await seeTitle(tr.signIn.title);
    expect(storage.size).toBe(0);
  });

  test('H3.5: açılış takılıyken ve oturumun süresi dolmuşken de hemen çıkılır', async () => {
    storeSession(server.addAccount(EMAIL, PASSWORD), -60);
    server.online = false;
    const app = await openApp();
    await wait(8_000);
    await press(tr.common.signOut);
    await wait(1_500);
    expect(app.getPathname()).toBe('/sign-in');
    expect(storage.size).toBe(0);

    // Arka planda süren yenileme bağlantı gelince eski oturumu geri getirmez.
    server.online = true;
    await wait(30_000);
    expect(storage.size).toBe(0);
    expect(app.getPathname()).toBe('/sign-in');
  });

  /** Bağlantı gelir, telefonu ikinci kişi alır; eski çıkış onun oturumuna dokunmamalı. */
  async function expectSecondPersonStaysSignedIn(
    app: Awaited<ReturnType<typeof openApp>>,
    afterSignIn = () => {},
  ) {
    const secondId = server.addAccount('can@example.com', PASSWORD);
    server.online = true;
    await seeTitle(tr.signIn.title);
    await signIn('can@example.com');
    await waitFor(() => expect(app.getPathname()).toBe('/home-choice'));
    afterSignIn();
    await wait(40_000);

    expect(app.getPathname()).toBe('/home-choice');
    expect(JSON.parse(storage.get('fifti-session')!).user.id).toBe(secondId);
    expect(server.revoked).not.toContain(secondId);
  }

  test('uygulama açıkken süresi dolan oturumdan bağlantısız çıkış sonraki kişiyi etkilemez', async () => {
    const id = server.addAccount(EMAIL, PASSWORD);
    storeSession(id);
    const app = await openApp();
    await seeTitle(tr.homeChoice.title);
    storeSession(id, -60);
    server.online = false;
    await press(tr.common.signOut);
    await wait(1_500);
    await expectSecondPersonStaysSignedIn(app);
  });

  test('yavaş ağda süren çıkış sonraki kişiyi etkilemez, ilk oturum yine iptal edilir', async () => {
    const id = server.addAccount(EMAIL, PASSWORD);
    storeSession(id);
    const app = await openApp();
    await seeTitle(tr.homeChoice.title);
    let release = () => {};
    server.gate = new Promise((resolve) => (release = resolve));
    await press(tr.common.signOut);
    await wait(3_000);
    expect(app.getPathname()).toBe('/sign-in');
    // Yalnızca çıkış isteği bekler, sonrakiler hızlıdır.
    server.gate = null;
    await expectSecondPersonStaysSignedIn(app, release);
    expect(server.revoked).toEqual([id]);
  });

  test('oturum telefondan silinemezse çıkılmış gibi gösterilmez', async () => {
    storeSession(server.addAccount(EMAIL, PASSWORD));
    await openApp();
    await seeTitle(tr.homeChoice.title);
    jest.mocked(deleteItemAsync).mockRejectedValueOnce(new Error('ham'));
    await press(tr.common.signOut);
    await see(tr.error.unexpected);
    expect(storage.has('fifti-session')).toBe(true);
    await press(tr.common.signOut);
    await seeTitle(tr.signIn.title);
    expect(storage.size).toBe(0);
  });

  test('art arda iki çıkış dokunuşu tek çıkıştır', async () => {
    storeSession(server.addAccount(EMAIL, PASSWORD));
    const app = await openApp();
    await seeTitle(tr.homeChoice.title);
    const signOutButton = button(tr.common.signOut);
    await fireEvent.press(signOutButton);
    await fireEvent.press(signOutButton).catch(() => {});
    await expectSecondPersonStaysSignedIn(app);
    expect(server.count('/logout')).toBe(1);
  });
});
