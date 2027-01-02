import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';
import { renderRouter } from 'expo-router/testing-library';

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

const ADA = 'user-1';
const CAN = 'user-2';
const BROKEN = { status: 500, body: { message: 'ham' } };
const { game } = tr.settings;

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const shown = (text: string) => screen.queryByText(text) !== null;
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
/** "Açık" ve "Kapalı" satırları; "Açık" görünüm listesinde de vardır. */
const rows = () => screen.getAllByRole('radio').slice(0, 2);
const choose = (enabled: boolean) => fireEvent.press(rows()[enabled ? 0 : 1]);
const checked = () => rows().map((row) => row.props.accessibilityState.checked);
const ON = [true, false];
const OFF = [false, true];
const writes = () =>
  server.requests.filter(({ path }) => path.includes('set_game_enabled')).map(({ body }) => body);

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
  jest
    .mocked(useLocales)
    .mockReturnValue([{ languageCode: 'tr' }] as unknown as ReturnType<typeof useLocales>);
  globalThis.fetch = fakeFetch as typeof fetch;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  server.addAccount('ada@example.com', 'sifre-1234', 'Ada');
  server.addAccount('can@example.com', 'sifre-1234', 'Can');
  storeSession(ADA);
});

afterEach(async () => {
  await cleanup();
  await getSupabase().auth.stopAutoRefresh();
  await jest.advanceTimersByTimeAsync(1_000);
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
});

async function openSettings({ members = [ADA, CAN], texts = tr } = {}) {
  const home = server.addHousehold(members);
  await renderRouter('./app');
  await seeTitle(texts.tab.today);
  await wait(1_000);
  await fireEvent.press(screen.getByRole('tab', { name: texts.tab.home }));
  await press(texts.settings.title);
  await seeTitle(texts.settings.title);
  await wait(50);
  return { home, enabled: () => server.games.get(home.id)?.enabled ?? false };
}

test.each([
  ['tr', tr],
  ['en', en],
])('H25.1, H25.2, H25.10: kapalı başlar, bölümü telefonunkinden ayrıdır (%s)', async (language, texts) => {
  jest
    .mocked(useLocales)
    .mockReturnValue([{ languageCode: language }] as unknown as ReturnType<typeof useLocales>);
  await openSettings({ texts });
  const { settings } = texts;
  expect(checked()).toEqual(OFF);
  expect(rows().map(({ props }) => props.accessibilityHint)).toEqual([
    settings.game.onHint,
    settings.game.offHint,
  ]);
  expect(shown(settings.home.subtitle)).toBe(true);
  expect(
    screen.getAllByRole('header').map(({ props }) => props.children),
  ).toEqual([settings.title, settings.home.title, settings.phone]);
  expect(shown(settings.game.single)).toBe(false);
});

test('H25.3: dokununca kaydedilir; seçili satır istek göndermez', async () => {
  const { home, enabled } = await openSettings();
  await choose(false);
  expect(writes()).toEqual([]);
  const release = hold();
  await choose(true);
  expect(checked()).toEqual(ON);
  expect(rows()[0].props.accessibilityLabel).toBe(game.saving);
  rows().forEach((row) => expect(row).toBeDisabled());
  await release();
  await wait(50);
  expect(checked()).toEqual(ON);
  expect(rows()[0].props.accessibilityLabel).toBe(game.on);
  expect(enabled()).toBe(true);
  expect(writes()).toEqual([
    {
      p_household_id: home.id,
      p_enabled: true,
      p_request_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    },
  ]);
  await choose(false);
  await wait(50);
  expect(enabled()).toBe(false);
  expect(writes()[1].p_request_id).not.toBe(writes()[0].p_request_id);
});

test('#114: kaydedilince canlı bağlantı olmadan da görevler yenilenir, ayar bir kez okunur', async () => {
  await openSettings();
  live.drop();
  await wait(1_000);
  const before = { tasks: server.count('get_tasks'), setting: server.count('get_game_setting') };
  await choose(true);
  await wait(1_000);
  expect(checked()).toEqual(ON);
  expect(server.count('get_tasks')).toBe(before.tasks + 1);
  expect(server.count('get_game_setting')).toBe(before.setting + 1);
});

test('H25.6: hatada sunucudaki seçime döner, yeniden deneme aynı kimliği gönderir', async () => {
  const { enabled } = await openSettings();
  server.failures.set('set_game_enabled', BROKEN);
  await choose(true);
  await see(tr.error.unexpected);
  expect(checked()).toEqual(OFF);
  server.failures.clear();
  await press(tr.common.retry);
  await wait(50);
  expect(shown(tr.error.unexpected)).toBe(false);
  expect(checked()).toEqual(ON);
  expect(enabled()).toBe(true);
  expect(writes()[1]).toEqual(writes()[0]);
});

test('H25.6: çevrimdışı seçim sonraya saklanmaz', async () => {
  const { enabled } = await openSettings();
  server.online = false;
  await choose(true);
  await see(tr.error.offline);
  server.online = true;
  await wait(10_000);
  expect(enabled()).toBe(false);
  expect(checked()).toEqual(OFF);
});

test('yanıtı kaybolan istek tamamlandıysa seçim görünür, hata kalkar', async () => {
  await openSettings();
  server.lostReplies.add('set_game_enabled');
  await choose(true);
  await wait(50);
  expect(checked()).toEqual(ON);
  expect(shown(tr.error.offline)).toBe(false);
});

test('H25.7: yinelenen istek eşin sonraki seçimini ezmez', async () => {
  const { home, enabled } = await openSettings();
  server.lostReplies.add('set_game_enabled').add('get_game_setting');
  await choose(true);
  await see(tr.error.offline);
  server.setGame(home.id, false);
  server.lostReplies.clear();
  await press(tr.common.retry);
  await wait(50);
  expect(enabled()).toBe(false);
  expect(checked()).toEqual(OFF);
  expect(shown(tr.error.offline)).toBe(false);
});

test('H25.5: diğer kişinin seçimi kendiliğinden görünür, hata kutusu kalkar', async () => {
  const { home } = await openSettings();
  server.failures.set('set_game_enabled', BROKEN);
  await choose(true);
  await see(tr.error.unexpected);
  server.setGame(home.id, true);
  live.announce([ADA], 'household_changed');
  await wait(1_000);
  expect(checked()).toEqual(ON);
  expect(shown(tr.error.unexpected)).toBe(false);
});

test('ayar okunamazsa liste kapalı ve seçimsizdir; yeniden okunur', async () => {
  server.failures.set('get_game_setting', BROKEN);
  await openSettings();
  expect(checked()).toEqual([false, false]);
  rows().forEach((row) => expect(row).toBeDisabled());
  expect(shown(tr.error.unexpected)).toBe(true);
  server.failures.clear();
  await press(tr.common.retry);
  await wait(50);
  expect(checked()).toEqual(OFF);
  expect(shown(tr.error.unexpected)).toBe(false);
});

test('H25.8: tek üyeli evde değiştirilir, yarışın ne zaman görüneceği yazar', async () => {
  const { enabled } = await openSettings({ members: [ADA] });
  expect(shown(game.single)).toBe(true);
  await choose(true);
  await wait(50);
  expect(enabled()).toBe(true);
});

test('H25.1: evi olmayan kişide görünmez ve okunmaz', async () => {
  await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await press(tr.settings.title);
  await seeTitle(tr.settings.title);
  expect(shown(tr.settings.home.title)).toBe(false);
  expect(shown(game.label)).toBe(false);
  expect(server.count('get_game_setting')).toBe(0);
});

test('H25.7: geç gelen istek kişinin sonraki evini etkilemez', async () => {
  const { home } = await openSettings();
  const release = hold();
  await choose(true);
  server.leave(ADA);
  const next = server.addHousehold([ADA]);
  await release();
  await wait(2_000);
  expect(writes()[0].p_household_id).toBe(home.id);
  expect(server.games.get(next.id)).toBeUndefined();
  expect(server.games.get(home.id)).toBeUndefined();
});

describe('#105: ev başka telefondan değişti, haberi kaçtı', () => {
  /** "Ev" sekmesi açıkken ev değişir, sonra ayarlar açılır. */
  async function openAfter(change: () => void) {
    server.addHousehold([ADA, CAN]);
    await renderRouter('./app');
    await seeTitle(tr.tab.today);
    await wait(1_000);
    await fireEvent.press(screen.getByRole('tab', { name: tr.tab.home }));
    await wait(1_000);
    change();
    await press(tr.settings.title);
    await seeTitle(tr.settings.title);
    await wait(1_000);
  }

  test('evden çıkan kişide ev bilgisi yenilenir, bölüm kalkar', async () => {
    await openAfter(() => server.leave(ADA));
    expect(shown(tr.error.unexpected)).toBe(false);
    expect(shown(game.label)).toBe(false);
  });

  test('başka eve geçen kişide yeni evin ayarı görünür', async () => {
    await openAfter(() => {
      server.leave(ADA);
      server.setGame(server.addHousehold([ADA]).id, true);
    });
    expect(shown(game.single)).toBe(true);
    expect(checked()).toEqual(ON);
  });

  test('ev bilgisi okunamıyorsa istekler yinelenip durmaz, "Yeniden dene" düzeltir', async () => {
    const counts = () => [server.count('get_game_setting'), server.count('get_my_household')];
    await openAfter(() => {
      server.leave(ADA);
      server.failures.set('get_my_household', BROKEN);
    });
    expect(shown(tr.error.unexpected)).toBe(true);
    const before = counts();
    await wait(10_000);
    expect(counts()).toEqual(before);
    await press(tr.common.retry);
    await wait(1_000);
    // Dokunuşun kendi okuması, sonra haberin tek okuması. Evi görevler ve hafta da yeniden ister.
    const after = counts();
    expect(after[0]).toBe(before[0] + 2);
    expect(after[1]).toBeGreaterThan(before[1]);
    await wait(10_000);
    expect(counts()).toEqual(after);
    server.failures.clear();
    await press(tr.common.retry);
    await wait(1_000);
    expect(shown(tr.error.unexpected)).toBe(false);
    expect(shown(game.label)).toBe(false);
  });
});
