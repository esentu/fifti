import { useEffect, useRef, useState } from 'react';

import { announce, announceResult } from '@/components/announce';
import { useTranslation } from '@/i18n';
import type { RequestFailure } from '@/lib/call-function';
import { answerSwap, type SwapAnswer } from '@/lib/swaps';

import { useTasks } from './use-tasks';

export type SwapState =
  | { status: 'busy'; answer: SwapAnswer }
  /** Yanıt ulaşmadı; aynı düğmeyle yinelenir. */
  | { status: 'failed'; failure: RequestFailure }
  /** İstek bu arada kapanmış (E18) */
  | { status: 'changed' };

const DONE = {
  accept: 'swap.accepted',
  reject: 'swap.declined',
  withdraw: 'swap.withdrawn',
} as const;

/** Karşılama kartının ve gönderenin kartının istekleri; her kartın durumu ayrıdır. */
export function useSwapActions(homeId: string | undefined) {
  const { t } = useTranslation();
  const tasks = useTasks();
  const [states, setStates] = useState<Record<string, SwapState | undefined>>({});
  const [arrangement, setArrangement] = useState(tasks.arrangement);
  if (tasks.arrangement !== arrangement) {
    setArrangement(tasks.arrangement);
    // Ulaşmayan yanıtın hatası, liste yeniden dizilince kalkar.
    setStates((current) =>
      Object.fromEntries(Object.entries(current).filter(([, state]) => state?.status !== 'failed')),
    );
  }
  // Yanıtı başka bir çizimde gelir; son çizimdeki işlevler çağrılır.
  const latest = useRef(tasks);
  useEffect(() => {
    latest.current = tasks;
  });
  const { answering } = tasks.swapResults;

  const setState = (id: string, state?: SwapState) =>
    setStates((current) => ({ ...current, [id]: state }));

  const answer = async (id: string, choice: SwapAnswer) => {
    // Durum bir sonraki çizimde değişir; hızlı ikinci dokunuşu bu engeller.
    if (!homeId || answering.current.has(id)) return;
    tasks.touch();
    answering.current.add(id);
    setState(id, { status: 'busy', answer: choice });
    const result = await answerSwap(id, choice);
    answering.current.delete(id);
    if (result.ok) {
      latest.current.replace(homeId, result.list);
      setState(id);
      announceResult(t(DONE[choice]));
      return;
    }
    if (result.failure === 'swapChanged') {
      setState(id, { status: 'changed' });
      latest.current.refreshQuietly.current();
      announceResult(t('error.swapChanged'));
      return;
    }
    if (result.failure === 'homeChanged') latest.current.refreshAll();
    const failure = result.failure === 'offline' ? 'offline' : 'unexpected';
    setState(id, { status: 'failed', failure });
    announce(t(`error.${failure}`));
  };

  return {
    answer: (id: string, choice: SwapAnswer) => void answer(id, choice),
    stateOf: (id: string) => states[id],
  };
}
