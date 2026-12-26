import { useEffect, useRef } from 'react';

import { onLiveChange } from '@/lib/live-updates';
import { useHousehold } from '@/session/use-household';

/**
 * Kişi başka telefonundan bir eve katıldıysa o evi açar. Evi olmayan kişinin düzeninde bir kez
 * kurulur; evi olanın bilgisini use-home.ts yeniler.
 */
export function useJoinedHome() {
  const { show, readHousehold } = useHousehold();
  const latestCheck = useRef(0);
  // Ekranlar kapandıktan sonra gelen okuma, bu arada ayrılınan evi geri getirirdi.
  const open = useRef(false);

  const check = async () => {
    const run = ++latestCheck.current;
    const result = await readHousehold();
    if (!open.current || run !== latestCheck.current) return;
    // Ev yoksa bir şey değişmez; "Evden ayrıldın." bilgisi de durur.
    if (result.ok && result.household) show(result.household);
  };

  // Dinleyici bir kez kurulur ama hep son çizimdeki işlevi çağırır.
  const checkHome = useRef(() => {});
  useEffect(() => {
    checkHome.current = () => void check();
  });

  useEffect(() => {
    open.current = true;
    const unsubscribe = onLiveChange((change) => {
      if (change === 'all') checkHome.current();
    });
    return () => {
      open.current = false;
      unsubscribe();
    };
  }, []);
}
