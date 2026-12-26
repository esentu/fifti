import { fakeFetch, server, storage, storeSession } from '@/testing/fake-supabase';

import { send } from '../call-function';
import { getMyName } from '../household';
import { getSupabase } from '../supabase';

jest.mock('expo-secure-store', () => {
  const { storage: store } = jest.requireActual('@/testing/fake-supabase');
  return {
    getItemAsync: async (key: string) => store.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

const originalFetch = globalThis.fetch;

beforeEach(() => {
  server.reset();
  globalThis.fetch = fakeFetch as typeof fetch;
  storeSession(server.addAccount('ada@example.com', 'sifre-1234'));
});

afterEach(async () => {
  await getSupabase().auth.stopAutoRefresh();
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
});

/** `.single()` okumasında satır yok */
const noRow = { status: 406, body: { code: 'PGRST116', message: 'ham' } };

test('başka bir tabloda satır yoksa oturum açık kalır, kendi profili yoksa kapanır', async () => {
  server.failures.set('/baska_tablo', noRow);
  const reply = await send((supabase) => supabase.from('baska_tablo').select('id').single());
  expect(reply).toEqual({ ok: false, error: 'unexpected' });
  expect(storage.size).toBe(1);

  server.failures.set('/profiles', noRow);
  expect(await getMyName()).toEqual({ ok: false, error: 'unexpected' });
  expect(storage.size).toBe(0);
});
