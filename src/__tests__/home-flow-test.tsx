import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Alert, AppState, Share } from 'react-native';

import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { fakeFetch, server, storage, storeSession } from '@/testing/fake-supabase';

jest.mock('expo-localization', () => ({
  useLocales: jest.fn(),
  useCalendars: () => [{ uses24hourClock: true }],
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

const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const gone = (text: string) => expect(screen.queryByText(text)).toBeNull();
const tab = (name: string) => screen.getByRole('tab', { name });
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const pull = () => {
  const [control] = screen.container.queryAll(({ type: host }) => host === 'RCTRefreshControl');
  return fireEvent(control, 'refresh');
};

const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
/** Açılan uyarı penceresindeki düğmeye basar. */
const answerAlert = (label: string) =>
  act(async () => {
    const buttons = alert.mock.lastCall![2]!;
    buttons.find(({ text }) => text === label)!.onPress?.();
  });

const appStateListeners = new Set<(state: string) => void>();
const appState = (...states: string[]) =>
  act(async () => states.forEach((state) => appStateListeners.forEach((listen) => listen(state))));

const originalFetch = globalThis.fetch;

beforeEach(() => {
  server.reset();
  setLanguage('tr');
  globalThis.fetch = fakeFetch as typeof fetch;
  share.mockClear();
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
  await getSupabase().auth.stopAutoRefresh();
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
});

/** "Bugün" açılmışken "Ev" sekmesine geçer ve sekme açılınca yapılan yenilemenin bitmesini bekler. */
async function openHomeTab(name: string, texts = tr) {
  await seeTitle(texts.tab.today);
  await fireEvent.press(tab(texts.tab.home));
  await seeTitle(name);
  await wait(50);
}

/** Ada oturumu açık başlar; Can ikinci kişidir. */
function people() {
  const ada = server.addAccount('ada@example.com', 'sifre-1234', 'Ada');
  const can = server.addAccount('can@example.com', 'sifre-1234', 'Can');
  storeSession(ada);
  return { ada, can };
}

async function openHome(values = {}, texts = tr) {
  const { ada, can } = people();
  const home = server.addHousehold([ada], values);
  const app = await renderRouter('./app');
  await openHomeTab(home.name, texts);
  return { app, home, ada, can };
}

async function openForm(card: string, title: string) {
  const app = await renderRouter('./app');
  await seeTitle(tr.homeChoice.title);
  await press(card);
  await seeTitle(title);
  return app;
}
const openCreate = () => openForm(tr.homeChoice.createTitle, tr.homeCreate.title);
const openJoin = () => openForm(tr.homeChoice.joinTitle, tr.homeJoin.title);

async function fillCreate(name = 'Bizim ev') {
  await type(tr.field.homeName.label, name);
  await fireEvent.press(screen.getByRole('radio', { name: tr.home.type.housemates }));
}

async function join(code: string) {
  await type(tr.field.code.label, code);
  await press(tr.homeJoin.submit);
}

/** Sıradaki (ya da `skip` kadar sonraki) ev okumasını, dönen işlev çağrılana kadar bekletir. */
function holdNextRead(skip = 0) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let left = skip;
  let waiting = true;
  globalThis.fetch = (async (input: string, init: RequestInit) => {
    const reply = await fakeFetch(input, init);
    if (waiting && String(input).includes('get_my_household') && left-- === 0) {
      waiting = false;
      await held;
    }
    return reply;
  }) as typeof fetch;
  return () => act(async () => release());
}

const removeHome = async () => {
  await press(tr.homeDelete.action);
  await answerAlert(tr.homeDelete.confirm);
};

const leaveHome = async () => {
  await press(tr.homeLeave.action);
  await answerAlert(tr.homeLeave.action);
};

const codeLabel = (code: string) =>
  tr.home.invite.codeLabel.replace('%{code}', [...code].join(' '));
const codeText = (code: string) => screen.getByLabelText(codeLabel(code));

describe.each([
  ['tr', tr, '2 Ocak Cumartesi 14:30'],
  ['en', en, 'Saturday, January 2 at 14:30'],
])('metinler (%s)', (language, texts, date) => {
  beforeEach(() => setLanguage(language));

  test('ev seçimi, ev kurma ve katılma', async () => {
    people();
    await renderRouter('./app');
    await seeTitle(texts.homeChoice.title);
    expect(button(texts.homeChoice.createTitle).props.accessibilityHint).toBe(
      texts.homeChoice.createBody,
    );
    expect(button(texts.homeChoice.joinTitle).props.accessibilityHint).toBe(
      texts.homeChoice.joinBody,
    );

    await press(texts.homeChoice.createTitle);
    await seeTitle(texts.homeCreate.title);
    const { couple, family, housemates } = texts.home.type;
    expect(screen.getAllByRole('radio').map((row) => row.props.accessibilityLabel)).toEqual([
      couple,
      family,
      housemates,
    ]);
    await press(texts.homeCreate.submit);
    expect(screen.getByText(texts.field.homeName.required)).toBeTruthy();
    expect(screen.getByText(texts.field.homeType.required)).toBeTruthy();

    await press(texts.common.back);
    await seeTitle(texts.homeChoice.title);
    await press(texts.homeChoice.joinTitle);
    await seeTitle(texts.homeJoin.title);
    expect(screen.getByText(texts.homeJoin.subtitle)).toBeTruthy();
    await press(texts.homeJoin.submit);
    expect(screen.getByText(texts.field.code.length)).toBeTruthy();
    expect(server.count('create_household') + server.count('join_household')).toBe(0);
  });

  test('tek üyeli ev, paylaşma ve silme onayı', async () => {
    const { home } = await openHome({ type: 'roommates' }, texts);
    expect(screen.getByText(texts.home.type.housemates)).toBeTruthy();
    expect(screen.getByLabelText(texts.home.youLabel.replace('%{name}', 'Ada'))).toBeTruthy();
    expect(screen.getByLabelText(texts.home.waiting)).toBeTruthy();
    expect(screen.getByText(home.invite.code)).toBeTruthy();
    expect(screen.getByText(texts.home.invite.validUntil.replace('%{date}', date))).toBeTruthy();
    expect(screen.getByText(texts.home.invite.renewHint)).toBeTruthy();

    await press(texts.home.invite.share);
    const { message } = share.mock.calls[0][0] as { message: string };
    expect(message).toBe(
      texts.home.invite.shareMessage
        .replace('%{code}', home.invite.code)
        .replace('%{date}', date),
    );
    // H5.3: davet mesajında ev adı yok.
    expect(message).not.toContain(home.name);

    await press(texts.homeDelete.action);
    expect(alert).toHaveBeenCalledWith(
      texts.homeDelete.confirmTitle,
      texts.homeDelete.confirmBody.replace('%{home}', home.name),
      expect.anything(),
    );
  });
});

describe.each([
  ['tr', tr],
  ['en', en],
])('evi yönet (%s)', (language, texts) => {
  beforeEach(() => setLanguage(language));

  /** Düğmenin hemen ardından okunan metin */
  const noteAfter = (label: string) => {
    const texts = screen.getAllByText(/./).map((item) => item.props.children);
    return texts[texts.indexOf(label) + 1];
  };

  test('H13.1, H13.2: tek üyede ayrılma, iki üyede silme kapalı; nedeni ardından gelir', async () => {
    const { home, can } = await openHome({}, texts);
    expect(screen.getByRole('header', { name: texts.home.manage })).toBeTruthy();
    expect(button(texts.homeLeave.action)).toBeDisabled();
    expect(noteAfter(texts.homeLeave.action)).toBe(texts.homeLeave.closed);
    expect(button(texts.homeDelete.action)).toBeEnabled();
    expect(noteAfter(texts.homeDelete.action)).toBe(texts.homeDelete.hint);

    home.members.push(can);
    await pull();
    await see(texts.home.invite.full);
    expect(screen.getByRole('header', { name: texts.home.invite.title })).toBeTruthy();
    expect(button(texts.homeLeave.action)).toBeEnabled();
    expect(noteAfter(texts.homeLeave.action)).toBe(texts.homeLeave.hint);
    expect(button(texts.homeDelete.action)).toBeDisabled();
    expect(noteAfter(texts.homeDelete.action)).toBe(texts.homeDelete.closed);
    for (const label of [texts.home.invite.share, texts.home.invite.renew]) gone(label);
    await press(texts.homeDelete.action);
    expect(alert).not.toHaveBeenCalled();
  });

  test('H14.1, H14.2: onay diğer kişinin adını söyler; ayrılınca bir kez bilgi verilir', async () => {
    const { app, home, ada, can } = await openHome({}, texts);
    home.members.push(can);
    await pull();
    await see(texts.home.invite.full);
    await press(texts.homeLeave.action);
    expect(alert).toHaveBeenCalledWith(
      texts.homeLeave.confirmTitle,
      texts.homeLeave.confirmBody.replace('%{name}', 'Can'),
      [
        expect.objectContaining({ text: texts.common.cancel, style: 'cancel' }),
        expect.objectContaining({ text: texts.homeLeave.action, style: 'destructive' }),
      ],
    );
    await answerAlert(texts.common.cancel);
    expect(server.count('leave_household')).toBe(0);

    await press(texts.homeLeave.action);
    await answerAlert(texts.homeLeave.action);
    await seeTitle(texts.homeChoice.title);
    expect(screen.getByText(texts.homeLeave.done)).toBeTruthy();
    gone(texts.homeDelete.done);
    expect(app.getPathname()).toBe('/home-choice');
    expect(router.canGoBack()).toBe(false);
    expect(server.requests.find(({ path }) => path.includes('leave'))!.body).toEqual({
      p_member_id: `uye-${ada}`,
    });
    expect(home.members).toEqual([can]);

    await press(texts.homeChoice.createTitle);
    await seeTitle(texts.homeCreate.title);
    await press(texts.common.back);
    await seeTitle(texts.homeChoice.title);
    gone(texts.homeLeave.done);
  });
});

describe('evden ayrılma', () => {
  async function openFull() {
    const { ada, can } = people();
    const home = server.addHousehold([ada, can]);
    const app = await renderRouter('./app');
    await openHomeTab(home.name);
    // Canlı bağlantı kurulunca yapılan okuma biter.
    await wait(1_000);
    return { app, home, ada, can };
  }

  test('H14.3: sürerken düğme meşgul, yenileme ve ikinci basış istek göndermez', async () => {
    await openFull();
    const before = server.count('get_my_household');
    let release = () => {};
    server.gate = new Promise((resolve) => (release = resolve));
    await leaveHome();
    expect(button(tr.homeLeave.leaving)).toBeBusy();
    expect(button(tr.homeDelete.action)).toBeDisabled();
    await press(tr.homeLeave.leaving);
    await appState('background', 'active');
    await pull();
    expect(server.count('get_my_household')).toBe(before);
    await act(async () => release());
    await seeTitle(tr.homeChoice.title);
    expect(server.count('leave_household')).toBe(1);
  });

  test('H14.7, E15: eş önce ayrılmışsa düğmenin üstünde bilgi, ekran tek üyeli', async () => {
    const { home, ada, can } = await openFull();
    server.leave(can);
    await leaveHome();
    await see(tr.error.lastMember);
    await see(tr.home.invite.expired);
    expect(screen.getByLabelText(tr.home.waiting)).toBeTruthy();
    expect(button(tr.homeLeave.action)).toBeDisabled();
    expect(button(tr.homeDelete.action)).toBeEnabled();
    expect(home.members).toEqual([ada]);
    // Mesaj "Evi yönet" kartında, basılan düğmenin hemen üstündedir.
    const texts = screen.getAllByText(/./).map((item) => item.props.children);
    expect(texts[texts.indexOf(tr.homeLeave.action) - 1]).toBe(tr.error.lastMember);
    await pull();
    await wait(50);
    gone(tr.error.lastMember);
    await press(tr.home.invite.renew);
    await see(tr.home.invite.renewed);
    gone(tr.error.lastMember);
  });

  test('E15 okunana kadar durur; yenileme ya da yeni katılan kişi kaldırır', async () => {
    const { home, can } = await openFull();
    server.leave(can);
    await leaveHome();
    await see(tr.home.invite.expired);
    // Uygulama öne gelince yapılan sessiz yenileme mesajı silmez.
    await appState('background', 'active');
    await wait(1_000);
    expect(screen.getByText(tr.error.lastMember)).toBeTruthy();
    home.members.push(can);
    await appState('background', 'active');
    await see(tr.home.invite.full);
    gone(tr.error.lastMember);
  });

  test('H14.8: yanıt kaybolmuşsa hata görmeden ev seçimine gider', async () => {
    await openFull();
    server.lostReplies.add('leave_household');
    await leaveHome();
    await seeTitle(tr.homeChoice.title);
    expect(screen.getByText(tr.homeLeave.done)).toBeTruthy();
    gone(tr.error.offline);
  });

  test('H14.8, H14.9: bağlantı kopunca hata düğmenin üstünde, yineleme aynı üyeliği hedefler', async () => {
    const { home, can } = await openFull();
    server.lostReplies.add('household');
    await leaveHome();
    await see(tr.error.offline);
    expect(screen.getAllByText(tr.error.offline)).toHaveLength(1);
    expect(screen.getByText(home.name)).toBeTruthy();
    expect(button(tr.homeLeave.action)).toBeEnabled();
    expect(home.members).toEqual([can]);
    server.lostReplies.clear();
    await leaveHome();
    await seeTitle(tr.homeChoice.title);
    expect(screen.getByText(tr.homeLeave.done)).toBeTruthy();
    const ids = server.requests
      .filter(({ path }) => path.includes('leave_household'))
      .map(({ body }) => body.p_member_id);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
  });

  test('H14.9: istek ulaşmadıysa kişi evde kalır, hata okunana kadar durur', async () => {
    const { home } = await openFull();
    server.failures.set('/leave_household', { status: 500, body: { message: 'ham' } });
    await leaveHome();
    await see(tr.error.unexpected);
    await appState('background', 'active');
    await wait(100);
    expect(screen.getByText(tr.error.unexpected)).toBeTruthy();
    expect(home.members).toHaveLength(2);
    await pull();
    await waitFor(() => gone(tr.error.unexpected));
  });

  test('ayrılma hatası, eş de ayrılınca kapanan düğmenin üstünde kalmaz', async () => {
    const { can } = await openFull();
    server.failures.set('/leave_household', { status: 500, body: {} });
    await leaveHome();
    await see(tr.error.unexpected);
    server.leave(can);
    await appState('background', 'active');
    await see(tr.home.invite.expired);
    gone(tr.error.unexpected);
  });

  test('H14.8: geç gelen yineleme yeni evden ayırmaz, mesaj göstermez', async () => {
    const { ada, can } = await openFull();
    server.leave(ada);
    const next = server.addHousehold([ada, can], { name: 'Yeni ev' });
    server.households.shift();
    await leaveHome();
    await seeTitle('Yeni ev');
    expect(next.members).toEqual([ada, can]);
    gone(tr.error.unexpected);
    gone(tr.homeLeave.done);
  });

  test('H14.8: aynı eve yeniden katılmışsa eski üyeliğin hatası görünmez', async () => {
    const { home, ada, can } = await openFull();
    server.leave(ada);
    home.members.push(ada);
    server.lostReplies.add('leave_household');
    await leaveHome();
    await waitFor(() => expect(button(tr.homeLeave.action)).toBeEnabled());
    await wait(100);
    expect(home.members).toEqual([can, ada]);
    gone(tr.error.offline);
    expect(screen.getByText(home.name)).toBeTruthy();
  });
});

describe('ev kurma', () => {
  test('H4.3: ev kurulur, geri hareketi forma dönmez', async () => {
    people();
    const app = await openCreate();
    await fillCreate(' g\u0306Ev\u200b ');
    await press(tr.homeCreate.submit);
    await seeTitle(tr.tab.today);
    expect(app.getPathname()).toBe('/today');
    expect(router.canGoBack()).toBe(false);
    expect(server.households).toHaveLength(1);
    expect(server.households[0]).toMatchObject({ name: 'ğEv', type: 'roommates' });
  });

  test('uzun ad reddedilir; düzeltince ve seçince hatalar kalkar', async () => {
    people();
    await openCreate();
    await type(tr.field.homeName.label, 'a'.repeat(31));
    await press(tr.homeCreate.submit);
    expect(screen.getByText(tr.field.homeName.tooLong)).toBeTruthy();
    await fillCreate();
    gone(tr.field.homeName.tooLong);
    gone(tr.field.homeType.required);
    expect(screen.getByRole('radio', { name: tr.home.type.housemates })).toBeChecked();
  });

  test('E.4: yanıt kaybolunca yeniden deneme aynı evi açar', async () => {
    people();
    await openCreate();
    await fillCreate();
    server.lostReplies.add('create_household');
    await press(tr.homeCreate.submit);
    await see(tr.error.offline);
    server.lostReplies.clear();
    await press(tr.homeCreate.submit);
    await openHomeTab('Bizim ev');
    expect(server.households).toHaveLength(1);
    const ids = server.requests
      .filter(({ path }) => path.includes('create_household'))
      .map(({ body }) => body.p_request_id);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
    expect(ids[0]).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('E6: zaten evi olan kişi evine gider', async () => {
    const { ada } = people();
    await openCreate();
    server.addHousehold([ada], { name: 'Eski ev' });
    await fillCreate();
    await press(tr.homeCreate.submit);
    await see(tr.error.alreadyInHome);
    await press(tr.common.goHome);
    await openHomeTab('Eski ev');
  });
});

describe('kodla katılma', () => {
  test('H6.1, H6.2: küçük harfli ve boşluklu kodla iki üyeli ev açılır', async () => {
    const { can } = people();
    const home = server.addHousehold([can], { name: 'Can evi' });
    const app = await openJoin();
    await join(` ${home.invite.code.toLowerCase()} `);
    await seeTitle(tr.tab.today);
    expect(app.getPathname()).toBe('/today');
    expect(router.canGoBack()).toBe(false);
    await openHomeTab('Can evi');
    expect(screen.getByLabelText('Can')).toBeTruthy();
    expect(screen.getByLabelText('Ada, sen')).toBeTruthy();
    // H5.6, H13.2: kod yok, ev silinemez, nedenleri yazar.
    expect(screen.getByText(tr.home.invite.full)).toBeTruthy();
    gone(tr.home.invite.renew);
    expect(button(tr.homeDelete.action)).toBeDisabled();
    expect(screen.getByText(tr.homeDelete.closed)).toBeTruthy();
  });

  test('E3: yanlış kod alanın altında, kod silinmez', async () => {
    people();
    await openJoin();
    await join('ZZZZZZ');
    await see(tr.error.codeInvalid);
    expect(screen.getByLabelText(tr.field.code.label).props.value).toBe('ZZZZZZ');
    await type(tr.field.code.label, 'ZZZZZ');
    gone(tr.error.codeInvalid);
  });

  test('E4: süresi dolmuş kod', async () => {
    const { can } = people();
    const home = server.addHousehold([can], { name: 'Can evi' });
    home.invite.status = 'expired';
    await openJoin();
    await join(home.invite.code);
    await see(tr.error.codeExpired);
    // H6.8
    gone('Can evi');
  });

  test('E3: kullanılmış kod, evde yer olsa da çalışmaz', async () => {
    const { can } = people();
    const home = server.addHousehold([can], { name: 'Can evi' });
    home.invite.status = 'used';
    await openJoin();
    await join(home.invite.code);
    await see(tr.error.codeInvalid);
    expect(home.members).toEqual([can]);
  });

  test('E5: dolu ev, düğmesi ev kurmayı açar', async () => {
    const { can } = people();
    const home = server.addHousehold([can, server.addAccount('c@example.com', 'x', 'Cem')]);
    await openJoin();
    await join(home.invite.code);
    await see(tr.error.homeFull);
    await press(tr.homeJoin.createInstead);
    await seeTitle(tr.homeCreate.title);
    await press(tr.common.back);
    await seeTitle(tr.homeChoice.title);
  });

  test('E6: zaten evi olan kişi evine gider', async () => {
    const { ada } = people();
    await openJoin();
    server.addHousehold([ada], { name: 'Eski ev' });
    await join('ZZZZZZ');
    await see(tr.error.alreadyInHome);
    await press(tr.common.goHome);
    await openHomeTab('Eski ev');
  });

  test('E7: sınırda düğme açık kalır', async () => {
    people();
    server.tooManyAttempts = true;
    await openJoin();
    await join('ZZZZZZ');
    await see(tr.error.tooManyAttempts);
    expect(button(tr.homeJoin.submit)).toBeEnabled();
  });

  test('E9: sunucu hatası', async () => {
    people();
    server.failures.set('/join_household', { status: 400, body: { code: '22023', message: 'ham' } });
    await openJoin();
    await join('ZZZZZZ');
    await see(tr.error.unexpected);
    gone('ham');
  });

  test('E.4: yanıt kaybolunca yeniden deneme hata göstermeden eve götürür', async () => {
    const { can } = people();
    const home = server.addHousehold([can], { name: 'Can evi' });
    await openJoin();
    server.lostReplies.add('join_household');
    await join(home.invite.code);
    await see(tr.error.offline);
    server.lostReplies.clear();
    await press(tr.homeJoin.submit);
    await openHomeTab('Can evi');
    expect(home.members).toHaveLength(2);
  });
});

describe('ev ekranı', () => {
  test('H6.4: "Ev" sekmesi yeniden açılınca ikinci üye görünür', async () => {
    const { home, can } = await openHome();
    await fireEvent.press(tab(tr.tab.today));
    home.members.push(can);
    await openHomeTab(home.name);
    await see(tr.home.invite.full);
    expect(screen.getByLabelText('Can')).toBeTruthy();
  });

  test('en uzun adlar kesilmeden görünür', async () => {
    const { ada, can } = people();
    const longest = 'W'.repeat(20);
    server.accounts.get('ada@example.com')!.name = longest;
    server.addHousehold([ada, can], { name: 'M'.repeat(30) });
    await renderRouter('./app');
    await openHomeTab('M'.repeat(30));
    expect(screen.getByText(longest).props.numberOfLines).toBeUndefined();
    expect(screen.getByText(tr.home.you)).toBeTruthy();
  });

  test('H5.5: süresi dolmuş kod paylaşılamaz, yenilenebilir', async () => {
    const { home } = await openHome();
    home.invite.status = 'expired';
    await pull();
    await see(tr.home.invite.expired);
    expect(screen.getByText(tr.home.invite.expiredHelp)).toBeTruthy();
    expect(codeText(home.invite.code).props.selectable).toBe(false);
    gone(tr.home.invite.share);
    gone(tr.home.invite.renewHint);

    await press(tr.home.invite.renew);
    await see(tr.home.invite.renewed);
    expect(button(tr.home.invite.share)).toBeEnabled();
  });

  test('kullanılmış kod süresi dolmuş gibi görünür, yenilenebilir', async () => {
    const invite = { ...server.newInvite(), status: 'used' as const };
    await openHome({ invite });
    expect(screen.getByText(tr.home.invite.expired)).toBeTruthy();
    expect(codeText(invite.code).props.selectable).toBe(false);
    gone(tr.home.invite.share);
    await press(tr.home.invite.renew);
    await see(tr.home.invite.renewed);
    expect(button(tr.home.invite.share)).toBeEnabled();
  });

  test('H5.4: yenilenince yeni kod görünür', async () => {
    const { home } = await openHome();
    const old = home.invite.code;
    await press(tr.home.invite.renew);
    await see(tr.home.invite.renewed);
    expect(home.invite.code).not.toBe(old);
    expect(codeText(home.invite.code)).toBeTruthy();
    gone(old);
    expect(alert).not.toHaveBeenCalled();
  });

  test('yenileme sürerken paylaşma, silme ve ikinci basış kapalı', async () => {
    await openHome();
    let release = () => {};
    server.gate = new Promise((resolve) => (release = resolve));
    await press(tr.home.invite.renew);
    expect(button(tr.home.invite.renewing)).toBeBusy();
    expect(button(tr.home.invite.share)).toBeDisabled();
    expect(button(tr.homeDelete.action)).toBeDisabled();
    await press(tr.home.invite.renewing);
    await appState('background', 'active');
    await pull();
    await act(async () => release());
    await see(tr.home.invite.renewed);
    expect(server.count('renew_invite_code')).toBe(1);
  });

  test('H6.4: aşağı çekince ikinci üye görünür', async () => {
    const { home, can } = await openHome();
    home.members.push(can);
    await pull();
    await see(tr.home.invite.full);
    expect(screen.getByLabelText('Can')).toBeTruthy();
    gone(tr.home.invite.renew);
  });

  test('H6.4: uygulama öne gelince yenilenir, paylaşım menüsü kapanınca yenilenmez', async () => {
    const { home, can } = await openHome();
    const before = server.count('get_my_household');
    await appState('inactive', 'active');
    expect(server.count('get_my_household')).toBe(before);
    home.members.push(can);
    await appState('inactive', 'background', 'inactive', 'active');
    await see(tr.home.invite.full);
    expect(server.count('get_my_household')).toBe(before + 1);
  });

  test('yenileme başarısızsa bilgiler kalır, yeniden denenir', async () => {
    const { home } = await openHome();
    server.online = false;
    await pull();
    await see(tr.error.offline);
    expect(screen.getByText(home.name)).toBeTruthy();
    // Kod belirsiz değil: yalnızca okuma başarısız oldu.
    expect(button(tr.home.invite.share)).toBeEnabled();
    server.online = true;
    await press(tr.common.retry);
    await waitFor(() => gone(tr.error.offline));
  });

  test('ev bulunamazsa ev seçimi bilgi kutusuz açılır', async () => {
    await openHome();
    server.households.length = 0;
    await pull();
    await seeTitle(tr.homeChoice.title);
    gone(tr.homeDelete.done);
  });

  test('geç gelen eski yenileme yanıtı yeni kodun yerine geçmez', async () => {
    const { home } = await openHome();
    const old = home.invite.code;
    const release = holdNextRead();
    await pull();
    await press(tr.home.invite.renew);
    await see(tr.home.invite.renewed);
    await release();
    await wait(100);
    gone(old);
    expect(codeText(home.invite.code)).toBeTruthy();
  });

  test('hesap silinmişse oturum kapanır', async () => {
    await openHome();
    server.failures.set('/get_my_household', { status: 403, body: { code: '42501' } });
    await pull();
    await seeTitle(tr.signIn.title);
    expect(storage.size).toBe(0);
  });

  test('403 dışındaki yetki hatası oturumu kapatmaz', async () => {
    const { home } = await openHome();
    server.failures.set('/get_my_household', { status: 401, body: { code: '42501' } });
    await pull();
    await see(tr.error.unexpected);
    expect(screen.getByText(home.name)).toBeTruthy();
    expect(storage.size).toBe(1);
  });

  test('H3.3: çıkıştan sonra gelen yanıt önceki evi göstermez', async () => {
    const { app } = await openHome();
    let release = () => {};
    server.gate = new Promise((resolve) => (release = resolve));
    await press(tr.home.invite.renew);
    await press(tr.common.signOut);
    await seeTitle(tr.signIn.title);
    await act(async () => release());
    await wait(100);
    expect(app.getPathname()).toBe('/sign-in');
  });
});

describe('kodun belirsiz kaldığı an', () => {
  test('bağlantı yok: paylaşma kapanır, tek otomatik istek gider, tek hata görünür', async () => {
    const { home } = await openHome();
    // Canlı bağlantı kurulunca yapılan okuma biter.
    await wait(1_000);
    const before = server.count('get_my_household');
    server.online = false;
    await press(tr.home.invite.renew);
    await see(tr.error.offline);
    await wait(60_000);
    expect(server.count('get_my_household')).toBe(before + 1);
    expect(screen.getAllByText(tr.error.offline)).toHaveLength(1);
    gone(tr.common.retry);

    expect(button(tr.home.invite.share)).toBeDisabled();
    await press(tr.home.invite.share);
    expect(share).not.toHaveBeenCalled();
    expect(codeText(home.invite.code).props.selectable).toBe(false);
    expect(button(tr.home.invite.renew)).toBeEnabled();
    expect(button(tr.homeDelete.action)).toBeEnabled();

    // Bağlantı gelir; kod aynı olduğu için normale döner.
    server.online = true;
    await pull();
    await waitFor(() => expect(button(tr.home.invite.share)).toBeEnabled());
    gone(tr.error.offline);
  });

  test('yenileme sunucuda tamamlanmışsa yeni kod ve "hazır" bilgisi gelir', async () => {
    const { home } = await openHome();
    const old = home.invite.code;
    server.lostReplies.add('renew_invite_code');
    await press(tr.home.invite.renew);
    await see(tr.home.invite.renewed);
    gone(tr.error.offline);
    gone(old);
    expect(codeText(home.invite.code)).toBeTruthy();
  });

  test('yeni kod sonraki yenilemede öğrenilirse de "hazır" bilgisi gelir', async () => {
    const { home } = await openHome();
    server.lostReplies.add('household').add('renew_invite_code');
    await press(tr.home.invite.renew);
    await see(tr.error.offline);
    server.lostReplies.clear();
    await appState('background', 'active');
    await see(tr.home.invite.renewed);
    expect(codeText(home.invite.code)).toBeTruthy();
  });

  test('kod aynıysa hata kişi bir şey yapana kadar kalır', async () => {
    await openHome();
    server.failures.set('/renew_invite_code', { status: 500, body: { message: 'ham' } });
    await press(tr.home.invite.renew);
    await see(tr.error.unexpected);
    await waitFor(() => expect(button(tr.home.invite.share)).toBeEnabled());
    await appState('background', 'active');
    expect(screen.getByText(tr.error.unexpected)).toBeTruthy();
    await pull();
    await waitFor(() => gone(tr.error.unexpected));
  });

  test('otomatik okuma sürerken yenileme açık, geç gelen okuma yeni kodu ezmez', async () => {
    const { home } = await openHome();
    const old = home.invite.code;
    const release = holdNextRead();
    server.failures.set('/renew_invite_code', { status: 500, body: {} });
    await press(tr.home.invite.renew);
    await see(tr.error.unexpected);
    expect(button(tr.home.invite.renew)).toBeEnabled();
    expect(button(tr.homeDelete.action)).toBeEnabled();
    expect(button(tr.home.invite.share)).toBeDisabled();

    server.failures.clear();
    await press(tr.home.invite.renew);
    await see(tr.home.invite.renewed);
    await release();
    await wait(100);
    gone(old);
    expect(codeText(home.invite.code)).toBeTruthy();
    expect(button(tr.home.invite.share)).toBeEnabled();
  });

  test('otomatik okuma sürerken silme açık, geç gelen okuma silinen evi geri getirmez', async () => {
    const { app } = await openHome();
    // İlk okuma silmeden önceki denetimdir.
    const release = holdNextRead(1);
    server.failures.set('/delete_household', { status: 500, body: {} });
    await removeHome();
    await see(tr.error.unexpected);
    expect(button(tr.homeDelete.action)).toBeEnabled();
    expect(button(tr.home.invite.renew)).toBeEnabled();
    expect(button(tr.home.invite.share)).toBeDisabled();

    server.failures.clear();
    await removeHome();
    await seeTitle(tr.homeChoice.title);
    await release();
    await wait(100);
    expect(app.getPathname()).toBe('/home-choice');
    expect(screen.getByText(tr.homeDelete.done)).toBeTruthy();
  });

  test('H7.7: kişi başka eve geçmişse yenilemenin hatası ve "hazır" bilgisi görünmez', async () => {
    const { ada } = await openHome();
    server.households.length = 0;
    server.addHousehold([ada], { name: 'Yeni ev' });
    server.failures.set('/renew_invite_code', { status: 500, body: {} });
    await press(tr.home.invite.renew);
    await seeTitle('Yeni ev');
    gone(tr.error.unexpected);
    gone(tr.home.invite.renewed);
    expect(button(tr.home.invite.share)).toBeEnabled();
  });

  test('E11: yenilerken ikinci kişi katılmışsa iki üyeli hâl ve bilgi görünür', async () => {
    const { home, can } = await openHome();
    home.members.push(can);
    await press(tr.home.invite.renew);
    await see(tr.error.renewHomeFull);
    await see(tr.home.invite.full);
    gone(tr.home.invite.renew);
  });
});

describe('ev silme', () => {
  test('H7.2: vazgeçince istek gitmez', async () => {
    await openHome();
    await press(tr.homeDelete.action);
    await answerAlert(tr.homeDelete.cancel);
    expect(server.count('delete_household')).toBe(0);
  });

  test('H7.3: silinince ev seçimi ve bir kez "Ev silindi"', async () => {
    const { app } = await openHome();
    await removeHome();
    await seeTitle(tr.homeChoice.title);
    expect(screen.getByText(tr.homeDelete.done)).toBeTruthy();
    expect(app.getPathname()).toBe('/home-choice');
    expect(router.canGoBack()).toBe(false);

    await press(tr.homeChoice.joinTitle);
    await seeTitle(tr.homeJoin.title);
    await press(tr.common.back);
    await seeTitle(tr.homeChoice.title);
    gone(tr.homeDelete.done);
  });

  test('E10: silerken ikinci kişi katılmışsa ev kalır', async () => {
    const { home, can } = await openHome();
    home.members.push(can);
    await removeHome();
    await see(tr.error.deleteHomeFull);
    await see(tr.home.invite.full);
    expect(button(tr.homeDelete.action)).toBeDisabled();
    expect(server.households).toHaveLength(1);
  });

  test('H7.7: yanıt kaybolmuşsa hata görmeden ev seçimine gider', async () => {
    await openHome();
    server.lostReplies.add('delete_household');
    await removeHome();
    await seeTitle(tr.homeChoice.title);
    gone(tr.error.offline);
    expect(screen.getByText(tr.homeDelete.done)).toBeTruthy();
  });

  test('H7.7: bağlantı kopunca hata düğmenin üstünde, yineleme hatasız biter', async () => {
    await openHome();
    // Silme sunucuda tamamlanır; ne yanıtı ne sonraki okuma telefona ulaşır.
    globalThis.fetch = (async (input: string, init: RequestInit) => {
      if (String(input).includes('delete_household')) server.lostReplies.add('household');
      return fakeFetch(input, init);
    }) as typeof fetch;
    await removeHome();
    await see(tr.error.offline);
    expect(button(tr.home.invite.share)).toBeDisabled();
    expect(server.households).toHaveLength(0);
    globalThis.fetch = fakeFetch as typeof fetch;
    server.lostReplies.clear();
    await removeHome();
    await seeTitle(tr.homeChoice.title);
    expect(screen.getByText(tr.homeDelete.done)).toBeTruthy();
    expect(server.count('delete_household')).toBe(1);
  });

  test('silmeden önceki denetim başarısızsa istek gitmez, kod paylaşılabilir kalır', async () => {
    await openHome();
    server.online = false;
    await removeHome();
    await see(tr.error.offline);
    expect(server.count('delete_household')).toBe(0);
    expect(button(tr.home.invite.share)).toBeEnabled();
  });

  test('kişi başka telefonundan ayrılmışsa ev durur ve "Ev silindi" yazmaz', async () => {
    const { home, ada, can } = await openHome();
    home.members.push(can);
    server.leave(ada);
    await removeHome();
    await seeTitle(tr.homeChoice.title);
    gone(tr.homeDelete.done);
    expect(server.households).toEqual([home]);
  });

  test('E10 görülmüş, sonra başka telefondan ayrılınmışsa "Ev silindi" yazmaz', async () => {
    const { home, ada, can } = await openHome();
    home.members.push(can);
    globalThis.fetch = (async (input: string, init: RequestInit) => {
      const reply = await fakeFetch(input, init);
      if (String(input).includes('delete_household')) server.online = false;
      return reply;
    }) as typeof fetch;
    await removeHome();
    await see(tr.error.deleteHomeFull);
    globalThis.fetch = fakeFetch as typeof fetch;
    server.online = true;
    server.leave(ada);
    await pull();
    await seeTitle(tr.homeChoice.title);
    gone(tr.homeDelete.done);
  });

  test('H7.7: geç gelen yineleme kişinin yeni evini silmez', async () => {
    const { ada } = await openHome();
    server.households.length = 0;
    server.addHousehold([ada], { name: 'Yeni ev' });
    await removeHome();
    await seeTitle('Yeni ev');
    expect(server.households).toHaveLength(1);
    gone(tr.homeDelete.done);
  });

  test('H7.7: kişi başka eve geçmişse kaybolan silmenin hatası görünmez', async () => {
    const { ada } = await openHome();
    server.households.length = 0;
    server.addHousehold([ada], { name: 'Yeni ev' });
    server.lostReplies.add('delete_household');
    await removeHome();
    await seeTitle('Yeni ev');
    gone(tr.error.offline);
    expect(button(tr.home.invite.share)).toBeEnabled();
  });

  test('H7.7: yinelenen silme yeni evi açınca eski evin belirsizliği kalmaz', async () => {
    const { ada } = await openHome();
    server.lostReplies.add('household').add('renew_invite_code');
    await press(tr.home.invite.renew);
    await see(tr.error.offline);
    server.lostReplies.clear();
    server.households.length = 0;
    server.addHousehold([ada], { name: 'Yeni ev' });
    await removeHome();
    await seeTitle('Yeni ev');
    expect(button(tr.home.invite.share)).toBeEnabled();
    await pull();
    await wait(100);
    gone(tr.home.invite.renewed);
  });
});
