import { useFocusEffect } from 'expo-router';
import { createContext, use, useCallback, useEffect, useRef, useState } from 'react';

import type { TranslationKey } from '@/i18n';
import {
  deleteHousehold,
  getMyHousehold,
  leaveHousehold,
  renewInviteCode,
  type Household,
} from '@/lib/household';
import { getHomeWeek } from '@/lib/week';
import { useHousehold } from '@/session/use-household';

import { useAppReturn } from './use-app-return';

/** Aynı anda tek mesaj görünür; `place` hangi bölümde durduğunu söyler. */
export type HomeMessage = {
  place: 'top' | 'invite' | 'leave' | 'delete';
  key: TranslationKey;
  tone: 'error' | 'info';
  retry?: boolean;
};

/** Yanıtı kaybolan istek; sunucuda tamamlanmış olabilir. `homeId` isteğin hedeflediği evdir. */
type Uncertain = { homeId: string } & (
  | { action: 'renew'; code: string }
  | { action: 'leave'; memberId: string }
  | { action: 'delete' }
  /** Sunucu isteği reddetti: sonucu bellidir, yalnızca ekrandaki bilgi eskidir. */
  | { action: 'rejected' }
);
type Action = Exclude<Uncertain['action'], 'rejected'>;
/** Süren istek; `check` ayrılma onayından önce ödüle bakar. */
export type HomeBusy = Action | 'check';

/** İstek sunucuda tamamlanmışsa kişinin evden nasıl çıktığı */
const exits = { renew: undefined, leave: 'left', delete: 'deleted', rejected: undefined } as const;

/**
 * pull: kişi aşağı çekti ya da "Yeniden dene"ye bastı.
 * quiet: uygulama öne geldi ya da "Bugün" veya "Ev" sekmesi açıldı (H6.4).
 * recover: yanıtı kaybolan ya da reddedilen istekten sonraki tek kendiliğinden istek.
 */
type RefreshReason = 'pull' | 'quiet' | 'recover';

const renewedMessage: HomeMessage = { place: 'invite', key: 'home.invite.renewed', tone: 'info' };

const myMemberId = ({ members }: Household) => members.find(({ is_me }) => is_me)?.member_id;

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
  const { household, startHomeRequest } = useHousehold();
  const [message, setMessage] = useState<HomeMessage | null>(null);
  const [busy, setBusy] = useState<HomeBusy | null>(null);
  const [pulling, setPulling] = useState(false);
  const [uncertain, setUncertain] = useState<Uncertain | null>(null);
  // Durum bir sonraki çizimde değişir; hızlı ikinci dokunuşu bu engeller.
  const running = useRef(false);
  // Yeni istek başlayınca eski yenilemenin geç yanıtı yok sayılır; yoksa eski kod geri gelirdi.
  const latestRefresh = useRef(0);
  // Ev ekranları kapandıktan sonra gelen okuma sonucu, ev seçimindeki "Evden ayrıldın." bilgisini silerdi.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const refresh = async (reason: RefreshReason, pending = uncertain) => {
    if (!open.current) return;
    const run = ++latestRefresh.current;
    if (reason === 'pull') {
      setMessage(null);
      setPulling(true);
    }
    const show = startHomeRequest();
    const result = await getMyHousehold();
    if (!open.current || run !== latestRefresh.current) return;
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
      show(null, pending ? exits[pending.action] : undefined);
      return;
    }
    show(fresh);
    // Kişi başka bir eve geçmiş ya da eve yeniden katılmış: eski üyeliğin mesajı gösterilmez (H7.7, H14.8).
    if (
      fresh.id !== (pending?.homeId ?? household?.id) ||
      (pending?.action === 'leave' && pending.memberId !== myMemberId(fresh))
    ) {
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
      // E10, E11 ve E15 işlem sürerken değişen kişi sayısını anlatır; düğmesi kapansa da durur.
      if (current?.key === 'error.lastMember') return fresh.invite ? current : null;
      if (current?.key === 'error.renewHomeFull' || current?.key === 'error.deleteHomeFull') {
        return fresh.invite ? null : current;
      }
      // Kişi sayısı değişti: kapanan işlemin mesajı da gider.
      const places: HomeMessage['place'][] = fresh.invite
        ? ['top', 'invite', 'delete']
        : ['top', 'leave'];
      return current && places.includes(current.place) ? current : null;
    });
  };

  /**
   * Kod yenileme, ayrılma ve silmenin ortak çerçevesi: aynı anda tek istek. İstek belirsiz kaldıysa
   * düğmeler açıldıktan sonra ev bir kez okunur; yeni bir işlem bu okumayı geçersiz kılar.
   */
  const perform = async (
    action: HomeBusy,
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
      const show = startHomeRequest();
      const result = await renewInviteCode(code);

      if (result.ok) {
        setUncertain(null);
        show({ ...home, invite: result.invite });
        setMessage(renewedMessage);
        return;
      }
      setMessage(
        result.failure === 'full'
          ? { place: 'invite', key: 'error.renewHomeFull', tone: 'info' }
          : { place: 'invite', key: `error.${result.failure}`, tone: 'error' },
      );
      return result.failure === 'full'
        ? { homeId: home.id, action: 'rejected' }
        : { homeId: home.id, action: 'renew', code };
    });

  /**
   * Evde ödül var mı; ayrılma onayından önce, bilinmiyorsa sorulur (H32.5). Öğrenilemezse null
   * döner, hatası "Evden ayrıl"ın üstünde yazar.
   */
  const checkReward = async (home: Household): Promise<boolean | null> => {
    let hasReward: boolean | null = null;
    await perform('check', async () => {
      const result = await getHomeWeek();
      if (result.ok ? result.week.household_id !== home.id : result.failure === 'homeChanged') {
        // Yanıtı kaybolan ayrılma ya da silme tamamlanmış olabilir; sonucu yine yazar (H7.7, H14.8).
        return uncertain ?? { homeId: home.id, action: 'rejected' };
      }
      if (result.ok) hasReward = result.week.has_reward;
      else {
        const error = result.failure === 'offline' ? 'offline' : 'unexpected';
        setMessage({ place: 'leave', key: `error.${error}`, tone: 'error' });
      }
    });
    return hasReward;
  };

  const leave = (home: Household) =>
    perform('leave', async () => {
      const memberId = myMemberId(home);
      if (!memberId) return;
      const result = await leaveHousehold(memberId);

      if (result.ok) {
        setUncertain(null);
        // Geç gelen bir yinelemede kişinin yeni bir evi olabilir (H14.8).
        const show = startHomeRequest();
        const current = await getMyHousehold();
        if (current.ok && current.household) show(current.household);
        else show(null, 'left');
        return;
      }
      setMessage(
        result.failure === 'lastMember'
          ? { place: 'leave', key: 'error.lastMember', tone: 'error' }
          : { place: 'leave', key: `error.${result.failure}`, tone: 'error' },
      );
      return result.failure === 'lastMember'
        ? { homeId: home.id, action: 'rejected' }
        : { homeId: home.id, action: 'leave', memberId };
    });

  const remove = (home: Household) =>
    perform('delete', async () => {
      // Sunucu, üyesi olmadığı evi silmek isteyene de `ok` der. Kişi başka telefonundan ayrılmışsa ev
      // durur; "Ev silindi" yazmamak için önce hâlâ bu evde olduğuna bakılır.
      const showBefore = startHomeRequest();
      const before = await getMyHousehold();
      if (!before.ok) {
        setMessage({ place: 'delete', key: `error.${before.error}`, tone: 'error' });
        return;
      }
      if (before.household?.id !== home.id) {
        // Önceki silmenin yanıtı kaybolduysa ev o zaman silinmiştir.
        const deleted = uncertain?.action === 'delete' && uncertain.homeId === home.id;
        setUncertain(null);
        showBefore(before.household, !before.household && deleted ? 'deleted' : undefined);
        return;
      }
      const result = await deleteHousehold(home.id);

      if (result.ok) {
        setUncertain(null);
        // Geç gelen bir yinelemede kişinin yeni bir evi olabilir (H7.7).
        const show = startHomeRequest();
        const current = await getMyHousehold();
        if (current.ok && current.household) show(current.household);
        else show(null, 'deleted');
        return;
      }
      setMessage(
        result.failure === 'full'
          ? { place: 'delete', key: 'error.deleteHomeFull', tone: 'error' }
          : { place: 'delete', key: `error.${result.failure}`, tone: 'error' },
      );
      return { homeId: home.id, action: result.failure === 'full' ? 'rejected' : 'delete' };
    });

  // Dinleyici bir kez kurulur ama hep son çizimdeki işlevi çağırır.
  const refreshQuietly = useRef(() => {});
  useEffect(() => {
    refreshQuietly.current = () => {
      if (!running.current && !pulling) void refresh('quiet');
    };
  });

  useAppReturn(refreshQuietly);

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
    checkReward,
    leave,
    remove,
  };
}
