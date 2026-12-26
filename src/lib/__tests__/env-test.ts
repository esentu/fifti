import { readSupabaseEnv } from '../env';

const original = { ...process.env };
afterEach(() => {
  Object.assign(process.env, original);
});

test('eksik değişkenin adını ve ne yapılacağını söyler', () => {
  delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  expect(readSupabaseEnv).toThrow(/eksik: EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY\..*\.env\.example/);
});

test('ikisi de varsa döndürür', () => {
  expect(readSupabaseEnv()).toEqual({ url: 'https://test.supabase.co', publishableKey: 'test' });
});
