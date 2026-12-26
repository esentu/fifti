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
import type { RequestFailure } from '@/lib/call-function';
import type { Household } from '@/lib/household';
import { endSession, getSupabase, onSessionLost } from '@/lib/supabase';
import { normalizeName } from '@/lib/validation';

import { loadSession } from './load-session';
import { useLiveConnection } from './use-live-connection';

/** Kişinin evden az önce nasıl çıktığı; ev seçimi bunu bir kez söyler. */
export type HomeExit = 'deleted' | 'left';

/** Süresi dolan oturumu yenileme denemeleri bağlantı yokken yarım dakika sürebilir. */
const SLOW_OPENING_MS = 8_000;

export type SessionState =
  | { status: 'opening'; error: RequestFailure | null; retrying: boolean }
  | { status: 'signedOut' }
  | {
      status: 'signedIn';
      household: Household | null;
      homeExit: HomeExit | null;
      /** Bu oturumun numarası; bkz. `showHousehold`. */
      run: number;
    };

type Session = {
  state: SessionState;
  /** Başarılıysa null döner ve uygulama kendiliğinden sonraki ekrana geçer. */
  signIn: (email: string, password: string) => Promise<AuthFailure | null>;
  signUp: (name: string, email: string, password: string) => Promise<AuthFailure | null>;
  signOut: () => Promise<void>;
  retry: () => void;
  /** Ev bilgisini açılış ekranından yeniden yükler. */
  reload: () => void;
  /** Kişinin değişen adını evdeki satırına yazar; ev bilgisinin geri kalanına dokunmaz. */
  renameMe: (run: number, name: string) => void;
  /**
   * Ev isteğinden önce çağrılır. İstek sürerken ad kaydedildiyse yanıt eski adı taşır; dönen işlev
   * sonuca yalnızca yeni adı yazar, üyelik gibi öbür değişiklikler kalır.
   */
  keepNewName: () => (household: Household) => Household;
  /**
   * Ev isteğinin sonucunu gösterir; doğru ekran kendiliğinden açılır. `run`, istek gönderilirkenki
   * oturumun numarasıdır: bu arada çıkış yapıldıysa sonuç yok sayılır (H3.3).
   */
  showHousehold: (run: number, household: Household | null, homeExit?: HomeExit) => void;
};

const withMyName = (household: Household, name: string): Household => ({
  ...household,
  members: household.members.map((member) =>
    member.is_me ? { ...member, display_name: name } : member,
  ),
});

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
  useLiveConnection(state.status === 'signedIn');
  // Her yükleme ve çıkış yeni bir numara alır; eski numaralı geç yanıtlar yok sayılır.
  const latestRun = useRef(0);
  /** Bu açılışta kaydedilen son ad ve kaçıncı kayıt olduğu */
  const renamed = useRef({ count: 0, name: '' });

  const load = useCallback(async () => {
    const run = ++latestRun.current;
    const show = (next: SessionState) => {
      if (run === latestRun.current) setState(next);
    };
    const failed = (error: RequestFailure) =>
      show({ status: 'opening', error, retrying: false });

    // Süre dolunca hata görünür ama yanıt beklenmeye devam eder; gelirse ekran kendiliğinden geçer.
    const slow = setTimeout(() => failed('offline'), SLOW_OPENING_MS);
    try {
      const result = await loadSession();
      if (result.status === 'opening') failed(result.error);
      else if (result.status === 'signedOut') show(result);
      else show({ ...result, homeExit: null, run });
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
    const reload = () => {
      setState({ status: 'opening', error: null, retrying: false });
      void load();
    };

    return {
      reload,

      async signIn(email, password) {
        const { error } = await getSupabase().auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) return toAuthFailure(error);
        reload();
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
        reload();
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

      showHousehold(run, household, homeExit) {
        if (run !== latestRun.current) return;
        setState({ status: 'signedIn', household, homeExit: homeExit ?? null, run });
      },

      renameMe(run, name) {
        if (run !== latestRun.current) return;
        renamed.current = { count: renamed.current.count + 1, name };
        setState((current) =>
          current.status === 'signedIn' && current.household
            ? { ...current, household: withMyName(current.household, name) }
            : current,
        );
      },

      keepNewName() {
        const { count } = renamed.current;
        return (household) =>
          renamed.current.count === count ? household : withMyName(household, renamed.current.name);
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
