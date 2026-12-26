import { fetchWithTimeout } from '../fetch-with-timeout';

const originalFetch = globalThis.fetch;
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
});

const outcome = (promise: Promise<unknown>) =>
  promise.then(
    () => 'tamam',
    () => 'iptal',
  );

test.each([
  ['başlıklar', () => new Promise<Response>(() => {})],
  [
    'gövde',
    async () => Object.assign(new Response('{}'), { text: () => new Promise<string>(() => {}) }),
  ],
])('%s gelmezse 15 saniyede iptal olur', async (_part, reply) => {
  let signal: AbortSignal | undefined;
  globalThis.fetch = ((_input: unknown, init: RequestInit) => {
    signal = init.signal!;
    return reply();
  }) as typeof fetch;

  const result = outcome(
    fetchWithTimeout('https://test.supabase.co').then((response) => response.json()),
  );
  await jest.advanceTimersByTimeAsync(14_999);
  expect(signal?.aborted).toBe(false);
  await jest.advanceTimersByTimeAsync(1);
  expect(signal?.aborted).toBe(true);
  await expect(result).resolves.toBe('iptal');
});

test('yanıtın durumu, başlıkları ve gövdesi korunur', async () => {
  globalThis.fetch = (async () =>
    new Response('{"a":1}', { status: 422, headers: { 'X-Ornek': 'b' } })) as typeof fetch;
  const response = await fetchWithTimeout('https://test.supabase.co');
  expect([response.status, response.ok, response.headers.get('x-ornek')]).toEqual([422, false, 'b']);
  expect(await response.json()).toEqual({ a: 1 });
});

test('gövdesiz yanıt da geçer', async () => {
  globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;
  expect((await fetchWithTimeout('https://test.supabase.co')).status).toBe(204);
});
