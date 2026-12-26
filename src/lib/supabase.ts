import { createClient } from '@supabase/supabase-js';
import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';

import { readSupabaseEnv } from './env';
import { fetchWithTimeout } from './fetch-with-timeout';

const SESSION_KEY = 'fifti-session';

const { url, publishableKey } = readSupabaseEnv();

export const supabase = createClient(url, publishableKey, {
  auth: {
    // Oturum anahtarları telefonun güvenli alanında durur (iOS Keychain, Android Keystore).
    storage: { getItem: getItemAsync, setItem: setItemAsync, removeItem: deleteItemAsync },
    storageKey: SESSION_KEY,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: { fetch: fetchWithTimeout },
});

/** Oturumu sunucuya sormadan bu telefondan siler. Süren bir yenileme de sonucunu artık yazmaz. */
export const deleteStoredSession = () => deleteItemAsync(SESSION_KEY);
