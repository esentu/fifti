const REQUEST_TIMEOUT_MS = 15_000;

/** Durumu gereği gövdesi olamayan yanıtlar */
const NO_BODY = [204, 205, 304];

/**
 * Yanıt gelmeyen istek ekranı sonsuza kadar bekletmesin; süre dolunca bağlantı hatası sayılır.
 * Expo'nun fetch'i başlıklar gelince döndüğü için gövde de burada, süre içinde okunur.
 */
export const fetchWithTimeout: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      abort();
      reject(new Error('İstek zaman aşımına uğradı'));
    }, REQUEST_TIMEOUT_MS);
  });
  if (init?.signal?.aborted) abort();
  init?.signal?.addEventListener('abort', abort);

  const request = async () => {
    const response = await fetch(input, { ...init, signal: controller.signal });
    const body = await response.text();
    return new Response(NO_BODY.includes(response.status) ? null : body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  };

  try {
    return await Promise.race([request(), timedOut]);
  } finally {
    clearTimeout(timer);
    init?.signal?.removeEventListener('abort', abort);
  }
};
