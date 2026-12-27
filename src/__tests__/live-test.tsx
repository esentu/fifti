import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Alert, AppState } from 'react-native';

import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { live } from '@/testing/fake-socket';
import { fakeFetch, makeSession, server, storage, storeSession } from '@/testing/fake-supabase';

jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: 'tr' }],
  useCalendars: () => [],
}));
jest.mock('expo-secure-store', () => {
  const { storage: store } = jest.requireActual('@/testing/fake-supabase');
  return {
    getItemAsync: async (key: string) => store.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const complete = (title: string) =>
  fireEvent.press(
    screen.getByRole('checkbox', { name: tr.task.completeLabel.replace('%{task}', title) }),
  );
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const appStateListeners = new Set<(state: string) => void>();
const appState = async (state: string) => {
  await act(async () => appStateListeners.forEach((run) => run(state)));
};
const reads = () => ({
  tasks: server.count('get_tasks'),
  home: server.count('get_my_household'),
});
const originalFetch = globalThis.fetch;

const ADA = 'user-1';
const CAN = 'user-2';
const topic = (id: string) => `realtime:user:${id}`;

beforeEach(() => {
  server.reset();
  globalThis.fetch = fakeFetch as typeof fetch;
  appStateListeners.clear();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListeners.add(listener as (state: string) => void);
    return { remove: () => appStateListeners.delete(listener as (state: string) => void) };
  });
  server.addAccount('ada@example.com', 'sifre-1234', 'Ada');
  server.addAccount('can@example.com', 'sifre-1234', 'Can');
  storeSession(ADA);
});

afterEach(async () => {
  await cleanup();
  await getSupabase().auth.stopAutoRefresh();
  // Canlı bağlantı kapanır; sonraki testin bağlantısı onu beklemez.
  await jest.advanceTimersByTimeAsync(1_000);
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
});

/** Ada ile Can'ın evi, Ada'nın telefonu */
async function openHome() {
  const home = server.addHousehold([ADA, CAN]);
  server.addTask(home.id, { title: 'Bulaşık' });
  await renderRouter('./app');
  await seeTitle(tr.tab.today);
  await wait(1_000);
  return home;
}

const signOut = async () => {
  await pressTab(tr.tab.home);
  await press(tr.common.signOut);
  await seeTitle(tr.signIn.title);
};

test('görev haberi listeyi, ev haberi ikisini de yeniler; art arda gelenler birleşir', async () => {
  await openHome();
  expect(live.topics()).toEqual([topic(ADA)]);
  let before = reads();
  for (let i = 0; i < 3; i++) live.announce([ADA], 'tasks_changed');
  await wait(1_000);
  expect(reads()).toEqual({ tasks: before.tasks + 1, home: before.home });

  before = reads();
  live.announce([ADA], 'tasks_changed');
  live.announce([ADA], 'household_changed');
  live.announce([ADA], 'tasks_changed');
  await wait(1_000);
  expect(reads()).toEqual({ tasks: before.tasks + 1, home: before.home + 1 });
});

test('ikinci kişi katılınca davet kartı kendiliğinden kalkar', async () => {
  const home = server.addHousehold([ADA]);
  await renderRouter('./app');
  await see(tr.today.invite.title);
  await wait(1_000);
  home.members.push(CAN);
  live.announce([ADA, CAN], 'household_changed');
  await waitFor(() => expect(screen.queryByText(tr.today.invite.title)).toBeNull());
});

test('kanal kişiye bağlıdır: evsizken açıktır, ev kurulunca yeniden bağlanmaz', async () => {
  await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await wait(1_000);
  expect(live.topics()).toEqual([topic(ADA)]);
  const [socket] = live.sockets;
  await press(tr.homeChoice.createTitle);
  await seeTitle(tr.homeCreate.title);
  await fireEvent.changeText(screen.getByLabelText(tr.field.homeName.label), 'Yeni ev');
  await fireEvent.press(screen.getByRole('radio', { name: tr.home.type.couple }));
  await press(tr.homeCreate.submit);
  await seeTitle(tr.tab.today);
  await wait(1_000);
  expect(live.sockets).toEqual([socket]);
  expect(live.tokens).toHaveLength(1);
});

test('arka planda kapanır, öne gelince açılır ve aradaki değişiklik görünür', async () => {
  const home = await openHome();
  await appState('inactive');
  expect(live.topics()).toEqual([topic(ADA)]);
  await appState('background');
  await wait(1_000);
  expect(live.sockets).toEqual([]);

  await appState('active');
  await wait(1_000);
  expect(live.topics()).toEqual([topic(ADA)]);
  // Bağlantı kapanırken dönülse de yenisi kurulur.
  await appState('background');
  await appState('active');
  await wait(3_000);
  expect(live.topics()).toEqual([topic(ADA)]);
  server.addTask(home.id, { title: 'Çöp' });
  live.announce([ADA], 'tasks_changed');
  await see('Çöp');
});

test('çıkışta kapanır; sonraki hesap yalnızca kendi kanalını dinler', async () => {
  const home = await openHome();
  await signOut();
  await wait(1_000);
  expect(live.sockets).toEqual([]);

  home.members.pop();
  await fireEvent.changeText(screen.getByLabelText(tr.field.email.label), 'can@example.com');
  await fireEvent.changeText(screen.getByLabelText(tr.field.password.label), 'sifre-1234');
  await press(tr.signIn.submit);
  await seeTitle(tr.homeChoice.title);
  await wait(3_000);
  expect(live.topics()).toEqual([topic(CAN)]);
  expect(live.tokens).toHaveLength(2);
  expect(live.tokens[1]).not.toBe(live.tokens[0]);
  expect(screen.queryByText('Bulaşık')).toBeNull();
});

/** Öbür kişinin ya da kişinin öbür telefonunun isteği */
const leaveFromElsewhere = (userId: string) =>
  act(async () => {
    await fakeFetch('http://sunucu/rest/v1/rpc/leave_household', {
      method: 'POST',
      headers: { Authorization: `Bearer ${makeSession(userId).access_token}` },
      body: JSON.stringify({ p_member_id: server.memberId(userId) }),
    });
  });

test('H14.3: eş ayrılınca açık ekran kendiliğinden tek üyeli olur, yeni kod alınır', async () => {
  const home = await openHome();
  server.tasks[0].assignee = CAN;
  const old = home.invite.code;
  await pressTab(tr.tab.home);
  await see(tr.home.invite.full);
  await wait(1_000);
  await leaveFromElsewhere(CAN);
  await see(tr.home.invite.expired);
  expect(screen.getByLabelText(tr.home.waiting)).toBeTruthy();
  expect(screen.queryByText(tr.home.invite.full)).toBeNull();
  await press(tr.home.invite.renew);
  await see(tr.home.invite.renewed);
  expect(home.invite.code).not.toBe(old);
  await pressTab(tr.tab.tasks);
  await see(tr.task.assignee.together);
});

test('ev seçimi açıkken başka telefondan eve katılınca "Bugün" açılır', async () => {
  const app = await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await wait(1_000);
  // Görev haberi evi okutmaz; evi hâlâ olmayan kişide ekran değişmez.
  const before = reads();
  live.announce([ADA], 'tasks_changed');
  await wait(1_000);
  expect(reads()).toEqual(before);
  live.announce([ADA], 'household_changed');
  await wait(1_000);
  expect(reads()).toEqual({ ...before, home: before.home + 1 });
  expect(app.getPathname()).toBe('/home-choice');

  server.addHousehold([CAN, ADA]);
  live.announce([ADA, CAN], 'household_changed');
  await seeTitle(tr.tab.today);
  expect(app.getPathname()).toBe('/today');
  expect(router.canGoBack()).toBe(false);
});

test.each([
  ['ev kurma', tr.homeChoice.createTitle, tr.homeCreate.title],
  ['kodla katılma', tr.homeChoice.joinTitle, tr.homeJoin.title],
])('%s açıkken başka telefondan eve katılınca "Bugün" açılır', async (_name, card, title) => {
  await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await wait(1_000);
  await press(card);
  await seeTitle(title);
  server.addHousehold([CAN, ADA]);
  live.announce([ADA, CAN], 'household_changed');
  await seeTitle(tr.tab.today);
  expect(router.canGoBack()).toBe(false);
});

/** Adı geçen isteğin yanıtı, dönen işlev çağrılana kadar bekler; sunucu isteği hemen işler. */
function holdReply(name: string) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  globalThis.fetch = (async (input: string, init: RequestInit) => {
    const reply = await fakeFetch(input, init);
    if (String(input).endsWith(name)) await held;
    return reply;
  }) as typeof fetch;
  return () => act(async () => release());
}

const answerAlert = () =>
  act(async () => jest.mocked(Alert.alert).mock.lastCall![2]!.at(-1)!.onPress!());

describe.each(['create_household', 'join_household'])('%s yanıtı gecikince', (request) => {
  const send = async () => {
    if (request === 'join_household') {
      await press(tr.homeChoice.joinTitle);
      const { code } = server.households[0].invite;
      await fireEvent.changeText(screen.getByLabelText(tr.field.code.label), code);
      await press(tr.homeJoin.submit);
    } else {
      await press(tr.homeChoice.createTitle);
      await fireEvent.changeText(screen.getByLabelText(tr.field.homeName.label), 'Bizim ev');
      await fireEvent.press(screen.getByRole('radio', { name: tr.home.type.couple }));
      await press(tr.homeCreate.submit);
    }
  };
  /** Formu gönderir; ev, kişinin kendi haberiyle yanıttan önce açılır. */
  async function openHomeBeforeReply() {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    if (request === 'join_household') server.addHousehold([CAN]);
    await renderRouter('./app');
    await seeTitle(tr.homeChoice.title);
    await wait(1_000);
    const release = holdReply(request);
    await send();
    await seeTitle(tr.tab.today);
    await pressTab(tr.tab.home);
    await wait(1_000);
    return { release, home: server.households[0] };
  }
  /** Yanıt gelir; bağlantı da koptuğu için ekranı düzeltecek yeni bir okuma olmaz. */
  const releaseOffline = async (release: () => Promise<void>) => {
    await wait(1_000);
    server.online = false;
    await release();
    await wait(1_000);
  };

  test('evden ayrılan kişiye eski ev geri gelmez', async () => {
    const { release, home } = await openHomeBeforeReply();
    if (home.members.length === 1) {
      home.members.push(CAN);
      live.announce([ADA], 'household_changed');
      await wait(1_000);
    }
    await press(tr.homeLeave.action);
    await answerAlert();
    await see(tr.homeLeave.done);
    await releaseOffline(release);
    expect(screen.getByText(tr.homeLeave.done)).toBeTruthy();
  });

  test('silinen ev geri gelmez', async () => {
    const { release, home } = await openHomeBeforeReply();
    if (home.members.length === 2) {
      server.leave(CAN);
      live.announce([ADA], 'household_changed');
      await wait(1_000);
    }
    await press(tr.homeDelete.action);
    await answerAlert();
    await see(tr.homeDelete.done);
    await releaseOffline(release);
    expect(screen.getByText(tr.homeDelete.done)).toBeTruthy();
  });

  test('yenilenen kodun yerine eskisi gelmez', async () => {
    const { release, home } = await openHomeBeforeReply();
    if (home.members.length === 2) {
      server.leave(CAN);
      live.announce([ADA], 'household_changed');
      await wait(1_000);
    }
    const old = home.invite.code;
    await press(tr.home.invite.renew);
    await see(tr.home.invite.renewed);
    expect(home.invite.code).not.toBe(old);
    await releaseOffline(release);
    expect(screen.getByText(home.invite.code)).toBeTruthy();
  });

  test('ev haberle açılmadıysa yanıt açar', async () => {
    live.online = false;
    if (request === 'join_household') server.addHousehold([CAN]);
    await renderRouter('./app');
    await seeTitle(tr.homeChoice.title);
    const release = holdReply(request);
    await send();
    await wait(1_000);
    await release();
    await seeTitle(tr.tab.today);
  });
});

test('bağlantı dönünce ilk okuma başarısız olursa bekleme katlanarak yeniden denenir', async () => {
  await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await wait(1_000);
  server.addHousehold([CAN, ADA]);
  server.failures.set('/get_my_household', { status: 503, body: { message: 'ham' } });
  const before = server.count('get_my_household');
  live.announce([ADA], 'household_changed');
  await wait(1_000);
  expect(server.count('get_my_household')).toBe(before + 1);
  await wait(5_000);
  expect(server.count('get_my_household')).toBe(before + 2);
  await wait(5_000);
  expect(server.count('get_my_household')).toBe(before + 2);
  server.failures.clear();
  await wait(6_000);
  await seeTitle(tr.tab.today);
});

test('yeni haber bekleyen denemenin yerine geçer', async () => {
  await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await wait(1_000);
  server.failures.set('/get_my_household', { status: 503, body: { message: 'ham' } });
  const before = server.count('get_my_household');
  for (let i = 0; i < 2; i++) {
    live.announce([ADA], 'household_changed');
    await wait(2_500);
  }
  expect(server.count('get_my_household')).toBe(before + 2);
  // İlk denemenin süresi dolar, ikincininki dolmaz.
  await wait(1_000);
  expect(server.count('get_my_household')).toBe(before + 2);
});

test.each(['beklerken', 'okuma sürerken'])(
  'ev açılınca yeniden deneme durur (%s)',
  async (moment) => {
    await renderRouter('./app');
    await seeTitle(tr.homeChoice.title);
    await wait(1_000);
    server.failures.set('/get_my_household', { status: 503, body: { message: 'ham' } });
    const release = moment === 'okuma sürerken' ? holdReply('get_my_household') : null;
    live.announce([ADA], 'household_changed');
    await wait(1_000);
    live.drop();
    await press(tr.homeChoice.createTitle);
    await fireEvent.changeText(screen.getByLabelText(tr.field.homeName.label), 'Bizim ev');
    await fireEvent.press(screen.getByRole('radio', { name: tr.home.type.couple }));
    await press(tr.homeCreate.submit);
    await seeTitle(tr.tab.today);
    await release?.();
    await wait(500);
    const before = server.count('get_my_household');
    await wait(20_000);
    expect(server.count('get_my_household')).toBe(before);
  },
);

test('yeniden deneme aralığı 60 saniyeyi geçmez', async () => {
  await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await wait(1_000);
  server.failures.set('/get_my_household', { status: 503, body: { message: 'ham' } });
  const before = server.count('get_my_household');
  live.announce([ADA], 'household_changed');
  // 5 + 10 + 20 + 40 saniye: ilk okuma ve dört deneme
  await wait(76_000);
  expect(server.count('get_my_household')).toBe(before + 5);
  for (let tries = 6; tries <= 8; tries++) {
    await wait(60_000);
    expect(server.count('get_my_household')).toBe(before + tries);
  }
});

test.each(['beklerken', 'okuma sürerken'])(
  'arka planda yeniden denenmez, öne gelince ev okunur (%s)',
  async (moment) => {
    await renderRouter('./app');
    await seeTitle(tr.homeChoice.title);
    await wait(1_000);
    server.addHousehold([CAN, ADA]);
    server.failures.set('/get_my_household', { status: 503, body: { message: 'ham' } });
    const release = moment === 'okuma sürerken' ? holdReply('get_my_household') : null;
    live.announce([ADA], 'household_changed');
    await wait(1_000);
    await appState('background');
    await release?.();
    const before = server.count('get_my_household');
    await wait(120_000);
    expect(server.count('get_my_household')).toBe(before);
    // Öne gelince yapılan okuma da başarısız olursa deneme sürer.
    await appState('active');
    await wait(1_000);
    expect(server.count('get_my_household')).toBeGreaterThan(before);
    server.failures.clear();
    await wait(6_000);
    await seeTitle(tr.tab.today);
  },
);

test.each(['beklerken', 'okuma sürerken'])(
  'bırakılan deneme, öne gelince canlı bağlantı kurulamasa da sürer (%s)',
  async (moment) => {
    await renderRouter('./app');
    await seeTitle(tr.homeChoice.title);
    await wait(1_000);
    server.addHousehold([CAN, ADA]);
    server.failures.set('/get_my_household', { status: 503, body: { message: 'ham' } });
    const release = moment === 'okuma sürerken' ? holdReply('get_my_household') : null;
    live.announce([ADA], 'household_changed');
    await wait(1_000);
    live.online = false;
    await appState('background');
    await release?.();
    await wait(60_000);
    server.failures.clear();
    await appState('active');
    await wait(1_000);
    expect(live.topics()).toEqual([]);
    await seeTitle(tr.tab.today);
  },
);

test('bırakılan deneme yoksa öne gelince ev yalnızca canlı bağlantıyla okunur', async () => {
  await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await wait(1_000);
  server.failures.set('/get_my_household', { status: 503, body: { message: 'ham' } });
  live.announce([ADA], 'household_changed');
  await wait(1_000);
  server.failures.clear();
  await wait(6_000);
  const before = server.count('get_my_household');
  live.online = false;
  await appState('background');
  await appState('active');
  await wait(20_000);
  expect(server.count('get_my_household')).toBe(before);
});

test('bırakılan deneme öne gelince bir kez sürer, sonraki geçişlerde yinelenmez', async () => {
  await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await wait(1_000);
  server.failures.set('/get_my_household', { status: 503, body: { message: 'ham' } });
  live.announce([ADA], 'household_changed');
  await wait(1_000);
  live.online = false;
  await appState('background');
  server.failures.clear();
  const before = server.count('get_my_household');
  for (let i = 0; i < 3; i++) {
    await appState('active');
    await wait(1_000);
    await appState('background');
  }
  expect(server.count('get_my_household')).toBe(before + 1);
});

test.each([
  ['kart', tr.homeChoice.createTitle, tr.homeCreate.title],
  ['ayarlar', tr.settings.title, tr.settings.title],
])('"Evden ayrıldın." kapanırken süren okumanın getirdiği ev açılır (%s)', async (_n, button, title) => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const home = await openHome();
  await pressTab(tr.tab.home);
  await press(tr.homeLeave.action);
  await answerAlert();
  await see(tr.homeLeave.done);
  await wait(1_000);
  home.members.push(ADA);
  const release = holdReply('get_my_household');
  live.announce([ADA], 'household_changed');
  await wait(1_000);
  await press(button);
  await seeTitle(title);
  await release();
  await seeTitle(tr.tab.today);
});

test('bağlantı kopukken katılınan ev, bağlantı gelince açılır', async () => {
  await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await wait(1_000);
  live.drop();
  server.addHousehold([CAN, ADA]);
  live.online = true;
  await wait(12_000);
  await seeTitle(tr.tab.today);
});

test('kişi başka telefonundan ayrılınca bu telefon da ev seçimine geçer, mesaj göstermez', async () => {
  await openHome();
  await leaveFromElsewhere(ADA);
  await seeTitle(tr.homeChoice.title);
  expect(screen.queryByText('Bulaşık')).toBeNull();
  expect(screen.queryByText(tr.homeDelete.done)).toBeNull();
});

test('evden çıkan kişi haberle ev seçimine geçer', async () => {
  const home = await openHome();
  home.members.shift();
  live.announce([ADA, CAN], 'household_changed');
  await seeTitle(tr.homeChoice.title);
  expect(screen.queryByText('Bulaşık')).toBeNull();
  expect(live.topics()).toEqual([topic(ADA)]);
});

test('sunucunun kapattığı kanal yeniden kurulur, aradaki değişiklik okunur', async () => {
  const home = await openHome();
  await act(async () => live.closeChannels());
  await wait(50);
  expect(live.topics()).toEqual([]);
  server.addTask(home.id, { title: 'Çöp' });
  await wait(6_000);
  expect(live.topics()).toEqual([topic(ADA)]);
  await see('Çöp');
});

test('bağlantı koparsa uygulama çalışır; dönünce kendiliğinden eşitlenir', async () => {
  const home = await openHome();
  await act(async () => live.drop());
  await wait(30_000);
  await complete('Bulaşık');
  await see(tr.task.done.together);
  expect(screen.queryByText(tr.error.offline)).toBeNull();

  server.addTask(home.id, { title: 'Çöp' });
  live.online = true;
  await wait(12_000);
  expect(live.topics()).toEqual([topic(ADA)]);
  await see('Çöp');
});

test('canlı bağlantı hiç kurulamasa da liste ve tamamlama çalışır', async () => {
  live.online = false;
  await openHome();
  await complete('Bulaşık');
  await see(tr.task.done.together);
  await signOut();
});

test('farklı anlarda gelen haberler tek okumada birleşir', async () => {
  await openHome();
  const before = reads();
  live.announce([ADA], 'tasks_changed');
  await wait(100);
  live.announce([ADA], 'household_changed');
  await wait(50);
  live.announce([ADA], 'tasks_changed');
  await wait(1_000);
  expect(reads()).toEqual({ tasks: before.tasks + 1, home: before.home + 1 });
});

test('sunucu kanalı hep kapatırsa bekleme artar; sağlam bağlantıdan sonra başa döner', async () => {
  await openHome();
  const joins = () => live.tokens.length;
  const closed = async (ms: number) => {
    await act(async () => live.closeChannels());
    const before = joins();
    await wait(ms - 500);
    expect(joins()).toBe(before);
    await wait(1_000);
    expect(joins()).toBe(before + 1);
  };
  for (const seconds of [5, 10, 20, 40, 80, 160, 300, 300]) await closed(seconds * 1_000);
  await wait(61_000);
  await closed(5_000);
});

test('yeniden açılan kanal yenilenmiş oturum belgesini kullanır', async () => {
  await openHome();
  await act(async () => {
    storeSession(ADA, 7200);
    live.closeChannels();
  });
  await wait(6_000);
  expect(live.tokens).toHaveLength(2);
  expect(live.tokens[1]).toBe(JSON.parse(storage.get('fifti-session')!).access_token);
  expect(live.tokens[1]).not.toBe(live.tokens[0]);
});

test('oturum yenilenince kapalı kanal beklemeden açılır', async () => {
  await openHome();
  // Bekleme uzasın diye kanal birkaç kez kapanır.
  for (const seconds of [5, 10, 20]) {
    await act(async () => live.closeChannels());
    await wait(seconds * 1_000 + 500);
  }
  await act(async () => live.closeChannels());
  await wait(1_000);
  expect(live.topics()).toEqual([]);
  await act(async () => void (await getSupabase().auth.refreshSession()));
  await wait(1_000);
  expect(live.topics()).toEqual([topic(ADA)]);
  // Açık kanal yenilemeden etkilenmez.
  const joins = live.tokens.length;
  await act(async () => void (await getSupabase().auth.refreshSession()));
  await wait(1_000);
  expect(live.topics()).toEqual([topic(ADA)]);
  expect(live.tokens).toHaveLength(joins);
});

test.each([
  ['okunamadığı', async () => Promise.reject(new Error('depo okunamadı'))],
  ['yenilenemediği', async () => ({ data: { session: null }, error: null })],
])('oturum %s için açılamayan kanalda bekleme katlanmaz', async (_no, reply) => {
  await openHome();
  const getSession = jest
    .spyOn(getSupabase().auth, 'getSession')
    .mockImplementation(reply as typeof reply & (() => Promise<never>));
  await act(async () => live.closeChannels());
  const calls = getSession.mock.calls.length;
  await wait(60_500);
  // Beş saniyede bir; katlansaydı dörtte kalırdı.
  expect(getSession.mock.calls.length - calls).toBeGreaterThanOrEqual(11);
  getSession.mockRestore();
  await wait(6_000);
  expect(live.topics()).toEqual([topic(ADA)]);
});

describe('giderler', () => {
  const tl = (amount: string) => `${amount}\u00a0TL`;
  const expenseReads = () => server.count('get_expenses');
  /** Haberden sonra ekranın yenilenmesi için tanınan süre (H19.1) */
  const FIVE_SECONDS = 5_000;

  const pullDown = () => {
    // Önce açılan "Bugün" de çizili durur; sonuncusu "Giderler"inkidir.
    const controls = screen.container.queryAll(({ type }) => type === 'RCTRefreshControl');
    return fireEvent(controls.at(-1)!, 'refresh');
  };

  async function openExpenses() {
    const home = await openHome();
    server.addExpense(home.id, { payer: CAN });
    await pressTab(tr.tab.expenses);
    await see('Can ödedi');
    await wait(1_000);
    return home;
  }

  test('H19.1: eşin eklediği, değiştirdiği, sildiği gider ve bütçesi kendiliğinden görünür', async () => {
    const home = await openExpenses();
    const change = async (run: () => void) => {
      run();
      live.announce([ADA, CAN], 'expenses_changed');
      await wait(FIVE_SECONDS);
    };
    await change(() => void server.addExpense(home.id, { amount: 2500, category: 'bills' }));
    expect(screen.getByText(tl('125,00'))).toBeTruthy();
    await change(() => void (server.expenses[1].amount = 5000));
    expect(screen.getByText(tl('150,00'))).toBeTruthy();
    await change(() => void (server.expenses[1].deleted = true));
    expect(screen.queryByText(tr.expense.category.bills)).toBeNull();
    await change(() => server.setBudget(home.id, 100000));
    expect(screen.getByText(tl('900,00'))).toBeTruthy();
    await change(() => server.setBudget(home.id, null));
    expect(screen.queryByText(tr.budget.left)).toBeNull();
  });

  test('gider haberi yalnızca giderleri okutur; öbürleriyle birleşir', async () => {
    await openExpenses();
    let before = { ...reads(), expenses: expenseReads() };
    const now = () => ({ ...reads(), expenses: expenseReads() });
    for (let i = 0; i < 3; i++) live.announce([ADA], 'expenses_changed');
    await wait(1_000);
    expect(now()).toEqual({ ...before, expenses: before.expenses + 1 });

    before = now();
    live.announce([ADA], 'expenses_changed');
    live.announce([ADA], 'tasks_changed');
    await wait(1_000);
    expect(now()).toEqual({
      home: before.home,
      tasks: before.tasks + 1,
      expenses: before.expenses + 1,
    });

    before = now();
    live.announce([ADA], 'expenses_changed');
    live.announce([ADA], 'household_changed');
    await wait(1_000);
    expect(now()).toEqual({
      home: before.home + 1,
      tasks: before.tasks + 1,
      expenses: before.expenses + 1,
    });

    before = now();
    live.announce([ADA], 'tasks_changed');
    await wait(1_000);
    expect(now()).toEqual({ ...before, tasks: before.tasks + 1 });
  });

  test('sekme hiç açılmadıysa giderler okunmaz, açılınca güncel gelir', async () => {
    const home = await openHome();
    server.addExpense(home.id);
    live.announce([ADA], 'expenses_changed');
    await appState('background');
    await appState('active');
    await wait(3_000);
    expect(expenseReads()).toBe(0);
    await pressTab(tr.tab.expenses);
    await see(tr.expense.paidBy.shared);
  });

  test('H19.4: eş ayrılınca, dönünce ve adını değiştirince satırdaki ad yenilenir', async () => {
    const home = await openExpenses();
    await leaveFromElsewhere(CAN);
    await see(tr.expense.paidBy.former);
    expect(screen.queryByText('Can ödedi')).toBeNull();
    home.members.push(CAN);
    live.announce([ADA, CAN], 'household_changed');
    await see('Can ödedi');
    server.accounts.get('can@example.com')!.name = 'Cem';
    live.announce([ADA, CAN], 'household_changed');
    await see('Cem ödedi');
    expect(screen.getAllByText(tl('100,00'))).toHaveLength(2);
  });

  test('H19.2: bağlantı kopukken yazılan, bağlantı dönünce görünür', async () => {
    const home = await openExpenses();
    await act(async () => live.drop());
    await wait(1_000);
    server.addExpense(home.id, { amount: 2500 });
    await wait(5_000);
    expect(screen.queryByText(tl('125,00'))).toBeNull();
    live.online = true;
    await wait(12_000);
    expect(screen.getByText(tl('125,00'))).toBeTruthy();
  });

  test('H19.2: canlı bağlantı hiç yokken öne gelince ve aşağı çekince yenilenir', async () => {
    live.online = false;
    const home = await openExpenses();
    server.addExpense(home.id, { amount: 2500 });
    await appState('inactive');
    await appState('active');
    await wait(1_000);
    expect(screen.queryByText(tl('125,00'))).toBeNull();
    await appState('background');
    await appState('active');
    await see(tl('125,00'));

    server.setBudget(home.id, 100000);
    await pullDown();
    await see(tr.budget.left);
  });

  test('H16.8: gün bitince bu aya bakan ekran ilerler, geçmiş aya bakan yerinde kalır', async () => {
    const home = server.addHousehold([ADA, CAN]);
    server.addExpense(home.id, { payer: CAN });
    server.setBudget(home.id, 100000);
    server.today = '2026-12-31';
    server.dayEndsAt = new Date(Date.now() + 60_000).toISOString();
    await renderRouter('./app');
    await seeTitle(tr.tab.today);
    await pressTab(tr.tab.expenses);
    await see('Aralık 2026');
    await wait(1_000);

    server.today = '2027-01-01';
    server.dayEndsAt = new Date(Date.now() + 120_000).toISOString();
    await wait(61_000);
    expect(screen.getByText('Ocak 2027')).toBeTruthy();
    expect(screen.getByText(tr.expenses.emptyMonth.title)).toBeTruthy();
    expect(screen.getAllByText(tl('1.000,00'))).toHaveLength(2);

    // Telefondaki Aralık kopyası bütçeli gelmişti; yeniden okunmadan da bütçe göstermez (H18.5).
    const release = holdReply('get_expenses');
    await press(tr.expenses.previousMonth);
    expect(screen.getByText('Aralık 2026')).toBeTruthy();
    expect(screen.getByText('Can ödedi')).toBeTruthy();
    expect(screen.queryByText(tr.budget.amount)).toBeNull();
    expect(screen.queryByText(tr.budget.change)).toBeNull();
    await release();

    server.today = '2027-02-01';
    server.dayEndsAt = null;
    await wait(121_000);
    expect(screen.getByText('Aralık 2026')).toBeTruthy();
    await press(tr.expenses.backToThisMonth);
    await see('Şubat 2027');
  });

  test('#87: sekme açıkken ev doğrudan değişince yeni evin giderleri yüklenir', async () => {
    const home = await openExpenses();
    // Aynı hesapla başka telefondan evden ayrılıp yenisine geçilir.
    server.leave(ADA);
    const next = server.addHousehold([ADA], { name: 'Yeni ev' });
    server.addExpense(next.id, { amount: 2500 });
    live.announce([ADA], 'household_changed');
    await wait(FIVE_SECONDS);
    expect(screen.getAllByText(tl('25,00')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Can ödedi')).toBeNull();
    expect(screen.queryByLabelText(tr.common.loading)).toBeNull();

    // Sonraki haberler de yeni evi okutur.
    server.addExpense(next.id, { amount: 1000 });
    server.addExpense(home.id, { amount: 9900 });
    live.announce([ADA], 'expenses_changed');
    await wait(FIVE_SECONDS);
    expect(screen.getByText(tl('35,00'))).toBeTruthy();
  });

  test('#87: önce başlamış okumanın geç yanıtı yeni bütçeyi eskitmez', async () => {
    const home = await openExpenses();
    const budget = (amount: string) =>
      screen.queryByLabelText(`${tr.budget.amount}, ${tl(amount)}`);
    server.setBudget(home.id, 20000);
    const release = holdReply('get_expenses');
    live.announce([ADA], 'expenses_changed');
    await wait(1_000);
    // Yalnızca ilk okumanın yanıtı bekler.
    globalThis.fetch = fakeFetch as typeof fetch;
    server.setBudget(home.id, 30000);
    live.announce([ADA], 'expenses_changed');
    await waitFor(() => expect(budget('300,00')).toBeTruthy());
    await release();
    await wait(50);
    expect(budget('300,00')).toBeTruthy();
    expect(budget('200,00')).toBeNull();
  });

  test('açık gider formunda yazılanlar canlı haberle değişmez; dokunulmayan alan eşinki kalır', async () => {
    await openExpenses();
    await fireEvent.press(screen.getByHintText(tr.expense.edit));
    await seeTitle(tr.expenseForm.editTitle);
    const amount = () => screen.getByLabelText(tr.field.amount.label).props.value;
    await fireEvent.changeText(screen.getByLabelText(tr.field.note.label), 'Yazdığım');
    Object.assign(server.expenses[0], { amount: 5000, note: 'Eşin notu', category: 'bills' });
    const before = expenseReads();
    live.announce([ADA], 'expenses_changed');
    live.announce([ADA], 'household_changed');
    await wait(FIVE_SECONDS);
    expect(expenseReads()).toBe(before + 1);
    expect(amount()).toBe('100,00');
    expect(screen.getByLabelText(tr.field.note.label).props.value).toBe('Yazdığım');
    expect(screen.getByRole('radio', { name: tr.expense.category.groceries })).toBeChecked();
    await press(tr.expenseForm.save);
    await see(tr.expense.saved);
    expect(server.expenses[0]).toMatchObject({ amount: 5000, note: 'Yazdığım', category: 'bills' });
  });

  test('gider bu sırada silinse de açık form durur, kaydedince E16 çıkar', async () => {
    await openExpenses();
    await fireEvent.press(screen.getByHintText(tr.expense.edit));
    await seeTitle(tr.expenseForm.editTitle);
    await fireEvent.changeText(screen.getByLabelText(tr.field.note.label), 'Yazdığım');
    server.expenses[0].deleted = true;
    live.announce([ADA], 'expenses_changed');
    await wait(FIVE_SECONDS);
    expect(screen.getByLabelText(tr.field.note.label).props.value).toBe('Yazdığım');
    await press(tr.expenseForm.save);
    await see(tr.error.expenseDeleted);
  });

  test('açık bütçe formunda yazılan canlı haberle değişmez', async () => {
    const home = await openExpenses();
    await press(tr.budget.set);
    await seeTitle(tr.budget.title);
    const field = () => screen.getByLabelText(tr.field.budget.label);
    await fireEvent.changeText(field(), '750');
    server.setBudget(home.id, 100000);
    live.announce([ADA], 'expenses_changed');
    await wait(FIVE_SECONDS);
    expect(field().props.value).toBe('750');
    await press(tr.budget.save);
    await see(tr.budget.saved);
    expect(server.budgets.get(home.id)!.amount).toBe(75000);
  });
});

describe('ev ekranları kapanırken', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  /** Onay penceresinin son düğmesi; `times` aynı anda gelen basışlardır. */
  const confirm = (times = 1) =>
    act(async () => {
      const { onPress } = alert.mock.lastCall![2]!.at(-1)!;
      for (let i = 0; i < times; i++) onPress!();
    });
  /** Yanıtlar, adı geçen isteklerde verilen süre kadar gecikir. */
  const delayReplies = (delays: Record<string, number>) => {
    globalThis.fetch = (async (input: string, init: RequestInit) => {
      const reply = await fakeFetch(input, init);
      const name = Object.keys(delays).find((part) => String(input).endsWith(part));
      if (name) await new Promise((resolve) => setTimeout(resolve, delays[name]));
      return reply;
    }) as typeof fetch;
  };

  test.each([
    ['ayrılma', [ADA, CAN], tr.homeLeave.action, tr.homeLeave.done, 'leave_household'],
    ['silme', [ADA], tr.homeDelete.action, tr.homeDelete.done, 'delete_household'],
  ])('%s bilgisi, geç gelen okumalar yüzünden kaybolmaz', async (_no, members, action, done, name) => {
    server.addHousehold(members);
    await renderRouter('./app');
    await seeTitle(tr.tab.today);
    await pressTab(tr.tab.home);
    await wait(1_000);
    delayReplies({ [name]: 400, get_my_household: 200, get_tasks: 500 });
    await press(action);
    await confirm();
    await waitFor(() => expect(screen.getByText(done)).toBeTruthy());
    const before = server.count('get_my_household');
    await wait(3_000);
    expect(screen.getByText(done)).toBeTruthy();
    expect(server.count('get_my_household')).toBe(before);
  });

  test('aynı anda gelen iki onay tek istek gönderir', async () => {
    await openHome();
    await pressTab(tr.tab.home);
    await wait(1_000);
    await press(tr.homeLeave.action);
    await confirm(2);
    await seeTitle(tr.homeChoice.title);
    expect(server.count('leave_household')).toBe(1);
  });
});
