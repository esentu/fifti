import type { Payer } from '@/lib/expenses';

import { useTranslation } from './index';

/** Gideri kimin ödediği: "Sen ödedin", "Can ödedi", "Ortak hesaptan ödendi" */
export function usePaidBy() {
  const { t } = useTranslation();
  return (payer: Payer) => {
    if (payer.kind !== 'member') {
      return t(payer.kind === 'shared' ? 'expense.paidBy.shared' : 'expense.paidBy.former');
    }
    return payer.is_me
      ? t('expense.paidBy.me')
      : t('expense.paidBy.other', { name: payer.display_name });
  };
}
