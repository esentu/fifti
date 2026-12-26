import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import tr from '@/i18n/tr.json';
import { fakeFetch, server, storage, storeSession } from '@/testing/fake-supabase';

jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: 'tr' }],
  useCalendars: () => [],
}));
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
test('H3.5: ilk açılışta süresi dolmuş oturumdan bağlantısız çıkılır, sonraki kişinin oturumu kalır', async () => {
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

  // Bağlantı gelir ve telefonda başka biri girer; eski çıkış ve yenileme ona dokunmamalı.
  const secondId = server.addAccount('can@example.com', 'sifre-1234');
  server.online = true;
  await fireEvent.changeText(screen.getByLabelText(tr.field.email.label), 'can@example.com');
  await fireEvent.changeText(screen.getByLabelText(tr.field.password.label), 'sifre-1234');
  await fireEvent.press(screen.getByRole('button', { name: tr.signIn.submit }));
  await waitFor(() => expect(app.getPathname()).toBe('/home-choice'));
  await wait(40_000);

  expect(app.getPathname()).toBe('/home-choice');
  expect(JSON.parse(storage.get('fifti-session')!).user.id).toBe(secondId);
  expect(server.revoked).toEqual([]);
});
