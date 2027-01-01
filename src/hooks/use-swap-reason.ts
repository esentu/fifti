import { useTranslation, type TranslationKey } from '@/i18n';
import { turnAssignee, type Task } from '@/lib/tasks';

import { useHome } from './use-home';
import { useTasks } from './use-tasks';

/**
 * Kişinin kendi işi ya da "Birlikte" iş neden takas edilemez; edilebiliyorsa null. Birden çok
 * nedenden ilki yazar (docs/design/gorev-takasi.md, "Kapalıyken neden").
 */
export function useSwapReason() {
  const { t } = useTranslation();
  const { household } = useHome();
  const { list } = useTasks();
  return (task: Task, { unsaved = false } = {}): string | null => {
    const obstacle = task.turn?.swap_obstacle;
    const reasons: [boolean, TranslationKey][] = [
      [household?.members.length === 1, 'swap.reason.single'],
      [!turnAssignee(task), 'swap.reason.together'],
      [task.repeat === 'as_needed', 'swap.reason.asNeeded'],
      [!!task.turn?.swapped, 'swap.reason.swapped'],
      [obstacle === 'pending', 'swap.reason.pending'],
      [obstacle === 'overdue', 'swap.reason.overdue'],
      [list?.swaps?.remaining === 0, 'error.swapLimit'],
      [!list?.swaps || !task.turn, 'swap.reason.unknown'],
      [unsaved, 'swap.reason.unsaved'],
    ];
    const reason = reasons.find(([applies]) => applies);
    return reason ? t(reason[1]) : null;
  };
}
