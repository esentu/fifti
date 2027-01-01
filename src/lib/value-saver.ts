import { uuid } from 'expo';

type Result = { ok: true } | { ok: false; failure: string };

/** Yanıtı gelmeyen istek sunucuda kaydedilmiş olabilir. Reddedilen istek hiçbir şey yazmamıştır. */
export const maybeSaved = (failure: string) => failure === 'offline' || failure === 'unexpected';

/**
 * Evin tek bir değerini yazan formun istekleri (bütçe, ödül); null değeri kaldırır. Aynı içerik aynı
 * kimlikle yinelenir, eşin arada yazdığı ezilmez. İçerik değişince kimlik yenilenir. Değer açılıştakiyle
 * aynıysa istek gönderilmez, `unchanged` döner.
 */
export function createValueSaver<Value, Reply extends Result>(
  opened: Value | null,
  request: (value: Value | null, requestId: string) => Promise<Reply>,
) {
  let last: { value: Value | null; requestId: string } | null = null;
  /** Yanıtı kaybolan istek yazılmış olabilir; ilk değere dönülse de yeniden gönderilir. */
  let lost = false;

  return async (value: Value | null): Promise<Reply | 'unchanged'> => {
    if (value === opened && !lost) return 'unchanged';
    if (!last || last.value !== value) last = { value, requestId: uuid.v4() };
    const reply = await request(value, last.requestId);
    if (!reply.ok && maybeSaved(reply.failure)) lost = true;
    return reply;
  };
}
