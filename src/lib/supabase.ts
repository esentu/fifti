import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';

import { readSupabaseEnv } from './env';
import { fetchWithTimeout } from './fetch-with-timeout';

const SESSION_KEY = 'fifti-session';

const { url, publishableKey } = readSupabaseEnv();

// Yazma ve silmeler sırayla yapılır; çıkıştaki silme, başlamış bir yazmanın her zaman ardından gelir.
let lastWrite: Promise<unknown> = Promise.resolve();
function inOrder(write: () => Promise<void>): Promise<void> {
  const result = lastWrite.then(write);
  lastWrite = result.catch(() => {});
  return result;
}

let sessionLostListener = () => {};

/** Sunucu oturumu geçersiz sayınca çağrılır (ör. hesap silinmiş). */
export function onSessionLost(listener: () => void) {
  sessionLostListener = listener;
  return () => {
    sessionLostListener = () => {};
  };
}

type Connection = {
  client: SupabaseClient;
  /** İstemciyi telefondaki oturumdan ayırır; süren işleri artık oturumu okuyamaz, yazamaz, silemez. */
  detach: () => void;
};

function connect(): Connection {
  let attached = true;
  const client = createClient(url, publishableKey, {
    auth: {
      // Oturum anahtarları telefonun güvenli alanında durur (iOS Keychain, Android Keystore).
      storage: {
        getItem: async (key) => (attached ? getItemAsync(key) : null),
        setItem: (key, value) =>
          inOrder(async () => (attached ? setItemAsync(key, value) : undefined)),
        removeItem: (key) => inOrder(async () => (attached ? deleteItemAsync(key) : undefined)),
      },
      storageKey: SESSION_KEY,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
    global: { fetch: fetchWithTimeout },
  });
  client.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT' && attached) sessionLostListener();
  });

  return {
    client,
    detach: () => {
      attached = false;
      void client.auth.dispose();
    },
  };
}

let connection = connect();

/**
 * Şu anki oturumun istemcisi. Her çıkışta yenilenir (bkz. `endSession`); bu yüzden değişken olarak
 * saklanmaz, her işin başında bir kez alınır.
 */
export const getSupabase = () => connection.client;

let ending: Promise<void> | null = null;

/**
 * Oturumu bu telefonda hemen kapatır; bağlantı gerekmez (H3.5).
 *
 * `auth.signOut` bilerek kullanılmaz: süresi dolmuş oturumda önce yenilemeyi dener, sonuç gelince de
 * o an telefonda kimin oturumu varsa onu siler. Burada eski istemci oturumdan ayrılıp atılır; geç
 * biten hiçbir işi sonradan giren kişiye dokunamaz.
 */
export function endSession(): Promise<void> {
  ending ??= replaceConnection().finally(() => {
    ending = null;
  });
  return ending;
}

/** Hesap sunucuda silinmişse oturumu kapatır. Bu arada başka biri girdiyse ona dokunmaz. */
export async function dropSessionOf(client: SupabaseClient) {
  if (client !== connection.client) return;
  await endSession();
  sessionLostListener();
}

async function replaceConnection() {
  const old = connection;
  old.detach();
  try {
    const stored = await getItemAsync(SESSION_KEY).catch(() => null);
    await inOrder(() => deleteItemAsync(SESSION_KEY));
    revoke(old.client, stored);
  } finally {
    connection = connect();
  }
}

/**
 * Oturumu sunucuda da iptal etmeyi dener; ekran beklemez. İstek yalnızca verilen belgenin oturumunu
 * etkiler. Bağlantı yoksa ya da belgenin süresi dolmuşsa iptal edilemez (docs/decisions.md).
 */
function revoke(client: SupabaseClient, stored: string | null) {
  try {
    const accessToken: unknown = stored && JSON.parse(stored).access_token;
    if (typeof accessToken !== 'string') return;
    client.auth.admin.signOut(accessToken, 'local').catch(() => {});
  } catch {
    // Bozuk kayıt; telefondan zaten silindi.
  }
}
