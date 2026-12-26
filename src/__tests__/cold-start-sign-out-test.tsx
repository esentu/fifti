import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import tr from '@/i18n/tr.json';
import { fakeFetch, server, storage, storeSession } from '@/testing/fake-supabase';

jest.mock('expo-localization', () => ({ useLocales: () => [{ languageCode: 'tr' }] }));
jest.mock('expo-secure-store', () => {
  const { storage: store } = jest.requireActual('@/testing/fake-supabase');
  return {
    getItemAsync: async (key: string) => store.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));

// Ayrı dosyada: supabase-js ilk kurulurken oturumu yeniler ve çıkış dahil her çağrıyı bekletir.
// Bu yol istemci başına bir kez çalışır.
test('H3.5: ilk açılışta süresi dolmuş oturumdan bağlantısız çıkılır, oturum geri gelmez', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  globalThis.fetch = fakeFetch as typeof fetch;
  storeSession(server.addAccount('ada@example.com', 'sifre-1234'), -60);
  server.online = false;

  const app = await renderRouter('./app');
  await wait(8_000);
  expect(screen.getByText(tr.error.offline)).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: tr.common.signOut }));
  await wait(1_500);
  expect(app.getPathname()).toBe('/sign-in');
  expect(storage.size).toBe(0);

  server.online = true;
  await wait(30_000);
  expect(storage.size).toBe(0);
  expect(app.getPathname()).toBe('/sign-in');
});
