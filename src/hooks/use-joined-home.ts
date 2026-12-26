import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { getMyHousehold } from '@/lib/household';
import { onLiveChange } from '@/lib/live-updates';
import { useHousehold } from '@/session/use-household';

/** Okunamayan ev bu kadar sonra yeniden istenir; başarısız oldukça bekleme katlanır. */
const RETRY_MS = 5_000;
const MAX_RETRY_MS = 60_000;

/**
 * Kişi başka telefonundan bir eve katıldıysa o evi açar. Evi olmayan kişinin düzeninde bir kez
 * kurulur; evi olanın bilgisini use-home.ts yeniler.
 */
export function useJoinedHome() {
  const { startHomeRequest } = useHousehold();
  const latestCheck = useRef(0);

  const check = async () => {
    const run = ++latestCheck.current;
    const show = startHomeRequest();
    const result = await getMyHousehold();
    if (run !== latestCheck.current) return true;
    // Ev yoksa bir şey değişmez; "Evden ayrıldın." bilgisi de durur.
    if (result.ok && result.household) show(result.household);
    return result.ok;
  };

  // Dinleyici bir kez kurulur ama hep son çizimdeki işlevi çağırır.
  const checkHome = useRef(async () => true);
  useEffect(() => {
    checkHome.current = check;
  });

  useEffect(() => {
    let open = true;
    let inBackground = false;
    // Okuma başarısız oldu ama arka plan yüzünden yeniden denenmedi.
    let abandoned = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = async (retryAfter = RETRY_MS) => {
      clearTimeout(timer);
      timer = undefined;
      abandoned = false;
      if ((await checkHome.current()) || !open) return;
      if (inBackground) {
        abandoned = true;
        return;
      }
      timer = setTimeout(() => void start(Math.min(retryAfter * 2, MAX_RETRY_MS)), retryAfter);
    };
    const unsubscribe = onLiveChange((change) => {
      if (change === 'all') void start();
    });
    // Arka planda denenmez. Öne gelince canlı bağlantı kurulamasa da bırakılan deneme sürer.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        inBackground = true;
        if (timer) abandoned = true;
        clearTimeout(timer);
        timer = undefined;
      }
      if (state === 'active') {
        inBackground = false;
        if (abandoned) void start();
      }
    });
    return () => {
      appState.remove();
      open = false;
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);
}
