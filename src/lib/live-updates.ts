import type { RealtimeChannel } from '@supabase/supabase-js';

import { getSupabase } from './supabase';

// Sözleşme: docs/api/gorev-fonksiyonlari.md, "Canlı bağlantı"; gider-fonksiyonlari.md, "Canlı haber"

/**
 * `all`: üyeler de değişmiş olabilir; görevler ve giderler de okunur. Haber veri taşımaz; dinleyen,
 * bilgiyi yeniden okur.
 */
export type LiveChange = 'tasks' | 'expenses' | 'all';

/** Art arda gelen haberler tek yenileme olur. */
const MERGE_MS = 200;
/** Kurulamayan kanal bu kadar sonra yeniden denenir. Kanalı hep sunucu kapatıyorsa bekleme katlanır. */
const REOPEN_MS = 5_000;
const MAX_REOPEN_MS = 5 * 60_000;
/** Bu kadar açık kalan kanal sağlamdır; hemen kapanan kanal beklemeyi sıfırlamaz. */
const STABLE_MS = 60_000;

/** `gameSaved`: haberin nedeni, oyunlaştırmanın bu telefondan değiştirilmesidir. */
type Listener = (change: LiveChange, gameSaved: boolean) => void;
const listeners = new Set<Listener>();

export function onLiveChange(listener: Listener) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

let mergeTimer: ReturnType<typeof setTimeout> | undefined;
const pending = new Set<LiveChange>();
let gameSaved = false;

/** Bilgiyi yeniden okutur. Kişinin kendi değişikliğinde de çağrılır; canlı bağlantı kopuk olabilir. */
export function announceChange(change: LiveChange) {
  pending.add(change);
  mergeTimer ??= setTimeout(() => {
    // `all` öbürlerini de kapsar; aynı bilgi iki kez okunmaz.
    const merged: LiveChange[] = pending.has('all') ? ['all'] : [...pending];
    const ownGame = gameSaved;
    mergeTimer = undefined;
    pending.clear();
    gameSaved = false;
    merged.forEach((one) => listeners.forEach((listener) => listener(one, ownGame)));
  }, MERGE_MS);
}

/** Kişi evin oyunlaştırma ayarını bu telefondan değiştirdi. */
export function announceGameSaved() {
  gameSaved = true;
  announceChange('all');
}

// Kapanmakta olan bağlantının üstüne yenisi kurulamaz; açılış bunu bekler.
let closing: Promise<unknown> = Promise.resolve();

/**
 * Oturumdaki kişinin canlı kanalını açar; dönen işlev kanalı ve bağlantıyı kapatır. Kopan bağlantıyı
 * kütüphane kendisi yeniler. Bağlantı hiç kurulamasa da uygulama çalışır, yalnızca haber gelmez.
 */
export function openLiveUpdates(): () => void {
  // Çıkışta istemci değişir; kanal açıldığı istemcide kapatılır.
  const client = getSupabase();
  let open = true;
  let channel: RealtimeChannel | null = null;
  let reopenTimer: ReturnType<typeof setTimeout> | undefined;
  let reopenDelay = REOPEN_MS;
  let stableTimer: ReturnType<typeof setTimeout> | undefined;

  const tell = (change: LiveChange) => {
    if (open) announceChange(change);
  };

  const reopenAfter = (ms: number) => {
    reopenTimer = setTimeout(() => {
      reopenTimer = undefined;
      start();
    }, ms);
  };
  /** Kanal hiç açılamadı (ör. oturum yenilenemedi); bekleme katlanmaz. */
  const retryLater = () => {
    if (open && !reopenTimer) reopenAfter(REOPEN_MS);
  };
  const closedByServer = () => {
    clearTimeout(stableTimer);
    if (!open || reopenTimer) return;
    reopenAfter(reopenDelay);
    reopenDelay = Math.min(reopenDelay * 2, MAX_REOPEN_MS);
  };

  const connect = async () => {
    await closing;
    if (!open) return;
    const { data } = await client.auth.getSession();
    if (!open) return;
    if (!data.session) return retryLater();
    // Belgenin süresi dolduğu için kapanan kanal yeni belgeyle açılır.
    await client.realtime.setAuth();
    if (!open) return;

    channel = client
      .channel(`user:${data.session.user.id}`, {
        config: { private: true, broadcast: { replication_ready: true } },
      })
      .on('broadcast', { event: 'tasks_changed' }, () => tell('tasks'))
      .on('broadcast', { event: 'expenses_changed' }, () => tell('expenses'))
      .on('broadcast', { event: 'household_changed' }, () => tell('all'))
      .on('system', {}, ({ status }) => {
        // Haberler bundan sonra ulaşır; bağlantı kurulurken olanlar okunur.
        if (status === 'ok') tell('all');
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          tell('all');
          clearTimeout(stableTimer);
          stableTimer = setTimeout(() => (reopenDelay = REOPEN_MS), STABLE_MS);
        }
        // Kütüphane, sunucunun kapattığı kanala yeniden abone olmaz.
        if (status === 'CLOSED') closedByServer();
      });
  };
  const start = () => void connect().catch(retryLater);
  start();

  const { data: auth } = client.auth.onAuthStateChange((event) => {
    if (event !== 'TOKEN_REFRESHED' || !reopenTimer) return;
    // Yeni belgeyle beklemeden denenir. Bu işlevin içinde oturum okunamaz, sonraya bırakılır.
    clearTimeout(reopenTimer);
    reopenAfter(0);
  });

  return () => {
    open = false;
    auth.subscription.unsubscribe();
    clearTimeout(reopenTimer);
    clearTimeout(stableTimer);
    clearTimeout(mergeTimer);
    mergeTimer = undefined;
    pending.clear();
    gameSaved = false;
    if (!channel) return;
    void client.removeChannel(channel);
    closing = client.realtime.disconnect().catch(() => {});
  };
}
