import { removeBudget, setBudget } from './expenses';
import type { Kurus } from './money';
import { createValueSaver } from './value-saver';

/** Bütçe formunun istekleri; null bütçeyi kaldırır (H18.7, docs/api/gider-fonksiyonlari.md). */
export const createBudgetSaver = (homeId: string, opened: Kurus | null) =>
  createValueSaver(opened, (amount: Kurus | null, requestId) =>
    amount === null ? removeBudget(homeId, requestId) : setBudget(homeId, amount, requestId),
  );
