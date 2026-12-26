import { useEffect, useRef, useState } from 'react';

import type { RequestFailure } from '@/lib/call-function';
import { getMyName } from '@/lib/household';
import { onLiveChange } from '@/lib/live-updates';
import { useHousehold } from '@/session/use-household';

/**
 * Kişinin güncel adı: evi varsa evdeki satırından, yoksa profilinden okunur. Oturumdaki kullanıcı
 * bilgisinde kayıttaki ilk ad kaldığı için o kullanılmaz.
 */
export function useMyName() {
  const { household, renameMe } = useHousehold();
  const hasHome = household !== null;
  const [profileName, setProfileName] = useState<string | null>(null);
  const [error, setError] = useState<RequestFailure | null>(null);
  // Yeni okuma ya da kaydedilen ad, önceki okumanın geç yanıtını geçersiz kılar.
  const latestRead = useRef(0);

  const read = async () => {
    const run = ++latestRead.current;
    setError(null);
    const result = await getMyName();
    if (run !== latestRead.current) return;
    if (result.ok) setProfileName(result.name);
    else setError(result.error);
  };

  // Dinleyici bir kez kurulur ama hep son çizimdeki işlevi çağırır.
  const reread = useRef(() => {});
  useEffect(() => {
    reread.current = () => void read();
  });

  useEffect(() => {
    // Evi olanın adını ev bilgisiyle birlikte use-home.ts yeniler.
    if (hasHome) return;
    reread.current();
    const unsubscribe = onLiveChange((change) => {
      if (change === 'all') reread.current();
    });
    return unsubscribe;
  }, [hasHome]);

  return {
    /** null: henüz okunmadı */
    name: household ? (household.members.find(({ is_me }) => is_me)?.display_name ?? '') : profileName,
    /** Ad hiç okunamadı. Bilinen ad varken yenileme hatası gösterilmez. */
    error: hasHome || profileName !== null ? null : error,
    retry: () => void read(),
    /** Sunucunun sakladığı yeni adı gösterir. */
    rename: (name: string) => {
      latestRead.current++;
      setProfileName(name);
      renameMe(name);
    },
  };
}
