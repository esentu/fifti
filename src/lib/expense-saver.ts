import { uuid } from 'expo';

import {
  createExpense,
  draftOf,
  EXPENSE_FIELDS,
  pickFields,
  updateExpense,
  type Expense,
  type ExpenseChanges,
  type ExpenseDraft,
  type ExpenseFailure,
  type ExpenseField,
} from './expenses';

/** Yanıtı gelmeyen istek sunucuda kaydedilmiş olabilir. Reddedilen istek hiçbir şey yazmamıştır. */
export const maybeSaved = (failure: ExpenseFailure) =>
  failure === 'offline' || failure === 'unexpected';

/** `expense: null`: değişen bir şey yoktu, istek gönderilmedi. */
type Saved = { ok: true; expense: Expense | null } | { ok: false; failure: ExpenseFailure };

/**
 * Bir formun kayıt istekleri. Yanıtı kaybolan istekten sonra form değiştirilse de tek gider kalır ve
 * son yazılanları taşır (docs/api/gider-fonksiyonlari.md, "Yineleme"). `opened` verilirse o gider
 * düzenlenir, yoksa yeni gider eklenir.
 */
export function createExpenseSaver(homeId: string, opened?: Expense) {
  let lastEdit: { content: string; requestId: string } | null = null;

  /** Aynı içerik aynı kimlikle yinelenir; eşin arada yazdığı ezilmez. İçerik değişince kimlik yenilenir. */
  const edit = (expenseId: string, changes: ExpenseChanges) => {
    const content = JSON.stringify(changes);
    if (lastEdit?.content !== content) lastEdit = { content, requestId: uuid.v4() };
    return updateExpense(expenseId, changes, lastEdit.requestId);
  };

  const addRequestId = uuid.v4();
  /** Yanıtı kaybolan denemelerde gönderilenler; sunucuda herhangi biri kayıtlı olabilir. */
  const lostDrafts: ExpenseDraft[] = [];
  const add = async (draft: ExpenseDraft): Promise<Saved> => {
    const added = await createExpense(homeId, draft, addRequestId);
    if (!added.ok) {
      if (maybeSaved(added.failure)) lostDrafts.push(draft);
      return added;
    }
    if (!added.repeated) return added;
    // Gider önceki bir denemede kaydedilmiş. Kişinin o günden beri değiştirdiği alanlar yazılır,
    // değiştirmediği alanda eşin yazdığı kalır. Sunucudaki değere bakılmaz: içerik ona göre değişseydi
    // yanıtı kaybolan düzenleme yeni kimlikle yinelenir, eşin arada yazdığını ezerdi.
    const changes = pickFields(draft, (field) =>
      lostDrafts.some((lost) => lost[field] !== draft[field]),
    );
    if (Object.keys(changes).length === 0) return added;
    const edited = await edit(added.expense.id, changes);
    if (!edited.ok && maybeSaved(edited.failure)) lostDrafts.push(draft);
    return edited;
  };

  /** Yanıtı kaybolan düzenlemelerde gönderilen alanlar; eski değerine dönse de yeniden yazılır. */
  const lostFields = new Set<ExpenseField>();
  const update = async (expense: Expense, draft: ExpenseDraft): Promise<Saved> => {
    const before = draftOf(expense);
    const changes = pickFields(
      draft,
      (field) => before[field] !== draft[field] || lostFields.has(field),
    );
    if (Object.keys(changes).length === 0) return { ok: true, expense: null };
    const edited = await edit(expense.id, changes);
    if (!edited.ok && maybeSaved(edited.failure)) {
      EXPENSE_FIELDS.filter((field) => field in changes).forEach((field) => lostFields.add(field));
    }
    return edited;
  };

  return (draft: ExpenseDraft) => (opened ? update(opened, draft) : add(draft));
}
