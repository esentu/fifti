import { useEffect, type RefObject } from 'react';
import { AppState } from 'react-native';

/**
 * Uygulama arka plandan öne gelince çağrılır. iOS'ta paylaşım menüsü uygulamayı yalnızca "inactive"
 * yapar; o zaman çağrılmaz. Dinleyici bir kez kurulur ama hep son çizimdeki işlevi çağırır.
 */
export function useAppReturn(run: RefObject<() => unknown>) {
  useEffect(() => {
    let wasInBackground = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') wasInBackground = true;
      if (state !== 'active' || !wasInBackground) return;
      wasInBackground = false;
      run.current();
    });
    return () => subscription.remove();
  }, [run]);
}
