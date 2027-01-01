import type { ChoresView } from '@/lib/month-chores';
import { formatCount } from '@/lib/money';

import { useTranslation } from './index';

/** "Ayın özeti"ndeki iş sayısı ve yarış durumu */
export function useChoreTexts() {
  const { t, language } = useTranslation();
  return {
    /** "1 iş", "1.250 iş"; "1 chore", "2 chores" */
    count: (count: number) =>
      t(count === 1 ? 'summary.choresCount.one' : 'summary.choresCount.other', {
        count: formatCount(count, language),
      }),
    /** Önde olan söylenir; geride olan ve aradaki fark hiçbir zaman yazmaz (H23.8). */
    raceStatus: ({ tied, members }: ChoresView & { kind: 'race' }, finished: boolean) => {
      if (tied) return t(finished ? 'summary.race.finishedTied' : 'summary.race.tied');
      return t(finished ? 'summary.race.finishedAhead' : 'summary.race.leading', {
        name: members[0].display_name,
      });
    },
  };
}
