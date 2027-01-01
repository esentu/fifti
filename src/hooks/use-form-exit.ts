import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useHome } from './use-home';

/** Evin formlarından çıkış. `homeId` formun açıldığı ev, `to` kapanınca dönülen ekrandır. */
export function useFormExit(homeId: string, to: Href | 'back') {
  const router = useRouter();
  const { household } = useHome();
  // Vazgeçilmiş formun geç gelen yanıtı ekranı bir kez daha kapatmaz.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  // Kişi bu arada başka bir eve geçti; eski evin bilgisi ekranda kalmaz.
  const homeChanged = !!household && household.id !== homeId;
  useEffect(() => {
    if (!homeChanged || !open.current) return;
    open.current = false;
    router.dismissTo('/today');
  }, [homeChanged, router]);

  const close = (target = to) => {
    if (!open.current) return;
    open.current = false;
    if (target === 'back') router.back();
    else router.dismissTo(target);
  };

  return { open, close };
}
