import { uuid } from 'expo';

import { removeBudget, setBudget, type ExpenseFailure } from './expenses';
import { maybeSaved } from './expense-saver';
import type { Kurus } from './money';

/** `budget` sunucudaki güncel bütçedir. `unchanged`: değişen bir şey yoktu, istek gönderilmedi. */
type Saved =
  | { ok: true; unchanged: true }
  | { ok: true; unchanged: false; budget: Kurus | null }
  | { ok: false; failure: ExpenseFailure };

/**
 * Bütçe formunun istekleri; null bütçeyi kaldırır. Aynı içerik aynı kimlikle yinelenir, eşin arada
 * yazdığı ezilmez. İçerik değişince kimlik yenilenir (H18.7, docs/api/gider-fonksiyonlari.md).
 */
export function createBudgetSaver(homeId: string, opened: Kurus | null) {
  let last: { amount: Kurus | null; requestId: string } | null = null;
  /** Yanıtı kaybolan istek yazılmış olabilir; ilk değere dönülse de yeniden gönderilir. */
  let lost = false;

  return async (amount: Kurus | null): Promise<Saved> => {
    if (amount === opened && !lost) return { ok: true, unchanged: true };
    if (!last || last.amount !== amount) last = { amount, requestId: uuid.v4() };
    const result =
      amount === null
        ? await removeBudget(homeId, last.requestId)
        : await setBudget(homeId, amount, last.requestId);
    if (result.ok) return { ok: true, unchanged: false, budget: result.budget };
    if (maybeSaved(result.failure)) lost = true;
    return result;
  };
}
