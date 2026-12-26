const REQUEST_TIMEOUT_MS = 15_000;

/** Yanıt gelmeyen istek ekranı sonsuza kadar bekletmesin; süre dolunca bağlantı hatası sayılır. */
export const fetchWithTimeout: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, REQUEST_TIMEOUT_MS);
  if (init?.signal?.aborted) abort();
  init?.signal?.addEventListener('abort', abort);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    init?.signal?.removeEventListener('abort', abort);
  }
};
