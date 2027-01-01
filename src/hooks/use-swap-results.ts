import { useCallback, useRef, useState } from 'react';

import { dismissSwapResult } from '@/lib/swaps';
import type { TaskList } from '@/lib/tasks';

/** Gönderenin bir kez göreceği sonuç. Ret ile düşme ayırt edilmez (H34.4). */
export type SwapOutcome = 'accepted' | 'failed';

type Result = { id: string; homeId: string; outcome: SwapOutcome };

/**
 * Gönderilen takas isteklerinin sonuçları. Her sonuç bir kez, "Bugün" açılırken üstteki mesaj
 * kutusunda ya da ekran açıkken haber çubuğunda görünür (docs/design/gorev-takasi.md, "Gönderen").
 */
export function useSwapResults() {
  /** Çubukta gösterilecekler, geliş sırasıyla */
  const [queue, setQueue] = useState<Result[]>([]);
  // Görüldüğü sunucuya yazılamazsa sonuç yeniden gelir; uygulama açık kaldıkça yinelenmez.
  const seen = useRef(new Set<string>());
  /** Mesaj kutusu doluydu; sonraki açılışı bekler. */
  const postponed = useRef(new Set<string>());
  /** Kişinin geri çekme isteği sürüyor; sonuç onun yanıtını bekler. */
  const answering = useRef(new Set<string>());

  const markSeen = useCallback((ids: string[]) => {
    for (const id of ids) {
      if (seen.current.has(id)) continue;
      seen.current.add(id);
      void dismissSwapResult(id);
    }
  }, []);

  const keep = useCallback((stays: (result: Result) => boolean, added: Result[] = []) => {
    setQueue((current) => {
      const kept = current.filter(stays);
      const fresh = added.filter(({ id }) => !kept.some((result) => result.id === id));
      return kept.length === current.length && !fresh.length ? current : [...kept, ...fresh];
    });
  }, []);

  /** Liste baştan dizildi: görülen çubuk kalkar. */
  const clearSeen = useCallback(() => {
    const gone = new Set(seen.current);
    keep(({ id }) => !gone.has(id));
  }, [keep]);

  /** `box`: sonuç üstteki kutuya yazılacaksa döndürülür, `wait`: kutu dolu, sonraki açılışı bekler. */
  const collect = useCallback(
    (list: TaskList, place: 'box' | 'wait' | 'bar'): SwapOutcome | null => {
      const unseen = (list.swaps?.closed ?? []).filter((swap) => swap.unseen);
      const fresh = unseen.flatMap(({ id, outcome }): Result[] =>
        (outcome === 'accepted' || outcome === 'failed') &&
        !seen.current.has(id) &&
        !answering.current.has(id) &&
        !postponed.current.has(id)
          ? [{ id, homeId: list.household_id, outcome }]
          : [],
      );
      const shown = new Set(seen.current);
      if (place === 'bar') {
        // Gösterilmeden önce öbür telefonda görülen ya da eşin ayrılmasıyla kapanan çıkmaz.
        // Görünen "Takas tamam" da eş ayrılıp takas kalkınca gider.
        const undone = ({ id, outcome }: Result) =>
          !!list.swaps?.closed.some((swap) => swap.id === id && swap.outcome !== outcome);
        keep(
          (result) =>
            !undone(result) &&
            (shown.has(result.id) || unseen.some((swap) => swap.id === result.id)),
          fresh,
        );
        return null;
      }
      keep(({ id }) => shown.has(id));
      const outcome = place === 'box' && fresh.length > 0 ? fresh[0].outcome : null;
      const boxed = fresh.filter((result) => result.outcome === outcome).map(({ id }) => id);
      for (const { id } of fresh) if (!boxed.includes(id)) postponed.current.add(id);
      markSeen(boxed);
      return outcome;
    },
    [keep, markSeen],
  );

  return {
    queue,
    markSeen,
    clearSeen,
    collect,
    answering,
    /** Çubuktaki "Tamam" */
    remove: useCallback(
      (ids: string[]) => keep(({ id }) => !ids.includes(id)),
      [keep],
    ),
    reopen: useCallback(() => postponed.current.clear(), []),
  };
}
