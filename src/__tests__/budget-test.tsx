import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import { getSupabase } from '@/lib/supabase';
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
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const gone = (text: string) => expect(screen.queryByText(text)).toBeNull();
const seeTitle = (name: string) =>
  waitFor(() => expect(screen.getByRole('header', { name })).toBeTruthy());
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const field = (texts = tr) => screen.getByLabelText(texts.field.budget.label);
const type = (text: string, texts = tr) => fireEvent.changeText(field(texts), text);
const bodies = (name: string) =>
  server.requests.filter(({ path }) => path.includes(name)).map(({ body }) => body);
/** Özet satırı: ad ve tutar birlikte okunur. */
const line = (name: string, amount: string) => screen.getByLabelText(`${name}, ${tl(amount)}`);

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
  logs.forEach((log) => log.mockReset());
});

afterEach(async () => {
  await cleanup();
  await getSupabase().auth.stopAutoRefresh();
  await jest.advanceTimersByTimeAsync(1_000);
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
  // G.11: bütçe hiçbir günlüğe yazılmaz.
  const logged = JSON.stringify(logs.flatMap((log) => log.mock.calls.map((call) => call.map(String))));
  for (const secret of ['123456', '1234,56', '1.234,56']) expect(logged).not.toContain(secret);
});

type Options = {
  budget?: number;
  expenses?: Parameters<typeof server.addExpense>[1][];
  type?: string;
  texts?: typeof tr;
};

/** Ada'nın oturumuyla "Giderler"i açar; Can da evdedir. */
async function openExpenses({ budget, expenses = [], type = 'couple', texts = tr }: Options = {}) {
  const ada = server.addAccount('ada@example.com', 'sifre-1234', 'Ada');
  const can = server.addAccount('can@example.com', 'sifre-1234', 'Can');
  storeSession(ada);
  const home = server.addHousehold([ada, can], { type });
  if (budget) server.setBudget(home.id, budget);
  expenses.forEach((expense) => server.addExpense(home.id, expense));
  const app = await renderRouter('./app');
  await seeTitle(texts.tab.today);
  await wait(50);
  await pressTab(texts.tab.expenses);
  await seeTitle(texts.tab.expenses);
  await wait(50);
  return { app, home, ada, stored: () => server.budgets.get(home.id)?.amount ?? null };
}

async function openForm(options: Options = {}) {
  const opened = await openExpenses(options);
  const { budget } = options.texts ?? tr;
  await press(options.budget ? budget.change : budget.set);
  await seeTitle(budget.title);
  await wait(50);
  return opened;
}

describe.each<[string, typeof tr, string, string]>([
  ['tr', tr, '1.234,56', '1.134,56'],
  ['en', en, '1,234.56', '1,134.56'],
])('metinler (%s)', (language, texts, amount, left) => {
  beforeEach(() => setLanguage(language));

  test('H18.1-H18.3: bütçe belirlenir, kalan görünür, sonra kaldırılır', async () => {
    const { app, home, stored } = await openForm({ expenses: [{}], texts });
    expect(screen.getByText(texts.budget.subtitle)).toBeTruthy();
    expect(field(texts).props.value).toBe('');
    expect(screen.queryByRole('button', { name: texts.budget.remove })).toBeNull();
    await type('1234,56', texts);
    await press(texts.budget.save);
    await see(texts.budget.saved);
    expect(app.getPathname()).toBe('/expenses');
    expect(line(texts.budget.left, left)).toBeTruthy();
    expect(line(texts.budget.amount, amount)).toBeTruthy();
    expect(bodies('set_budget')).toEqual([
      {
        p_household_id: home.id,
        p_amount: 123456,
        p_request_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      },
    ]);

    await press(texts.budget.change);
    await seeTitle(texts.budget.title);
    expect(field(texts).props.value).toBe(language === 'tr' ? '1234,56' : '1234.56');
    expect(screen.getByText(texts.budget.removeHint)).toBeTruthy();
    await press(texts.budget.remove);
    await see(texts.budget.removed);
    expect(stored()).toBeNull();
    gone(texts.budget.left);
    expect(button(texts.budget.set)).toBeTruthy();
    expect(server.expenses[0].deleted).toBe(false);
  });

  test('H18.6: tam bitince ve aşılınca sakin cümle yazar, gider eklenebilir', async () => {
    const { home } = await openExpenses({ budget: 10000, expenses: [{}], texts });
    expect(screen.getByText(texts.budget.usedUp)).toBeTruthy();
    gone(texts.budget.left);
    server.addExpense(home.id, { amount: 32000 });
    await pressTab(texts.tab.today);
    await pressTab(texts.tab.expenses);
    await see(fill(texts.budget.over, { amount: tl(language === 'tr' ? '320,00' : '320.00') }));
    gone(texts.budget.usedUp);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(button(texts.expense.add)).toBeEnabled();
  });

  test('H20.2: bölüşme olmadığı yalnızca ev arkadaşı evinde, her ayda yazar', async () => {
    await openExpenses({ type: 'roommates', texts });
    expect(screen.getByText(texts.expenses.notSplit)).toBeTruthy();
    await press(texts.expenses.previousMonth);
    await wait(50);
    expect(screen.getByText(texts.expenses.notSplit)).toBeTruthy();
  });
});

test.each(['couple', 'family'])('H20.2: %s evinde bölüşme cümlesi yoktur', async (type) => {
  await openExpenses({ type });
  gone(tr.expenses.notSplit);
});

describe('özet', () => {
  test('H18.5: geçmiş ayda bütçe, kalan ve düğme yoktur', async () => {
    await openExpenses({ budget: 5000, expenses: [{ spent_on: '2026-11-02' }] });
    expect(line(tr.budget.left, '50,00')).toBeTruthy();
    await press(tr.expenses.previousMonth);
    await wait(50);
    expect(screen.getByText('Kasım 2026')).toBeTruthy();
    for (const text of [tr.budget.left, tr.budget.amount, tr.budget.usedUp]) gone(text);
    expect(screen.queryByText(/üzerinde/)).toBeNull();
    for (const name of [tr.budget.set, tr.budget.change]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    await press(tr.expenses.backToThisMonth);
    expect(button(tr.budget.change)).toBeTruthy();
  });

  test('H18.5: bütçe yokken de geçmiş ayda "Aylık bütçe belirle" çıkmaz', async () => {
    await openExpenses({ expenses: [{ spent_on: '2026-11-02' }] });
    expect(button(tr.budget.set)).toBeTruthy();
    // Sunucu iki ayda da `budget: null` döner; ayıran yalnızca ayın kendisidir.
    await press(tr.expenses.previousMonth);
    await wait(50);
    expect(screen.getByText('Kasım 2026')).toBeTruthy();
    expect(screen.queryByRole('button', { name: tr.budget.set })).toBeNull();
  });

  test('gider eklenince kalan yeniden okunmadan da değişir', async () => {
    const { home } = await openExpenses({ budget: 50000, expenses: [{}] });
    expect(line(tr.budget.left, '400,00')).toBeTruthy();
    await press(tr.expense.add);
    await seeTitle(tr.expenseForm.addTitle);
    await fireEvent.changeText(screen.getByLabelText(tr.field.amount.label), '100');
    await fireEvent.press(screen.getByRole('radio', { name: tr.expense.category.other }));
    server.failures.set('get_expenses', { status: 500, body: { message: 'ham' } });
    await press(tr.expenseForm.add);
    await waitFor(() => expect(line(tr.budget.left, '300,00')).toBeTruthy());
    expect(server.budgets.get(home.id)!.amount).toBe(50000);
  });
});

describe('form', () => {
  test('H18.2: boş, anlaşılmayan ve sınır dışı tutar kaydedilmez', async () => {
    await openForm();
    const refused = async (text: string, message: string) => {
      await type(text);
      await press(tr.budget.save);
      await see(message);
    };
    await refused('', tr.field.budget.required);
    await refused('1250.500', tr.field.amount.invalid);
    await refused('0', fill(tr.field.amount.tooSmall, { min: tl('0,01') }));
    await refused('10000000,01', fill(tr.field.amount.tooLarge, { max: tl('10.000.000,00') }));
    expect(server.count('set_budget')).toBe(0);
    await type('10.000.000');
    await press(tr.budget.save);
    await see(tr.budget.saved);
  });

  test('H18.2: bütçe varken 0 yazan kişiye kaldırma düğmesi anlatılır', async () => {
    const { stored } = await openForm({ budget: 5000 });
    await type('0,00');
    await press(tr.budget.save);
    await see(fill(tr.field.budget.tooSmall, { min: tl('0,01') }));
    expect(stored()).toBe(5000);
  });

  test('değiştirmeden kaydedince istek gitmez, ekran mesajsız kapanır', async () => {
    const { app } = await openForm({ budget: 125000 });
    await type('1.250');
    await press(tr.budget.save);
    await seeTitle(tr.tab.expenses);
    expect(app.getPathname()).toBe('/expenses');
    expect(server.count('set_budget')).toBe(0);
    gone(tr.budget.saved);
  });

  test('istek sürerken yalnızca basılan düğme yükleniyor görünür, ikinci istek gitmez', async () => {
    await openForm({ budget: 5000 });
    await type('75');
    const release = hold();
    const save = button(tr.budget.save);
    await act(async () => {
      save.props.onClick?.({ stopPropagation() {} });
      save.props.onClick?.({ stopPropagation() {} });
    });
    await wait(10);
    expect(button(tr.budget.saving)).toBeBusy();
    expect(button(tr.budget.remove)).toBeDisabled();
    expect(button(tr.budget.remove)).not.toBeBusy();
    expect(button(tr.common.cancel)).toBeEnabled();
    await release();
    await see(tr.budget.saved);
    expect(server.count('set_budget')).toBe(1);

    await press(tr.budget.change);
    await seeTitle(tr.budget.title);
    const releaseRemove = hold();
    await press(tr.budget.remove);
    expect(button(tr.budget.removing)).toBeBusy();
    expect(button(tr.budget.save)).toBeDisabled();
    await releaseRemove();
    await see(tr.budget.removed);
  });

  test('H18.7: yanıt kaybolunca aynı tutar aynı kimlikle yinelenir, eşin yazdığı kalır', async () => {
    const { home, stored } = await openForm({ budget: 5000 });
    server.lostReplies.add('set_budget');
    await type('100');
    await press(tr.budget.save);
    await see(tr.error.offline);
    expect(field().props.value).toBe('100');
    expect(stored()).toBe(10000);
    server.setBudget(home.id, 30000);
    server.lostReplies.clear();
    await press(tr.budget.save);
    await see(tr.budget.saved);
    const [first, second] = bodies('set_budget');
    expect(second).toEqual(first);
    expect(stored()).toBe(30000);
    expect(line(tr.budget.amount, '300,00')).toBeTruthy();
  });

  test('H17.4, H18.7: yanıt beklenirken değişen tutar yeni kimlikle yazılır, ilk değere dönülse de', async () => {
    const { stored } = await openForm({ budget: 5000 });
    server.lostReplies.add('set_budget');
    await type('100');
    await press(tr.budget.save);
    await see(tr.error.offline);
    await type('150');
    await press(tr.budget.save);
    await wait(50);
    expect(stored()).toBe(15000);
    server.lostReplies.clear();
    // Formun açıldığı değer; istek gitmeseydi sunucuda 150 kalırdı.
    await type('50');
    await press(tr.budget.save);
    await see(tr.budget.saved);
    expect(stored()).toBe(5000);
    const ids = bodies('set_budget').map((body) => body.p_request_id);
    expect(new Set(ids).size).toBe(3);
  });

  test('H18.7: kaydetmenin yanıtı kaybolduktan sonra kaldırma yeni kimlik alır', async () => {
    const { stored } = await openForm({ budget: 5000 });
    server.lostReplies.add('set_budget').add('remove_budget');
    await type('100');
    await press(tr.budget.save);
    await see(tr.error.offline);
    await press(tr.budget.remove);
    await wait(50);
    await press(tr.budget.remove);
    await wait(50);
    server.lostReplies.clear();
    await press(tr.budget.remove);
    await see(tr.budget.removed);
    expect(stored()).toBeNull();
    const [set] = bodies('set_budget');
    const removes = bodies('remove_budget').map((body) => body.p_request_id);
    expect(new Set(removes).size).toBe(1);
    expect(removes[0]).not.toBe(set.p_request_id);
  });

  test('#88: kaldırma yinelenince eşin yazdığı bütçe kalır, "kaldırıldı" yazmaz', async () => {
    const { home, stored } = await openForm({ budget: 5000 });
    server.lostReplies.add('remove_budget');
    await press(tr.budget.remove);
    await see(tr.error.offline);
    expect(stored()).toBeNull();
    server.setBudget(home.id, 20000);
    server.lostReplies.clear();
    await press(tr.budget.remove);
    await see(tr.budget.saved);
    gone(tr.budget.removed);
    expect(stored()).toBe(20000);
    expect(line(tr.budget.amount, '200,00')).toBeTruthy();
  });

  test('#88: kaydetme yinelenince eş bütçeyi kaldırdıysa "kaydedildi" yazmaz', async () => {
    const { home, stored } = await openForm({ budget: 5000 });
    server.lostReplies.add('set_budget');
    await type('100');
    await press(tr.budget.save);
    await see(tr.error.offline);
    server.setBudget(home.id, null);
    server.lostReplies.clear();
    await press(tr.budget.save);
    await see(tr.budget.removed);
    gone(tr.budget.saved);
    expect(stored()).toBeNull();
    expect(button(tr.budget.set)).toBeTruthy();
  });

  test('E9: sunucu hatasında yazılan kalır, yeniden denenir', async () => {
    const { stored } = await openForm();
    server.failures.set('set_budget', { status: 500, body: { message: 'ham' } });
    await type('100');
    await press(tr.budget.save);
    await see(tr.error.unexpected);
    expect(field().props.value).toBe('100');
    server.failures.clear();
    await press(tr.budget.save);
    await see(tr.budget.saved);
    expect(stored()).toBe(10000);
  });

  test('vazgeçilen formun geç yanıtı işlenir, bilgi çıkmaz', async () => {
    const { app } = await openForm();
    await type('100');
    const release = hold();
    await press(tr.budget.save);
    await press(tr.common.cancel);
    await seeTitle(tr.tab.expenses);
    await release();
    await waitFor(() => expect(line(tr.budget.amount, '100,00')).toBeTruthy());
    expect(app.getPathname()).toBe('/expenses');
    gone(tr.budget.saved);
  });

  test('H18.7: geç kalan istek kişinin sonraki evinin bütçesini değiştirmez', async () => {
    const { app, home, ada } = await openForm({ budget: 5000 });
    server.leave(ada);
    const next = server.addHousehold([ada], { name: 'Yeni ev' });
    await type('100');
    await press(tr.budget.save);
    await waitFor(() => expect(app.getPathname()).toBe('/today'));
    expect(bodies('set_budget')[0].p_household_id).toBe(home.id);
    expect(server.budgets.get(home.id)!.amount).toBe(5000);
    expect(server.budgets.has(next.id)).toBe(false);
  });

  test('geçmiş aya bakarken bağlantıyla açılan form "Giderler"e döner', async () => {
    const { app } = await openExpenses({ budget: 5000, expenses: [{}] });
    await press(tr.expenses.previousMonth);
    await wait(50);
    await act(async () => router.navigate('/budget-form'));
    await wait(50);
    expect(app.getPathname()).toBe('/expenses');
  });
});
