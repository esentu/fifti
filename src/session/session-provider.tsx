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
import { deleteStoredSession, supabase } from '@/lib/supabase';
import { normalizeName } from '@/lib/validation';

import { loadSession, type OpeningError } from './load-session';

/** Süresi dolan oturumu yenileme denemeleri bağlantı yokken yarım dakika sürebilir. */
const SLOW_OPENING_MS = 8_000;
const SLOW_SIGN_OUT_MS = 1_500;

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
    // Çıkışta ve sunucu oturumu geçersiz saydığında gelir.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT') return;
      latestRun.current++;
      setState({ status: 'signedOut' });
    });
    void load();
    return () => data.subscription.unsubscribe();
  }, [load]);

  useEffect(() => {
    // Uygulama arka plandayken oturum yenilenmez.
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') void supabase.auth.startAutoRefresh();
      else void supabase.auth.stopAutoRefresh();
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
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return toAuthFailure(error);
        openHome();
        return null;
      },

      async signUp(name, email, password) {
        const { data, error } = await supabase.auth.signUp({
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
        const run = ++latestRun.current;
        // Oturum önce telefondan silinir (SIGNED_OUT ekranı değiştirir), sonra sunucuya bildirilir.
        // Bağlantı yokken dönen hata bu yüzden önemsizdir.
        const request = supabase.auth.signOut({ scope: 'local' }).then(
          () => undefined,
          () => undefined,
        );
        await Promise.race([
          request,
          new Promise((resolve) => setTimeout(resolve, SLOW_SIGN_OUT_MS)),
        ]);
        if (run !== latestRun.current) return;

        // Süresi dolmuş oturumda Supabase önce yenilemeyi dener ve bağlantı yokken bekletir.
        try {
          await deleteStoredSession();
          if (run === latestRun.current) setState({ status: 'signedOut' });
        } catch {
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
