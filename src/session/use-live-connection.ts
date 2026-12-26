import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { openLiveUpdates } from '@/lib/live-updates';

/**
 * Oturum açıkken ve uygulama öndeyken canlı bağlantıyı açık tutar. Kanal kişiye bağlıdır; ev
 * değişince yeniden bağlanmaz, hesap değişince eskisi kapanır.
 */
export function useLiveConnection(signedIn: boolean) {
  const [inBackground, setInBackground] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      // iOS'un "inactive" hâli (paylaşım menüsü, bildirim merkezi) bağlantıyı kapatmaz.
      if (state === 'background') setInBackground(true);
      if (state === 'active') setInBackground(false);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (signedIn && !inBackground) return openLiveUpdates();
  }, [signedIn, inBackground]);
}
