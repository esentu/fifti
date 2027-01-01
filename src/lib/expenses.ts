import type { TranslationKey } from '@/i18n';

import {
  callFunction,
  toRequestFailure,
  type Failed,
  type FunctionArgs,
  type RequestFailure,
} from './call-function';
import { monthOf, type LocalDate } from './local-date';
import type { Kurus } from './money';
import { normalizeNote } from './validation';

// Sözleşme: docs/api/gider-fonksiyonlari.md

/** Sunucudaki kategori adları, formdaki sırayla (H15.5) */
export const CATEGORIES = [
  'groceries',
  'housing',
  'bills',
  'dining',
  'home_supplies',
  'transport',
  'children',
  'entertainment',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const categoryLabels = {
  groceries: 'expense.category.groceries',
  housing: 'expense.category.rent',
  bills: 'expense.category.bills',
  dining: 'expense.category.diningOut',
  home_supplies: 'expense.category.household',
  transport: 'expense.category.transport',
  children: 'expense.category.children',
  entertainment: 'expense.category.fun',
  other: 'expense.category.other',
} as const satisfies Record<Category, TranslationKey>;

/** `shared`: ortak hesap, `left`: evden ayrılan kişi */
export type Payer =
  | { kind: 'member'; member_id: string; display_name: string; is_me: boolean }
  | { kind: 'shared' | 'left'; member_id: null; display_name: null; is_me: false };

export type Expense = {
  id: string;
  amount: Kurus;
  category: Category;
  spent_on: LocalDate;
  note: string | null;
  payer: Payer;
};

/** Bir ayın giderleri. Aylar, ayın ilk günüyle yazılır. */
export type ExpenseMonth = {
  household_id: string;
  timezone: string;
  today: LocalDate;
  /** ISO 8601, UTC */
  day_ends_at: string;
  /** Seçilebilen en eski tarih; en geç tarih `today` */
  earliest_date: LocalDate;
  /** Gidilebilen en eski ay */
  first_month: LocalDate;
  /** İçinde bulunulan ay */
  current_month: LocalDate;
  /** Yanıttaki ay */
  month: LocalDate;
  /** Evde herhangi bir ayda gider var */
  has_expenses: boolean;
  total: Kurus;
  /** Yalnızca içinde bulunulan ayda dolu olabilir; geçmiş aydaki null "bütçe yok" demek değildir. */
  budget: Kurus | null;
  /** Aşılınca eksi */
  remaining: Kurus | null;
  /** Yeniden eskiye, aynı günde son eklenen üstte */
  expenses: Expense[];
};

export const SHARED = 'shared';
/** Yalnızca okunur; sunucuya gönderilmez. */
export const LEFT = 'left';

/** Formdaki bilgiler; alan adları sunucudaki `p_changes` ile aynıdır. */
export type ExpenseDraft = {
  amount: Kurus;
  category: Category;
  spent_on: LocalDate;
  /** Üyelik kimliği, `SHARED` ya da `LEFT` */
  payer: string;
  note: string | null;
};
export type ExpenseField = keyof ExpenseDraft;
export type ExpenseChanges = Partial<ExpenseDraft>;

export const EXPENSE_FIELDS = ['amount', 'category', 'spent_on', 'payer', 'note'] as const;

export const payerValue = (payer: Payer): string =>
  payer.kind === 'member' ? payer.member_id : payer.kind;

export const draftOf = (expense: Expense): ExpenseDraft => ({
  amount: expense.amount,
  category: expense.category,
  spent_on: expense.spent_on,
  payer: payerValue(expense.payer),
  note: normalizeNote(expense.note ?? ''),
});

/** Seçilen alanların taslaktaki değerleri, hep aynı sırayla */
export const pickFields = (
  draft: ExpenseDraft,
  wanted: (field: ExpenseField) => boolean,
): ExpenseChanges =>
  Object.fromEntries(
    EXPENSE_FIELDS.filter(wanted).map((field) => [field, draft[field]]),
  ) as ExpenseChanges;

/** `homeChanged`: kişi artık o evde olmayabilir; ev bilgisi yeniden okunur, metin E9'dur. */
export type ExpenseFailure =
  | 'expenseDeleted'
  | 'memberLeft'
  | 'dateOutOfRange'
  | 'homeChanged'
  | RequestFailure;

const failures: Record<string, ExpenseFailure> = {
  expense_deleted: 'expenseDeleted',
  member_left: 'memberLeft',
  date_out_of_range: 'dateOutOfRange',
  not_found: 'homeChanged',
  not_member: 'homeChanged',
  no_household: 'homeChanged',
};

async function call<Success extends { ok: true }>(name: string, args?: FunctionArgs) {
  const result = await callFunction<Success | Failed<string>>(name, args);
  if (result.ok) return result;
  return { ok: false as const, failure: failures[result.error] ?? toRequestFailure(result.error) };
}

/** `month` verilmezse içinde bulunulan ay; ay değişince yanıt kendiliğinden yeni aydır (H16.8). */
export const getExpenses = (month: LocalDate | null) =>
  call<{ ok: true } & ExpenseMonth>('get_expenses', month ? { p_month: month } : undefined);

/** `requestId` form başına bir kez üretilir; yinelenen istek ikinci gider oluşturmaz (H15.10). */
export const createExpense = (householdId: string, draft: ExpenseDraft, requestId: string) =>
  call<{ ok: true; expense: Expense; repeated: boolean }>('create_expense', {
    p_household_id: householdId,
    p_amount: draft.amount,
    p_category: draft.category,
    p_spent_on: draft.spent_on,
    p_payer: draft.payer,
    p_note: draft.note,
    p_request_id: requestId,
  });

/** Yalnızca dokunulan alanlar gönderilir; öbürlerinde eşin yazdığı kalır (H17.3). */
export const updateExpense = (expenseId: string, changes: ExpenseChanges, requestId: string) =>
  call<{ ok: true; expense: Expense }>('update_expense', {
    p_expense_id: expenseId,
    p_changes: changes,
    p_request_id: requestId,
  });

/** Zaten silinmişse de başarılıdır (H17.6). */
export const deleteExpense = (expenseId: string) =>
  call<{ ok: true }>('delete_expense', { p_expense_id: expenseId });

/** Başarıda dönen bütçe günceldir; yinelenen istekte eşin yazdığı olabilir (H18.7). */
export const setBudget = (householdId: string, amount: Kurus, requestId: string) =>
  call<{ ok: true; budget: Kurus | null }>('set_budget', {
    p_household_id: householdId,
    p_amount: amount,
    p_request_id: requestId,
  });

export const removeBudget = (householdId: string, requestId: string) =>
  call<{ ok: true; budget: Kurus | null }>('remove_budget', {
    p_household_id: householdId,
    p_request_id: requestId,
  });

export const withBudget = (list: ExpenseMonth, budget: Kurus | null): ExpenseMonth => ({
  ...list,
  budget,
  remaining: budget === null ? null : budget - list.total,
});

/**
 * Kaydedilen ya da silinen gideri aya işler; ay yeniden okunana kadar bu görünür. Yeni gelen gider
 * kendi gününün en üstüne girer.
 */
export function patchMonth(
  list: ExpenseMonth,
  { expense, removedId }: { expense?: Expense; removedId?: string },
): ExpenseMonth {
  const known = list.expenses.find(({ id }) => id === expense?.id);
  let expenses: Expense[];
  if (expense && known?.spent_on === expense.spent_on) {
    expenses = list.expenses.map((old) => (old === known ? expense : old));
  } else {
    expenses = list.expenses.filter(({ id }) => id !== expense?.id && id !== removedId);
    if (expense && monthOf(expense.spent_on) === list.month) {
      const older = expenses.findIndex(({ spent_on: day }) => day <= expense.spent_on);
      expenses.splice(older < 0 ? expenses.length : older, 0, expense);
    }
  }
  const total = expenses.reduce((sum, { amount }) => sum + amount, 0);
  const has_expenses = list.has_expenses || !!expense;
  return withBudget({ ...list, expenses, total, has_expenses }, list.budget);
}

/** Ardışık giderleri gün gün toplar; sıra sunucununkidir. */
export function groupByDay(expenses: Expense[]): { day: LocalDate; expenses: Expense[] }[] {
  const days: { day: LocalDate; expenses: Expense[] }[] = [];
  for (const expense of expenses) {
    const last = days.at(-1);
    if (last?.day === expense.spent_on) last.expenses.push(expense);
    else days.push({ day: expense.spent_on, expenses: [expense] });
  }
  return days;
}

/**
 * Ayın kategori toplamları: büyük tutardan küçüğe, eşitse formdaki sırayla (H22.3). Gideri olmayan
 * kategori yoktur. Toplamları ayın toplamına eşittir.
 */
export const categoryTotals = (expenses: Expense[]): { category: Category; total: Kurus }[] =>
  CATEGORIES.map((category) => ({
    category,
    total: expenses.reduce((sum, item) => (item.category === category ? sum + item.amount : sum), 0),
  }))
    .filter(({ total }) => total > 0)
    .sort((a, b) => b.total - a.total);
