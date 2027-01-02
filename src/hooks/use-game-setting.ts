import { uuid } from 'expo';
import { useEffect, useRef, useState } from 'react';

import type { RequestFailure } from '@/lib/call-function';
import { announceChange, announceGameSaved, onLiveChange } from '@/lib/live-updates';
import { getGameSetting, setGameEnabled, type SummaryFailure } from '@/lib/month-chores';

import { useAppReturn } from './use-app-return';

type Choice = { enabled: boolean; requestId: string };

const toMessage = (failure: SummaryFailure): RequestFailure =>
  failure === 'offline' ? 'offline' : 'unexpected';

/**
 * Evin oyunlaştırma ayarı (docs/design/ayarlar.md, "Oyunlaştırma"). Ev değişince baştan kurulur;
 * kullanan bileşen evin kimliğini `key` olarak alır.
 */
export function useGameSetting(homeId: string) {
  /** Sunucudaki değer; null: henüz okunmadı */
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [readError, setReadError] = useState<RequestFailure | null>(null);
  const [saving, setSaving] = useState<Choice | null>(null);
  const [failed, setFailed] = useState<(Choice & { error: RequestFailure }) | null>(null);
  // Durum bir sonraki çizimde değişir; hızlı ikinci dokunuşu bu engeller.
  const busy = useRef(false);
  // Yeni okuma ya da kayıt, daha önce başlamış okumanın geç yanıtını geçersiz kılar.
  const latestRead = useRef(0);

  /** `byNews`: ev bilgisi aynı haberle zaten yenilenir; yeniden haber vermek döngü olurdu. */
  const read = async ({ byNews = false } = {}) => {
    // Kayıt sürerken okunmaz; bitince zaten yeniden okunur.
    if (busy.current) return;
    const run = ++latestRead.current;
    setReadError(null);
    const result = await getGameSetting();
    if (run !== latestRead.current) return;
    // Kişi evden çıkmış ya da başka bir eve geçmiş, haberi kaçmış olabilir.
    const homeChanged = result.ok
      ? result.household_id !== homeId
      : result.failure === 'homeChanged';
    if (homeChanged && !byNews) announceChange('all');
    if (!result.ok) {
      setReadError(toMessage(result.failure));
      return;
    }
    if (homeChanged) return;
    setEnabled(result.game_enabled);
    // Yanıtı kaybolan istek tamamlanmış ya da diğer kişi aynı şeyi seçmiş: hatası kalkar.
    setFailed((choice) => (choice?.enabled === result.game_enabled ? null : choice));
  };

  const save = async (choice: Choice, onSaved: (enabled: boolean) => void) => {
    if (busy.current) return;
    busy.current = true;
    latestRead.current++;
    setSaving(choice);
    setFailed(null);
    const result = await setGameEnabled(homeId, choice.enabled, choice.requestId);
    busy.current = false;
    setSaving(null);
    if (result.ok) {
      setEnabled(result.game_enabled);
      onSaved(result.game_enabled);
      // Canlı bağlantı kopuk olsa da puanlar hemen gelir ya da kalkar. Ayar da bu haberle bir kez
      // okunur; istek sırasında gelen haber kaçmaz.
      announceGameSaved();
      return;
    }
    setFailed({ ...choice, error: toMessage(result.failure) });
    // Kişi bu evden ayrılmış olabilir; ev bilgisi de yeniden okunur.
    if (result.failure === 'homeChanged') announceChange('all');
    // Yanıtı kaybolan istek kaydedilmiş olabilir.
    else void read();
  };

  // Dinleyiciler bir kez kurulur ama hep son çizimdeki işlevi çağırır.
  const refresh = useRef(() => {});
  const refreshByNews = useRef(() => {});
  useEffect(() => {
    refresh.current = () => void read();
    refreshByNews.current = () => void read({ byNews: true });
  });
  useEffect(() => {
    refresh.current();
    return onLiveChange((change) => {
      if (change === 'all') refreshByNews.current();
    });
  }, []);
  useAppReturn(refresh);

  return {
    /** Ekrandaki seçim: kaydedilirken dokunulan, sonra sunucudaki */
    shown: saving ? saving.enabled : enabled,
    saving: saving !== null,
    /** Değer biliniyorsa yenileme hatası gösterilmez. */
    error: failed?.error ?? (enabled === null ? readError : null),
    choose: (wanted: boolean, onSaved: (enabled: boolean) => void) => {
      if (enabled === null || wanted === enabled) return;
      void save({ enabled: wanted, requestId: uuid.v4() }, onSaved);
    },
    /** Kayıt aynı istek kimliğiyle yinelenir; eşin sonraki seçimini ezmez (H25.7). */
    retry: (onSaved: (enabled: boolean) => void) =>
      void (failed ? save(failed, onSaved) : read()),
  };
}
