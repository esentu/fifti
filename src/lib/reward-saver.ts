import { createValueSaver } from './value-saver';
import { removeReward, setReward } from './week';

/** Ödül formunun istekleri; null ödülü kaldırır (docs/api/hafta-fonksiyonlari.md, "Ödül"). */
export const createRewardSaver = (homeId: string, opened: string | null) =>
  createValueSaver(opened, (title: string | null, requestId) =>
    title === null ? removeReward(homeId, requestId) : setReward(homeId, title, requestId),
  );
