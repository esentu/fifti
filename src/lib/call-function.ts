import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';

import { dropSessionOf, getSupabase } from './supabase';

export type RequestFailure = 'offline' | 'unexpected';

export type FunctionArgs = Record<string, string | number | boolean | object | null>;

export type Failed<E extends string> = { ok: false; error: E };

/** Oturum yenileme bağlantı yokken yarım dakika sürebilir; en çok bu kadar beklenir. */
const SESSION_TIMEOUT_MS = 10_000;

/** İstekten önce oturumu hazırlar; böylece hatası gösterilmiş bir istek sonradan gitmez. */
async function sessionFailure(supabase: SupabaseClient): Promise<RequestFailure | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), SESSION_TIMEOUT_MS);
  });
  const result = await Promise.race([supabase.auth.getSession(), timeout]).finally(() =>
    clearTimeout(timer),
  );

  if (!result) return 'offline';
  if (result.data.session) return null;
  return isAuthRetryableFetchError(result.error) && result.error.status === 0
    ? 'offline'
    : 'unexpected';
}

/**
 * Sunucu fonksiyonunu çağırır. Beklenen hatalar sunucunun verdiği adla, ulaşılamayan sunucu
 * 'offline', kalan her şey 'unexpected' olarak döner; hiçbir durumda exception çıkmaz.
 */
export async function callFunction<Result extends { ok: true } | Failed<string>>(
  name: string,
  args?: FunctionArgs,
): Promise<Result | Failed<RequestFailure>> {
  // Zincire süzgeç ya da sütun seçimi eklenmez; join_household öyle isteği reddeder.
  const reply = await send<Result>((supabase) => supabase.rpc(name, args));
  return reply.ok ? reply.data : reply;
}

/**
 * İsteği oturumla gönderir; hataları `callFunction`da anlatıldığı gibi adlandırır. `ownProfile`:
 * `.single()` kişinin kendi profilini okur; satır yoksa hesap silinmiştir. Başka bir tabloda
 * satırın olmaması oturumu kapatmaz.
 */
export async function send<Data>(
  request: (
    supabase: SupabaseClient,
  ) => PromiseLike<{ data: unknown; error: { code: string } | null; status: number }>,
  { ownProfile = false } = {},
): Promise<{ ok: true; data: Data } | Failed<RequestFailure>> {
  const supabase = getSupabase();
  try {
    const failure = await sessionFailure(supabase);
    if (failure) return { ok: false, error: failure };

    const { data, error, status } = await request(supabase);
    if (!error) return { ok: true, data: data as Data };

    // Hesap silinmiş: oturum kapanır ve giriş ekranı açılır. 401'deki 42501 bunu göstermez;
    // istek oturum belgesi olmadan gitmiştir.
    const accountGone =
      (status === 403 && error.code === '42501') || (ownProfile && error.code === 'PGRST116');
    if (accountGone) await dropSessionOf(supabase);
    return { ok: false, error: status === 0 ? 'offline' : 'unexpected' };
  } catch {
    return { ok: false, error: 'unexpected' };
  }
}

export const toRequestFailure = (error: string): RequestFailure =>
  error === 'offline' ? 'offline' : 'unexpected';
