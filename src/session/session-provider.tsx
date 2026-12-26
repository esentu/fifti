import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { toAuthFailure, type AuthFailure } from '@/lib/auth-errors';
import { endSession, getSupabase, onSessionLost } from '@/lib/supabase';
import { normalizeName } from '@/lib/validation';

import { loadSession, type OpeningError } from './load-session';

/** Süresi dolan oturumu yenileme denemeleri bağlantı yokken yarım dakika sürebilir. */
const SLOW_OPENING_MS = 8_000;

export type SessionState =
  | { status: 'opening'; error: OpeningError | null; retrying: boolean }
  | { status: 'signedOut' }
  | { status: 'signedIn'; householdId: string | null };

type Session = {
  state: SessionState;
  /** Başarılıysa null döner ve uygulama kendiliğinden sonraki ekrana geçer. */
  signIn: (email: string, password: string) => Promise<AuthFailure | null>;
  signUp: (name: string, email: string, password: string) => Promise<AuthFailure | null>;
  signOut: () => Promise<void>;
  retry: () => void;
};

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession, SessionProvider içinde kullanılmalı.');
  return session;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({
    status: 'opening',
    error: null,
    retrying: false,
  });
  // Her yükleme ve çıkış yeni bir numara alır; eski numaralı geç yanıtlar yok sayılır.
  const latestRun = useRef(0);

  const load = useCallback(async () => {
    const run = ++latestRun.current;
    const show = (next: SessionState) => {
      if (run === latestRun.current) setState(next);
    };
    const failed = (error: OpeningError) =>
      show({ status: 'opening', error, retrying: false });

    // Süre dolunca hata görünür ama yanıt beklenmeye devam eder; gelirse ekran kendiliğinden geçer.
    const slow = setTimeout(() => failed('offline'), SLOW_OPENING_MS);
    try {
      const result = await loadSession();
      if (result.status === 'opening') failed(result.error);
      else show(result);
    } catch {
      failed('unexpected');
    } finally {
      clearTimeout(slow);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onSessionLost(() => {
      latestRun.current++;
      setState({ status: 'signedOut' });
    });
    void load();
    return unsubscribe;
  }, [load]);

  useEffect(() => {
    // Uygulama arka plandayken oturum yenilenmez.
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') void getSupabase().auth.startAutoRefresh();
      else void getSupabase().auth.stopAutoRefresh();
    });
    return () => subscription.remove();
  }, []);

  const session = useMemo<Omit<Session, 'state'>>(() => {
    const openHome = () => {
      setState({ status: 'opening', error: null, retrying: false });
      void load();
    };

    return {
      async signIn(email, password) {
        const { error } = await getSupabase().auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) return toAuthFailure(error);
        openHome();
        return null;
      },

      async signUp(name, email, password) {
        const { data, error } = await getSupabase().auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: normalizeName(name) } },
        });
        if (error) return toAuthFailure(error);
        if (!data.session) {
          console.warn(
            'Kayıt oturum açmadı. Supabase panelinde e-posta doğrulaması ("Confirm email") kapalı olmalı.',
          );
          return 'unexpected';
        }
        openHome();
        return null;
      },

      async signOut() {
        latestRun.current++;
        try {
          await endSession();
          setState({ status: 'signedOut' });
        } catch {
          // Oturum telefondan silinemedi; çıkılmış gibi gösterilmez.
          setState({ status: 'opening', error: 'unexpected', retrying: false });
        }
      },

      retry() {
        setState({ status: 'opening', error: null, retrying: true });
        void load();
      },
    };
  }, [load]);

  const value = useMemo(() => ({ ...session, state }), [session, state]);
  return <SessionContext value={value}>{children}</SessionContext>;
}
