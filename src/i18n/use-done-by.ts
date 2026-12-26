import type { Completion } from '@/lib/tasks';

import { useTranslation } from './index';

/** Görevi kimin yaptığı: "Sen yaptın", "Can yaptı", "Birlikte yapıldı" */
export function useDoneBy() {
  const { t } = useTranslation();
  return ({ together, people: [person] }: Completion) => {
    if (together) return t('task.done.together');
    if (person?.is_me) return t('task.done.me');
    // Adı olmayan kişi evden ayrılmıştır (H14.5).
    return t('task.done.other', { name: person?.display_name ?? t('task.formerMember') });
  };
}
