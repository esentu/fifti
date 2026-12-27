import { useEffect, type RefObject } from 'react';

/** Gün bittiği hâlde yeni günün bilgisi gelmediyse bu aralıkla yeniden istenir. */
const NEW_DAY_RETRY_MS = 60_000;

/** Gün evin saatiyle değişir; yeni günün bilgisi sunucudan okunur (H11.9, H16.8). */
export function useNewDay(
  latest: { day_ends_at: string } | null,
  refresh: RefObject<() => unknown>,
) {
  useEffect(() => {
    if (!latest) return;
    const left = Date.parse(latest.day_ends_at) - Date.now();
    let timer: ReturnType<typeof setTimeout>;
    // Okuma başarılı olunca bilgi değişir ve sayaç baştan kurulur; başarısızsa yeniden denenir.
    // Telefonun saati ileriyse sunucunun günü henüz bitmemiştir, hemen sorulmaz.
    const readAfter = (ms: number) => {
      timer = setTimeout(() => {
        refresh.current();
        readAfter(NEW_DAY_RETRY_MS);
      }, ms);
    };
    readAfter(left > 0 ? left : NEW_DAY_RETRY_MS);
    return () => clearTimeout(timer);
  }, [latest, refresh]);
}
