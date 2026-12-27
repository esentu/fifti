import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, Alert } from 'react-native';

import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
import { forgetSection, placeSection, revealedSection } from '@/testing/fake-scroll';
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

const setLanguage = (languageCode: string) =>
  jest
    .mocked(useLocales)
    .mockReturnValue([{ languageCode }] as unknown as ReturnType<typeof useLocales>);

const fill = (text: string, values: Record<string, string>) =>
  Object.entries(values).reduce((result, [key, value]) => result.replace(`%{${key}}`, value), text);
/** Tutarla "TL" arasındaki boşluk bölünmez. */
const tl = (amount: string) => `${amount}\u00a0TL`;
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
const field = (name: string) => screen.getByLabelText(name);
const typeAmount = (text: string, texts = tr) =>
  fireEvent.changeText(field(texts.field.amount.label), text);
const typeNote = (text: string) => fireEvent.changeText(field(tr.field.note.label), text);
const checked = () =>
  screen
    .getAllByRole('radio')
    .filter((item) => item.props.accessibilityState.checked)
    .map((item) => item.props.accessibilityLabel);
const rows = () =>
  screen.queryAllByHintText(tr.expense.edit).map((item) => item.props.accessibilityLabel);
const bodies = (name: string) =>
  server.requests.filter(({ path }) => path.includes(name)).map(({ body }) => body);
/** Toplam kartındaki tutar */
const total = () => {
  const texts = screen.getAllByText(/./).map((item) => item.props.children);
  return texts[texts.indexOf(tr.expenses.total) + 1];
};

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
const answerAlert = (label: string) =>
  act(async () => alert.mock.lastCall![2]!.find(({ text }) => text === label)!.onPress?.());
const originalFetch = globalThis.fetch;
const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
  jest.spyOn(console, level),
);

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
  logs.forEach((log) => log.mockReset());
});

afterEach(async () => {
  await cleanup();
  forgetSection();
  await getSupabase().auth.stopAutoRefresh();
  await jest.advanceTimersByTimeAsync(1_000);
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
  // G.11: tutar, kategori ve not hiçbir günlüğe yazılmaz.
  const logged = JSON.stringify(logs.flatMap((log) => log.mock.calls.map((call) => call.map(String))));
  for (const secret of ['Gizli not', '125050', '1.250,50', 'groceries']) {
    expect(logged).not.toContain(secret);
  }
});

type Values = Parameters<typeof server.addExpense>[1];
type Options = { alone?: boolean; expenses?: Values[]; texts?: typeof tr };

/** Ada'nın oturumuyla "Giderler"i açar; `alone` değilse Can da evdedir. */
async function openExpenses({ alone = false, expenses = [], texts = tr }: Options = {}) {
  const ada = server.addAccount('ada@example.com', 'sifre-1234', 'Ada');
  const can = server.addAccount('can@example.com', 'sifre-1234', 'Can');
  storeSession(ada);
  const home = server.addHousehold(alone ? [ada] : [ada, can]);
  expenses.forEach((expense) => server.addExpense(home.id, expense));
  const app = await renderRouter('./app');
  await seeTitle(texts.tab.today);
  await wait(50);
  await pressTab(texts.tab.expenses);
  await seeTitle(texts.tab.expenses);
  await wait(50);
  return { app, home, ada, can };
}

async function openAdd(options: Options = {}) {
  const opened = await openExpenses(options);
  const texts = options.texts ?? tr;
  await press(options.expenses?.length ? texts.expense.add : texts.expenses.empty.add);
  await seeTitle(texts.expenseForm.addTitle);
  await wait(50);
  return opened;
}

/** İlk satırdaki gideri açar. */
async function openEdit(values: Values = {}, options: Options = {}) {
  const opened = await openExpenses({ ...options, expenses: [values] });
  await fireEvent.press(screen.getAllByHintText(tr.expense.edit)[0]);
  await seeTitle(tr.expenseForm.editTitle);
  await wait(50);
  return { ...opened, expense: server.expenses[0] };
}

const TODAY_LONG = '26 Aralık Cumartesi';

describe.each<[string, typeof tr, string, string, string]>([
  ['tr', tr, TODAY_LONG, 'Aralık 2026', '1.250,50'],
  ['en', en, 'Saturday, December 26', 'December 2026', '1,250.50'],
])('metinler (%s)', (language, texts, day, month, amount) => {
  beforeEach(() => setLanguage(language));

  test('H15.2, H15.4, H15.9: tutar ve kategoriyle eklenir, günü söylenir', async () => {
    const { app, home, ada } = await openAdd({ texts });
    expect(checked()).toEqual([texts.expense.payer.me, texts.date.todayOption]);
    // Yardımı ekran okuyucu alanın kendisinden okur.
    for (const { label, hint } of [texts.field.note, texts.field.amount]) {
      expect(screen.getByText(hint, { includeHiddenElements: true })).toBeTruthy();
      expect(field(label).props.accessibilityHint).toBe(hint);
    }
    await typeAmount('1250,5', texts);
    expect(
      screen.getByText(fill(texts.field.amount.understood, { amount: tl(amount) }), {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
    await choose(texts.expense.category.groceries);
    await press(texts.expenseForm.add);
    await see(fill(texts.expense.added, { date: day }));
    expect(app.getPathname()).toBe('/expenses');
    expect(screen.getByText(month)).toBeTruthy();
    expect(
      button(
        [texts.expense.category.groceries, tl(amount), day, texts.expense.paidBy.me].join(', '),
      ),
    ).toBeTruthy();
    expect(bodies('create_expense')).toEqual([
      {
        p_household_id: home.id,
        p_amount: 125050,
        p_category: 'groceries',
        p_spent_on: '2026-12-26',
        p_payer: server.memberId(ada),
        p_note: null,
        p_request_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      },
    ]);
  });

  test('H16.7: hiç gider yokken ekran eklemeye çağırır', async () => {
    await openExpenses({ texts });
    expect(screen.getByText(texts.expenses.empty.title)).toBeTruthy();
    expect(screen.getByText(texts.expenses.empty.body)).toBeTruthy();
    expect(screen.queryByRole('button', { name: texts.expense.add })).toBeNull();
  });
});

describe('aylık liste', () => {
  test('H16.2, H16.3, H16.5: sıra, satır bilgileri ve toplam', async () => {
    const { ada, can } = await openExpenses();
    const home = server.households[0].id;
    server.addExpense(home, { spent_on: '2026-12-03', payer: can, note: 'Pazar', amount: 12550 });
    server.addExpense(home, { spent_on: '2026-12-26', payer: ada, category: 'bills' });
    server.addExpense(home, { spent_on: '2026-12-26', amount: 1, category: 'other' });
    server.addExpense(home, { spent_on: '2026-11-30' });
    server.addExpense(home, { spent_on: '2026-12-26', deleted: true });
    await pressTab(tr.tab.today);
    await pressTab(tr.tab.expenses);
    await wait(50);
    expect(rows()).toEqual([
      `Diğer, ${tl('0,01')}, ${TODAY_LONG}, Ortak hesaptan ödendi`,
      `Faturalar, ${tl('100,00')}, ${TODAY_LONG}, Sen ödedin`,
      `Market, ${tl('125,50')}, 3 Aralık Perşembe, Can ödedi, Pazar`,
    ]);
    expect(total()).toBe(tl('225,51'));
  });

  test('H16.4: 12 ay geriye gidilir, "Bu aya dön" geri getirir', async () => {
    await openExpenses({ expenses: [{}] });
    expect(button(tr.expenses.nextMonth)).toBeDisabled();
    expect(screen.queryByRole('button', { name: tr.expenses.backToThisMonth })).toBeNull();
    for (let count = 0; count < 12; count++) {
      await press(tr.expenses.previousMonth);
      await wait(20);
    }
    await see('Aralık 2025');
    expect(button(tr.expenses.previousMonth)).toBeDisabled();
    expect(screen.getByText(tr.expenses.emptyMonth.title)).toBeTruthy();
    expect(total()).toBe(tl('0,00'));
    await press(tr.expenses.backToThisMonth);
    await see('Aralık 2026');
    expect(rows()).toHaveLength(1);
  });

  test('H16.4: daha eski gider varsa onun ayına kadar gidilir', async () => {
    await openExpenses({ expenses: [{ spent_on: '2025-10-15' }] });
    expect(screen.getByText(tr.expenses.emptyMonth.title)).toBeTruthy();
    expect(screen.queryByText(tr.expenses.empty.title)).toBeNull();
    for (let count = 0; count < 14; count++) {
      await press(tr.expenses.previousMonth);
      await wait(20);
    }
    await see('Ekim 2025');
    expect(rows()).toHaveLength(1);
    expect(button(tr.expenses.previousMonth)).toBeDisabled();
  });

  test('açılan ay toplamıyla birlikte bir kez okunur', async () => {
    await openExpenses({ expenses: [{ spent_on: '2026-11-02' }] });
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockClear();
    await press(tr.expenses.previousMonth);
    await wait(500);
    expect(say.mock.calls.map(([message]) => message)).toEqual([
      `Kasım 2026, ${tr.expenses.total}: ${tl('100,00')}`,
    ]);
  });

  test('hızlı ay değişiminde geç gelen yanıt bakılan ayı bozmaz', async () => {
    await openExpenses({ expenses: [{ spent_on: '2026-10-05' }, {}] });
    const release = hold();
    await press(tr.expenses.previousMonth);
    await press(tr.expenses.previousMonth);
    await release();
    await wait(50);
    expect(screen.getByText('Ekim 2026')).toBeTruthy();
    expect(rows()).toHaveLength(1);
  });

  test('H16.8: ay değişince bu aya bakan ekran ilerler, geçmiş aya bakan kalır', async () => {
    await openExpenses({ expenses: [{}] });
    server.today = '2027-01-01';
    await pressTab(tr.tab.today);
    await pressTab(tr.tab.expenses);
    await see('Ocak 2027');
    await press(tr.expenses.previousMonth);
    await see('Aralık 2026');
    server.today = '2027-02-01';
    await pressTab(tr.tab.today);
    await pressTab(tr.tab.expenses);
    await wait(50);
    expect(screen.getByText('Aralık 2026')).toBeTruthy();
  });

  test('H19.3: okunamayan liste yeniden denenir', async () => {
    const release = hold();
    server.online = true;
    await release();
    server.failures.set('get_expenses', { status: 500, body: { message: 'ham' } });
    await openExpenses({ expenses: [{}] });
    await see(tr.error.unexpected);
    server.failures.clear();
    await press(tr.common.retry);
    await wait(50);
    expect(rows()).toHaveLength(1);
    gone(tr.error.unexpected);
  });

  test('H16.6, H19.4: ayrılanın adı yazmaz, kişi toplamı yoktur', async () => {
    const { can } = await openExpenses();
    server.addExpense(server.households[0].id, { payer: can });
    server.leave(can);
    await pressTab(tr.tab.today);
    await pressTab(tr.tab.expenses);
    await wait(50);
    expect(screen.getByText(tr.expense.paidBy.former)).toBeTruthy();
    expect(screen.getAllByText(tl('100,00'))).toHaveLength(2);
    gone('Can');
  });
});

describe('ekleme', () => {
  test('H15.3: boş form gönderilmez, düzeltilen alanın hatası kalkar', async () => {
    await openAdd();
    await press(tr.expenseForm.add);
    await see(tr.field.amount.required);
    expect(screen.getByText(tr.field.category.required)).toBeTruthy();
    await typeAmount('1250.500');
    gone(tr.field.amount.required);
    await choose(tr.expense.category.other);
    gone(tr.field.category.required);
    await press(tr.expenseForm.add);
    await see(tr.field.amount.invalid);
    await typeAmount('0');
    await press(tr.expenseForm.add);
    await see(fill(tr.field.amount.tooSmall, { min: tl('0,01') }));
    await typeAmount('1000000,01');
    await press(tr.expenseForm.add);
    await see(fill(tr.field.amount.tooLarge, { max: tl('1.000.000,00') }));
    await typeAmount('5');
    await typeNote('a'.repeat(51));
    await press(tr.expenseForm.add);
    await see(tr.field.note.tooLong);
    expect(server.count('create_expense')).toBe(0);
  });

  test('H15.8: tek üyeli evde kişinin kendisi ve "Ortak hesap" vardır', async () => {
    await openAdd({ alone: true });
    expect(radio(tr.expense.payer.me)).toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Can' })).toBeNull();
    await typeAmount('45');
    await choose(tr.expense.category.rent);
    await fireEvent.press(screen.getByRole('radio', { name: new RegExp(tr.expense.payer.shared) }));
    await press(tr.expenseForm.add);
    await see(tr.expense.paidBy.shared);
    expect(server.expenses[0]).toMatchObject({ payer: 'shared', category: 'housing' });
  });

  test('H15.9: geçmiş aya yazılan gider kendi ayını açar', async () => {
    const { can } = await openAdd();
    await typeAmount('20');
    await choose(tr.expense.category.transport);
    await choose('Can');
    await choose(tr.date.otherOption);
    await press(tr.expenses.previousMonth);
    await choose('30 Kasım Pazartesi');
    await typeNote('  Gizli not ');
    await press(tr.expenseForm.add);
    await see(fill(tr.expense.added, { date: '30 Kasım Pazartesi' }));
    expect(screen.getByText('Kasım 2026')).toBeTruthy();
    expect(rows()).toEqual([
      `Ulaşım, ${tl('20,00')}, 30 Kasım Pazartesi, Can ödedi, Gizli not`,
    ]);
    expect(server.expenses[0]).toMatchObject({ payer: can, note: 'Gizli not' });
  });

  test('H15.7: yalnızca bugüne kadarki günler ve en çok 12 ay öncesi seçilir', async () => {
    await openAdd();
    await choose(tr.date.yesterdayOption);
    expect(screen.getByText('25 Aralık Cuma')).toBeTruthy();
    await choose(tr.date.otherOption);
    expect(screen.queryByRole('radio', { name: '27 Aralık Pazar' })).toBeNull();
    expect(button(tr.expenses.nextMonth)).toBeDisabled();
    for (let count = 0; count < 12; count++) await press(tr.expenses.previousMonth);
    expect(button(tr.expenses.previousMonth)).toBeDisabled();
    await choose('1 Aralık Pazartesi');
    expect(screen.getByText('1 Aralık 2025 Pazartesi')).toBeTruthy();
  });

  test('H15.7: form açıkken ay değişip gün eskirse hata alanın altında, sınır yeni', async () => {
    await openAdd({ expenses: [{}] });
    await typeAmount('5');
    await choose(tr.expense.category.fun);
    await choose(tr.date.otherOption);
    for (let count = 0; count < 12; count++) await press(tr.expenses.previousMonth);
    await choose('1 Aralık Pazartesi');
    server.today = '2027-01-01';
    await press(tr.expenseForm.add);
    await see(fill(tr.field.expenseDate.outOfRange, { date: '1 Ocak 2026 Perşembe' }));
    expect(field(tr.field.amount.label).props.value).toBe('5');
    await choose(tr.date.todayOption);
    await press(tr.expenseForm.add);
    await see(fill(tr.expense.added, { date: '1 Ocak Cuma' }));
    expect(server.expenses.at(-1)!.spent_on).toBe('2027-01-01');
  });

  test('H15.10: çift dokunuş tek istek gönderir', async () => {
    await openAdd();
    await typeAmount('5');
    await choose(tr.expense.category.fun);
    const release = hold();
    const add = button(tr.expenseForm.add);
    await act(async () => {
      add.props.onClick?.({ stopPropagation() {} });
      add.props.onClick?.({ stopPropagation() {} });
    });
    await wait(10);
    expect(button(tr.expenseForm.adding)).toBeBusy();
    expect(button(tr.common.cancel)).toBeEnabled();
    expect(radio(tr.expense.category.other)).toBeDisabled();
    await release();
    await see(tr.expense.paidBy.me);
    expect(server.count('create_expense')).toBe(1);
  });

  test('H15.10, H19.3: yanıt kaybolursa form kalır, aynı kimlikle yinelenir', async () => {
    await openAdd();
    await typeAmount('1250,50');
    await choose(tr.expense.category.groceries);
    await typeNote('Gizli not');
    server.lostReplies.add('create_expense');
    await press(tr.expenseForm.add);
    await see(tr.error.offline);
    expect(field(tr.field.amount.label).props.value).toBe('1250,50');
    expect(radio(tr.expense.category.groceries)).toBeChecked();
    server.lostReplies.clear();
    await press(tr.expenseForm.add);
    await see(fill(tr.expense.added, { date: TODAY_LONG }));
    const [first, second] = bodies('create_expense');
    expect(second.p_request_id).toBe(first.p_request_id);
    expect(server.expenses).toHaveLength(1);
    expect(server.count('update_expense')).toBe(0);
  });

  test('H15.10: yanıt kaybolduktan sonra değişen alanlar düzenlemeyle yazılır', async () => {
    const { can } = await openAdd();
    await typeAmount('100');
    await choose(tr.expense.category.groceries);
    server.lostReplies.add('create_expense');
    await press(tr.expenseForm.add);
    await see(tr.error.offline);
    // Eş bu arada kategoriyi değiştirdi; kişi ona dokunmadı.
    server.expenses[0].category = 'dining';
    server.lostReplies.clear();
    await typeAmount('150');
    await choose('Can');
    await press(tr.expenseForm.add);
    await see(fill(tr.expense.added, { date: TODAY_LONG }));
    expect(server.expenses).toHaveLength(1);
    expect(server.expenses[0]).toMatchObject({ amount: 15000, payer: can, category: 'dining' });
    const [first, second] = bodies('create_expense');
    expect(second.p_request_id).toBe(first.p_request_id);
    const [edit] = bodies('update_expense');
    expect(edit.p_changes).toEqual({ amount: 15000, payer: server.memberId(can) });
    expect(edit.p_request_id).not.toBe(first.p_request_id);
    expect(total()).toBe(tl('150,00'));
  });

  test('H15.10: ilk istek sunucuya hiç ulaşmadıysa son hâli tek istekle eklenir', async () => {
    await openAdd();
    await typeAmount('100');
    await choose(tr.expense.category.groceries);
    server.online = false;
    await press(tr.expenseForm.add);
    await see(tr.error.offline);
    server.online = true;
    await typeAmount('150');
    await press(tr.expenseForm.add);
    await see(fill(tr.expense.added, { date: TODAY_LONG }));
    expect(server.expenses.map(({ amount }) => amount)).toEqual([15000]);
    expect(server.count('update_expense')).toBe(0);
  });

  test('H15.10: iki yanıt üst üste kaybolsa da son yazılan kalır', async () => {
    await openAdd();
    await choose(tr.expense.category.groceries);
    server.lostReplies.add('create_expense').add('update_expense');
    await typeAmount('100');
    await press(tr.expenseForm.add);
    await see(tr.error.offline);
    server.lostReplies.delete('create_expense');
    await typeAmount('150');
    await press(tr.expenseForm.add);
    await wait(50);
    expect(server.expenses[0].amount).toBe(15000);
    server.lostReplies.clear();
    // İlk değere dönülür; sunucuda 150 kalmamalıdır.
    await typeAmount('100');
    await press(tr.expenseForm.add);
    await see(fill(tr.expense.added, { date: TODAY_LONG }));
    expect(server.expenses.map(({ amount }) => amount)).toEqual([10000]);
  });

  test('H17.4: eklemenin ve düzenlemenin yanıtı kaybolunca aynı içerik eşin yazdığını ezmez', async () => {
    const { can } = await openAdd();
    await choose(tr.expense.category.groceries);
    server.lostReplies.add('create_expense').add('update_expense');
    await typeAmount('100');
    await press(tr.expenseForm.add);
    await see(tr.error.offline);
    server.lostReplies.delete('create_expense');
    await typeAmount('150');
    await typeNote('Pazar');
    await choose('Can');
    await press(tr.expenseForm.add);
    await wait(50);
    expect(server.expenses[0]).toMatchObject({ amount: 15000, note: 'Pazar', payer: can });
    server.expenses[0].amount = 13000;
    server.lostReplies.clear();
    await press(tr.expenseForm.add);
    await see(fill(tr.expense.added, { date: TODAY_LONG }));
    const [first, second] = bodies('update_expense');
    expect(second).toEqual(first);
    expect(server.expenses).toHaveLength(1);
    expect(server.expenses[0]).toMatchObject({ amount: 13000, note: 'Pazar' });
    expect(total()).toBe(tl('130,00'));
  });

  test('E16: yanıtı kaybolan gider bu arada silindiyse yeniden oluşmaz', async () => {
    await openAdd();
    await typeAmount('100');
    await choose(tr.expense.category.groceries);
    server.lostReplies.add('create_expense');
    await press(tr.expenseForm.add);
    await see(tr.error.offline);
    server.expenses[0].deleted = true;
    server.lostReplies.clear();
    await press(tr.expenseForm.add);
    await see(tr.error.expenseDeleted);
    await see(tr.expenses.empty.title);
    expect(server.expenses).toHaveLength(1);
  });

  test('E9: sunucu hatasında form kalır', async () => {
    await openAdd();
    await typeAmount('100');
    await choose(tr.expense.category.groceries);
    server.failures.set('create_expense', { status: 500, body: { message: 'ham' } });
    await press(tr.expenseForm.add);
    await see(tr.error.unexpected);
    expect(field(tr.field.amount.label).props.value).toBe('100');
  });

  test('E14: seçilen kişi ayrılmışsa seçim boşalır, öbür alanlar kalır', async () => {
    const { can } = await openAdd();
    await typeAmount('100');
    await choose(tr.expense.category.groceries);
    await choose('Can');
    server.leave(can);
    await press(tr.expenseForm.add);
    await see(tr.error.memberLeft);
    await wait(50);
    expect(screen.queryByRole('radio', { name: 'Can' })).toBeNull();
    expect(screen.queryByRole('radio', { name: tr.expense.payer.former })).toBeNull();
    expect(field(tr.field.amount.label).props.value).toBe('100');
    const sent = server.count('create_expense');
    await press(tr.expenseForm.add);
    await wait(50);
    expect(server.count('create_expense')).toBe(sent);
    await choose(tr.expense.payer.me);
    gone(tr.error.memberLeft);
    await press(tr.expenseForm.add);
    await see(tr.expense.paidBy.me);
  });

  test('vazgeçilen formun geç yanıtı listeye işlenir, ay ve bilgi değişmez', async () => {
    const { app } = await openAdd();
    await typeAmount('100');
    await choose(tr.expense.category.groceries);
    const release = hold();
    await press(tr.expenseForm.add);
    await press(tr.common.cancel);
    await seeTitle(tr.tab.expenses);
    await release();
    await wait(50);
    expect(app.getPathname()).toBe('/expenses');
    expect(rows()).toHaveLength(1);
    gone(fill(tr.expense.added, { date: TODAY_LONG }));
  });

  test('istek sürerken geri kaydırılan formun geç yanıtı yalnızca listeye işlenir', async () => {
    const { app } = await openAdd();
    await typeAmount('100');
    await choose(tr.expense.category.groceries);
    const release = hold();
    await press(tr.expenseForm.add);
    // Geri hareketi "Vazgeç"in işlevini çağırmaz; ekran yalnızca kapanır.
    await act(async () => router.back());
    await seeTitle(tr.tab.expenses);
    await release();
    await wait(50);
    expect(app.getPathname()).toBe('/expenses');
    expect(rows()).toHaveLength(1);
    expect(server.expenses).toHaveLength(1);
    gone(fill(tr.expense.added, { date: TODAY_LONG }));
  });

  test('bilgi mesajı sekme değişince kalkar', async () => {
    await openAdd();
    await typeAmount('100');
    await choose(tr.expense.category.groceries);
    await press(tr.expenseForm.add);
    const added = fill(tr.expense.added, { date: TODAY_LONG });
    await see(added);
    await pressTab(tr.tab.today);
    await pressTab(tr.tab.expenses);
    await wait(50);
    gone(added);
  });
});

describe('düzenleme', () => {
  test('alanlar giderin bilgileriyle açılır', async () => {
    await openEdit({ amount: 125050, note: 'Gizli not', spent_on: '2026-12-03', category: 'bills' });
    expect(field(tr.field.amount.label).props.value).toBe('1250,50');
    expect(field(tr.field.note.label).props.value).toBe('Gizli not');
    expect(checked()).toEqual([
      tr.expense.category.bills,
      expect.stringContaining(tr.expense.payer.shared),
      tr.date.otherOption,
      '3 Aralık Perşembe',
    ]);
  });

  test('H17.3: eş tutarı değiştirdi, kişi yalnızca notu', async () => {
    const { expense } = await openEdit({ amount: 10000 });
    expense.amount = 15000;
    await typeNote('Yeni not');
    await press(tr.expenseForm.save);
    await see(tr.expense.saved);
    expect(expense).toMatchObject({ amount: 15000, note: 'Yeni not' });
    expect(bodies('update_expense')[0].p_changes).toEqual({ note: 'Yeni not' });
    expect(total()).toBe(tl('150,00'));
  });

  test('H17.3: eşin başka aya aldığı gider, bakılan aydaki güncel hâliyle açılır', async () => {
    await openExpenses({ expenses: [{ spent_on: '2026-12-03' }] });
    const [expense] = server.expenses;
    // Aralık açıkken eş değiştirir; Aralık'ın eski kopyası telefonda kalır.
    Object.assign(expense, { spent_on: '2026-11-30', amount: 15000, note: 'Pazar' });
    await press(tr.expenses.previousMonth);
    await waitFor(() =>
      expect(rows()).toEqual([
        `Market, ${tl('150,00')}, 30 Kasım Pazartesi, Ortak hesaptan ödendi, Pazar`,
      ]),
    );
    await fireEvent.press(screen.getByHintText(tr.expense.edit));
    await seeTitle(tr.expenseForm.editTitle);
    expect(field(tr.field.amount.label).props.value).toBe('150,00');
    expect(field(tr.field.note.label).props.value).toBe('Pazar');
    expect(radio('30 Kasım Pazartesi')).toBeChecked();
    await press(tr.expenseDelete.action);
    expect(alert.mock.lastCall![1]).toBe(
      fill(tr.expenseDelete.confirmBody, { category: 'Market', amount: tl('150,00') }),
    );
    await answerAlert(tr.common.cancel);
    await typeAmount('100');
    await press(tr.expenseForm.save);
    await see(tr.expense.saved);
    expect(bodies('update_expense')[0].p_changes).toEqual({ amount: 10000 });
    expect(expense).toMatchObject({ amount: 10000, spent_on: '2026-11-30', note: 'Pazar' });
  });

  test('H17.3: eş tarihi 3 Aralık yaptı, kişi yalnızca tutarı', async () => {
    const { expense } = await openEdit();
    expense.spent_on = '2026-12-03';
    await typeAmount('120');
    await press(tr.expenseForm.save);
    await see(tr.expense.saved);
    expect(expense).toMatchObject({ amount: 12000, spent_on: '2026-12-03' });
    expect(bodies('update_expense')[0].p_changes).toEqual({ amount: 12000 });
    expect(rows()).toEqual([
      `Market, ${tl('120,00')}, 3 Aralık Perşembe, Ortak hesaptan ödendi`,
    ]);
  });

  test('H17.3: 12 aydan eski giderin yalnızca kategorisi değişir', async () => {
    await openExpenses({ expenses: [{ spent_on: '2025-11-15' }] });
    for (let count = 0; count < 13; count++) {
      await press(tr.expenses.previousMonth);
      await wait(20);
    }
    await fireEvent.press(screen.getByHintText(tr.expense.edit));
    await seeTitle(tr.expenseForm.editTitle);
    expect(screen.getByText('15 Kasım 2025 Cumartesi')).toBeTruthy();
    await choose(tr.expense.category.bills);
    await press(tr.expenseForm.save);
    await see(tr.expense.saved);
    expect(bodies('update_expense')[0].p_changes).toEqual({ category: 'bills' });
    expect(server.expenses[0]).toMatchObject({ category: 'bills', spent_on: '2025-11-15' });
    expect(screen.getByText('Kasım 2025')).toBeTruthy();
  });

  test('H17.3: ödeyen ayrılmışken yalnızca tutar değişir, E14 çıkmaz', async () => {
    const { can } = await openExpenses();
    server.addExpense(server.households[0].id, { payer: can });
    await pressTab(tr.tab.today);
    await pressTab(tr.tab.expenses);
    await wait(50);
    await fireEvent.press(screen.getByHintText(tr.expense.edit));
    await seeTitle(tr.expenseForm.editTitle);
    server.leave(can);
    await typeAmount('120');
    await press(tr.expenseForm.save);
    await see(tr.expense.paidBy.former);
    expect(bodies('update_expense')[0].p_changes).toEqual({ amount: 12000 });
    gone(tr.error.memberLeft);

    await fireEvent.press(screen.getByHintText(tr.expense.edit));
    await seeTitle(tr.expenseForm.editTitle);
    await wait(50);
    expect(radio(tr.expense.payer.former)).toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Can' })).toBeNull();
  });

  test('ödeyen değişikliğinin yanıtı kaybolunca ayrılan kişi yeniden seçilemez', async () => {
    const { can } = await openExpenses();
    server.addExpense(server.households[0].id, { payer: can });
    server.leave(can);
    await pressTab(tr.tab.today);
    await pressTab(tr.tab.expenses);
    await wait(50);
    await fireEvent.press(screen.getByHintText(tr.expense.edit));
    await seeTitle(tr.expenseForm.editTitle);
    await wait(50);

    // Kaydetmeden önce geri dönülebilir.
    await choose(tr.expense.payer.me);
    await choose(tr.expense.payer.former);
    expect(radio(tr.expense.payer.former)).toBeChecked();

    server.lostReplies.add('update_expense');
    await choose(tr.expense.payer.shared);
    await press(tr.expenseForm.save);
    await see(tr.error.offline);
    expect(screen.queryByRole('radio', { name: tr.expense.payer.former })).toBeNull();
    expect(radio(tr.expense.payer.shared)).toBeChecked();

    server.lostReplies.clear();
    await choose(tr.expense.payer.me);
    await press(tr.expenseForm.save);
    await see(tr.expense.paidBy.me);
    expect(server.expenses).toHaveLength(1);
    gone(tr.expense.paidBy.former);
  });

  test('H17.3: ödeyen olarak yeni seçilen eş ayrıldıysa E14, gider değişmez', async () => {
    const { can, expense } = await openEdit();
    await choose('Can');
    await typeAmount('120');
    server.leave(can);
    await press(tr.expenseForm.save);
    await see(tr.error.memberLeft);
    expect(expense).toMatchObject({ amount: 10000, payer: 'shared' });
    expect(field(tr.field.amount.label).props.value).toBe('120');
  });

  test('H17.3: eski değerine dönen alan dokunulmamıştır, istek gitmez', async () => {
    const { app } = await openEdit({ amount: 125000 });
    await typeAmount('1');
    await typeAmount('1.250');
    await typeNote('  ');
    await press(tr.expenseForm.save);
    await seeTitle(tr.tab.expenses);
    expect(app.getPathname()).toBe('/expenses');
    expect(server.count('update_expense')).toBe(0);
    gone(tr.expense.saved);
  });

  test('sonuç mesajı, liste aşağı kaydırılmışken de görünür', async () => {
    await openEdit();
    const scrolledTo = await placeSection({ scrolledBy: 1_000, top: -700, height: 60 });
    await typeAmount('75');
    await press(tr.expenseForm.save);
    await see(tr.expense.saved);
    expect(scrolledTo()).toBe(300 - 16);
  });

  test('H17.2: başka aya alınan gider için bakılan ayda kalınır', async () => {
    await openEdit({}, {});
    await choose(tr.date.otherOption);
    await press(tr.expenses.previousMonth);
    await choose('5 Kasım Perşembe');
    await press(tr.expenseForm.save);
    await see(fill(tr.expense.savedMoved, { month: 'Kasım 2026' }));
    expect(screen.getByText('Aralık 2026')).toBeTruthy();
    expect(rows()).toEqual([]);
    expect(total()).toBe(tl('0,00'));
    await press(tr.expenses.previousMonth);
    await wait(50);
    expect(total()).toBe(tl('100,00'));
  });

  test('H17.4: aynı içerik aynı kimlikle, değişen içerik yeni kimlikle yinelenir', async () => {
    const { expense } = await openEdit();
    server.lostReplies.add('update_expense');
    await typeAmount('120');
    await press(tr.expenseForm.save);
    await see(tr.error.offline);
    // Eş sonradan yazdı; aynı isteğin yinelemesi onu ezmez.
    expense.amount = 13000;
    await press(tr.expenseForm.save);
    await wait(50);
    expect(expense.amount).toBe(13000);
    server.lostReplies.clear();
    // İlk açılıştaki değere dönülse de yazılır; sunucuda ilk istek kalmış olabilir.
    await typeAmount('100');
    await press(tr.expenseForm.save);
    await see(tr.expense.saved);
    expect(expense.amount).toBe(10000);
    const [first, second, third] = bodies('update_expense');
    expect(second.p_request_id).toBe(first.p_request_id);
    expect(third.p_request_id).not.toBe(first.p_request_id);
    expect(third.p_changes).toEqual({ amount: 10000 });
  });

  test('E16: diğer kişinin sildiği gider yeniden oluşmaz, liste yenilenir', async () => {
    const { expense } = await openEdit();
    expense.deleted = true;
    await typeAmount('120');
    await press(tr.expenseForm.save);
    await see(tr.error.expenseDeleted);
    expect(rows()).toEqual([]);
  });

  test('bilinmeyen gider bağlantısı "Giderler"e döner', async () => {
    const { app } = await openExpenses({ expenses: [{}] });
    await act(async () => router.navigate({ pathname: '/expense-form', params: { id: 'yok' } }));
    await wait(50);
    expect(app.getPathname()).toBe('/expenses');
  });

  test('kişi başka eve geçtiyse form kapanır, eski evin gideri görünmez', async () => {
    const { app, ada } = await openEdit({ note: 'Gizli not' });
    server.leave(ada);
    server.addHousehold([ada], { name: 'Yeni ev' });
    await typeAmount('120');
    await press(tr.expenseForm.save);
    await waitFor(() => expect(app.getPathname()).toBe('/today'));
    await pressTab(tr.tab.expenses);
    await see(tr.expenses.empty.title);
    expect(server.expenses[0].amount).toBe(10000);
  });
});

describe('silme', () => {
  test('H17.5: onay gideri anlatır, silinen listeden ve toplamdan çıkar', async () => {
    const { expense } = await openEdit({ amount: 125050 });
    await press(tr.expenseDelete.action);
    expect(alert.mock.lastCall!.slice(0, 2)).toEqual([
      tr.expenseDelete.confirmTitle,
      fill(tr.expenseDelete.confirmBody, { category: 'Market', amount: tl('1.250,50') }),
    ]);
    expect(server.count('delete_expense')).toBe(0);
    await answerAlert(tr.expenseDelete.action);
    await see(tr.expenseDelete.done);
    expect(expense.deleted).toBe(true);
    expect(rows()).toEqual([]);
  });

  test('H17.6: zaten silinmiş gideri silmek hata vermez', async () => {
    const { expense } = await openEdit();
    expense.deleted = true;
    await press(tr.expenseDelete.action);
    await answerAlert(tr.expenseDelete.action);
    await see(tr.expenseDelete.done);
  });

  test('E8: silme başarısızsa hata düğmenin üstünde, yeniden denenir', async () => {
    const { expense } = await openEdit();
    server.online = false;
    await press(tr.expenseDelete.action);
    await answerAlert(tr.expenseDelete.action);
    await see(tr.error.offline);
    expect(expense.deleted).toBe(false);
    server.online = true;
    await press(tr.expenseDelete.action);
    await answerAlert(tr.expenseDelete.action);
    await see(tr.expenseDelete.done);
  });

  test('#84: silme hatası ve düğmesi alt çubuğun arkasında kalmaz', async () => {
    await openEdit();
    const scrolledTo = await placeSection({ scrolledBy: 300, top: 520, height: 180 });
    server.online = false;
    await press(tr.expenseDelete.action);
    await answerAlert(tr.expenseDelete.action);
    await see(tr.error.offline);
    // Bölümün sonu (700), 16 boşlukla 600'e çıkar.
    expect(scrolledTo()).toBe(300 + 116);
    const section = within(revealedSection());
    expect(section.getByText(tr.error.offline)).toBeTruthy();
    expect(section.getByRole('button', { name: tr.expenseDelete.action })).toBeTruthy();
  });

  test('silinirken kaydedilemez', async () => {
    await openEdit();
    const release = hold();
    await press(tr.expenseDelete.action);
    await answerAlert(tr.expenseDelete.action);
    expect(button(tr.expenseDelete.deleting)).toBeBusy();
    expect(button(tr.expenseForm.save)).toBeDisabled();
    await release();
    await see(tr.expenseDelete.done);
    expect(server.count('update_expense')).toBe(0);
  });
});

test('günler başlık altında toplanır, günün toplamı yazmaz', async () => {
  await openExpenses({ expenses: [{ spent_on: '2026-12-03' }, {}, {}] });
  const header = screen.getByRole('header', { name: TODAY_LONG });
  expect(within(header).queryByText(/TL/)).toBeNull();
  expect(screen.getByRole('header', { name: '3 Aralık Perşembe' })).toBeTruthy();
  // Üç satır ve ayın toplamı
  expect(screen.getAllByText(/TL$/)).toHaveLength(4);
});
