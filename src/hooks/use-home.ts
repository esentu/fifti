import { useFocusEffect } from 'expo-router';
import { createContext, use, useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { TranslationKey } from '@/i18n';
import { deleteHousehold, getMyHousehold, renewInviteCode, type Household } from '@/lib/household';
import { useHousehold } from '@/session/use-household';

/** Aynı anda tek mesaj görünür; `place` hangi bölümde durduğunu söyler. */
export type HomeMessage = {
  place: 'top' | 'invite' | 'delete';
  key: TranslationKey;
  tone: 'error' | 'info';
  retry?: boolean;
};

/** Yanıtı kaybolan istek; sunucuda tamamlanmış olabilir. `homeId` isteğin hedeflediği evdir. */
type Uncertain = { homeId: string } & ({ action: 'renew'; code: string } | { action: 'delete' });

/**
 * pull: kişi aşağı çekti ya da "Yeniden dene"ye bastı.
 * quiet: uygulama öne geldi ya da "Bugün" veya "Ev" sekmesi açıldı (H6.4).
 * recover: yanıtı kaybolan ya da reddedilen istekten sonraki tek kendiliğinden istek.
 */
type RefreshReason = 'pull' | 'quiet' | 'recover';

const renewedMessage: HomeMessage = { place: 'invite', key: 'home.invite.renewed', tone: 'info' };

type Home = ReturnType<typeof useHomeState>;

export const HomeContext = createContext<Home | null>(null);

/**
 * "Bugün", "Görevler", "Ev" ve görev formu aynı istekleri ve mesajları paylaşır; ayrı ayrı okusalardı
 * geç gelen bir yanıt yenilenen kodun yerine eskisini getirebilirdi.
 */
export function useHome(): Home {
  const home = use(HomeContext);
  if (!home) throw new Error('useHome, evi olan kişinin ekranlarında kullanılmalı.');
  return home;
}

/** Sekmenin kendisi kullanır, ekranda bir kez: sekme açılınca ev bilgisi yenilenir. */
export function useHomeTab(): Home {
  const home = useHome();
  const { refreshQuietly } = home;
  useFocusEffect(useCallback(() => refreshQuietly.current(), [refreshQuietly]));
  return home;
}

/** Ev bilgisinin istekleri ve mesajları (docs/design/ev-ekrani.md). Evi olan kişinin düzeninde bir kez kurulur. */
export function useHomeState() {
  const { household, show } = useHousehold();
  const [message, setMessage] = useState<HomeMessage | null>(null);
  const [busy, setBusy] = useState<'renew' | 'delete' | null>(null);
  const [pulling, setPulling] = useState(false);
  const [uncertain, setUncertain] = useState<Uncertain | null>(null);
  // Durum bir sonraki çizimde değişir; hızlı ikinci dokunuşu bu engeller.
  const running = useRef(false);
  // Yeni istek başlayınca eski yenilemenin geç yanıtı yok sayılır; yoksa eski kod geri gelirdi.
  const latestRefresh = useRef(0);

  const refresh = async (reason: RefreshReason, pending = uncertain) => {
    const run = ++latestRefresh.current;
    if (reason === 'pull') {
      setMessage(null);
      setPulling(true);
    }
    const result = await getMyHousehold();
    if (run !== latestRefresh.current) return;
    setPulling(false);

    if (!result.ok) {
      const error: HomeMessage = {
        place: 'top',
        key: `error.${result.error}`,
        tone: 'error',
        retry: true,
      };
      // Görünen bir mesaj varken kendiliğinden yapılan istek ikinci bir hata göstermez.
      if (reason === 'pull') setMessage(error);
      else if (reason === 'quiet') setMessage((current) => current ?? error);
      return;
    }

    setUncertain(null);
    const fresh = result.household;
    if (!fresh) {
      show(null, pending?.action === 'delete');
      return;
    }
    show(fresh);
    // Kişi başka bir eve geçmiş: eski evin mesajı yeni evde gösterilmez (H7.7).
    if (fresh.id !== (pending?.homeId ?? household?.id)) {
      setMessage(null);
      return;
    }
    if (pending?.action === 'renew' && fresh.invite && fresh.invite.code !== pending.code) {
      setMessage(renewedMessage);
      return;
    }
    setMessage((current) => {
      // Bağlantı geldi: yenilemenin kendi hatası kalkar, öbür mesajlar okunana kadar durur.
      if (current?.retry) return null;
      // İkinci kişi katıldı: davet kartı ve silme düğmesiyle birlikte mesajları da gider.
      if (!fresh.invite && current?.place !== 'top') return null;
      return current;
    });
  };

  /**
   * Kod yenileme ve silmenin ortak çerçevesi: aynı anda tek istek. İstek belirsiz kaldıysa
   * düğmeler açıldıktan sonra ev bir kez okunur; yeni bir işlem bu okumayı geçersiz kılar.
   */
  const perform = async (
    action: 'renew' | 'delete',
    request: () => Promise<Uncertain | undefined>,
  ) => {
    if (running.current) return;
    running.current = true;
    latestRefresh.current++;
    setPulling(false);
    setMessage(null);
    setBusy(action);
    const lost = await request();
    if (lost) setUncertain(lost);
    setBusy(null);
    running.current = false;
    if (lost) await refresh('recover', lost);
  };

  const renew = (home: Household) =>
    perform('renew', async () => {
      if (!home.invite) return;
      const { code } = home.invite;
      const result = await renewInviteCode(code);

      if (result.ok) {
        setUncertain(null);
        show({ ...home, invite: result.invite });
        setMessage(renewedMessage);
        return;
      }
      setMessage(
        result.failure === 'full'
          ? { place: 'top', key: 'error.renewHomeFull', tone: 'info' }
          : { place: 'invite', key: `error.${result.failure}`, tone: 'error' },
      );
      return { homeId: home.id, action: 'renew', code };
    });

  const remove = (home: Household) =>
    perform('delete', async () => {
      const result = await deleteHousehold(home.id);

      if (result.ok) {
        setUncertain(null);
        // Geç gelen bir yinelemede kişinin yeni bir evi olabilir (H7.7).
        const current = await getMyHousehold();
        if (current.ok && current.household) show(current.household);
        else show(null, true);
        return;
      }
      setMessage(
        result.failure === 'full'
          ? { place: 'top', key: 'error.deleteHomeFull', tone: 'error' }
          : { place: 'delete', key: `error.${result.failure}`, tone: 'error' },
      );
      return { homeId: home.id, action: 'delete' };
    });

  // Dinleyici bir kez kurulur ama hep son çizimdeki işlevi çağırır.
  const refreshQuietly = useRef(() => {});
  useEffect(() => {
    refreshQuietly.current = () => {
      if (!running.current && !pulling) void refresh('quiet');
    };
  });

  useEffect(() => {
    // iOS'ta paylaşım menüsü uygulamayı yalnızca "inactive" yapar; o zaman yenilenmez.
    let wasInBackground = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') wasInBackground = true;
      if (state !== 'active' || !wasInBackground) return;
      wasInBackground = false;
      refreshQuietly.current();
    });
    return () => subscription.remove();
  }, []);

  return {
    household,
    message,
    busy,
    pulling,
    uncertain: uncertain !== null,
    refresh: () => {
      if (!running.current) void refresh('pull');
    },
    refreshQuietly,
    renew,
    remove,
  };
}
