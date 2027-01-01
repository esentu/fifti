import { callFunction, toRequestFailure, type Failed, type RequestFailure } from './call-function';
import type { LocalDate } from './local-date';
import { compareText, type Difficulty, type Task, type TaskList } from './tasks';

// Sözleşme: docs/api/takas-fonksiyonlari.md

export type SwapTurn = {
  task_id: string;
  title: string;
  difficulty: Difficulty;
  day: LocalDate;
};

/** Yanıt bekleyen takas isteği, kişinin açısından */
export type Swap = {
  id: string;
  /** Yanıt verilebilecek son gün */
  expires_on: LocalDate;
  expires_at: string;
  /** Kişinin vereceği iş */
  give: SwapTurn;
  /** Karşılığında alacağı iş */
  take: SwapTurn;
};

export type ClosedSwap = {
  id: string;
  /** Gönderende `failed` ret ya da düşmedir, ayrılmaz. Alanda yalnızca kendi yanıtı bulunur. */
  outcome: 'accepted' | 'failed' | 'withdrawn' | 'declined';
  /** Gönderen sonucu hiçbir telefonunda görmedi. */
  unseen: boolean;
};

export type Swaps = {
  /** Kişinin bu hafta kalan hakkı */
  remaining: number;
  incoming: Swap[];
  outgoing: Swap[];
  closed: ClosedSwap[];
};

/**
 * `swapLimit`: haftalık hak doldu (E17). `swapChanged`: istek ya da işlerden biri değişmiş (E18).
 * `homeChanged`: kişi artık o evde olmayabilir; metin E9'dur.
 */
export type SwapFailure =
  | 'swapLimit'
  | 'swapChanged'
  | 'memberLeft'
  | 'homeChanged'
  | RequestFailure;

const failures: Record<string, SwapFailure> = {
  swap_limit: 'swapLimit',
  swap_unavailable: 'swapChanged',
  member_left: 'memberLeft',
  not_member: 'homeChanged',
  no_household: 'homeChanged',
};

async function call(name: string, args: Record<string, string>) {
  const result = await callFunction<({ ok: true } & TaskList) | Failed<string>>(name, args);
  if (!result.ok) {
    const failure = failures[result.error] ?? toRequestFailure(result.error);
    return { ok: false as const, failure };
  }
  const { ok: _ok, ...list } = result;
  return { ok: true as const, list };
}

/** Özette görünen iş. Günü ya da zorluğu bu arada değiştiyse sunucu isteği açmaz. */
export type SwapSide = Pick<Task, 'id' | 'title' | 'difficulty'> & { day: LocalDate };

/** `requestId` özet açılınca bir kez üretilir; yinelenen istek ikinci hakkı harcamaz. */
export const openSwap = (
  householdId: string,
  { mine, theirs, requestId }: { mine: SwapSide; theirs: SwapSide; requestId: string },
) =>
  call('open_swap', {
    p_household_id: householdId,
    p_my_task_id: mine.id,
    p_my_day: mine.day,
    p_my_difficulty: mine.difficulty,
    p_their_task_id: theirs.id,
    p_their_day: theirs.day,
    p_their_difficulty: theirs.difficulty,
    p_request_id: requestId,
  });

export type SwapAnswer = 'accept' | 'reject' | 'withdraw';

/** Aynı yanıt yinelenince hiçbir şey yazılmaz, başarı döner. */
export const answerSwap = (swapId: string, answer: SwapAnswer) =>
  call(`${answer}_swap`, { p_swap_id: swapId });

/** Sonuç görüldü; öbür telefonda ve sonraki açılışta yinelenmez. */
export const dismissSwapResult = (swapId: string) =>
  callFunction('dismiss_swap_result', { p_swap_id: swapId });

/** Takas edilebilen işin özetteki hâli; edilemiyorsa null */
export function swapSide(task: Task | undefined): SwapSide | null {
  const turn = task?.turn;
  if (!turn?.day || turn.swap_obstacle !== null) return null;
  return { id: task!.id, title: task!.title, difficulty: task!.difficulty, day: turn.day };
}

/** Karşılığında seçilebilecek işler: diğer kişinin takasa uygun işleri, güne ve ada göre (H33.2) */
export const swapChoices = ({ tasks }: TaskList, language: string): SwapSide[] =>
  tasks
    .filter(({ turn }) => turn?.assignee && !turn.assignee.is_me)
    .flatMap((task) => swapSide(task) ?? [])
    .sort(
      (a, b) =>
        compareText(a.day, b.day) ||
        a.title.localeCompare(b.title, language) ||
        compareText(a.id, b.id),
    );

/** İstek, iki günden önce gelenin sonunda düşer (H34.5). */
export const lastDayOf = (mine: SwapSide, theirs: SwapSide): LocalDate =>
  mine.day < theirs.day ? mine.day : theirs.day;

/** Karttaki isteğin hâli. `changed`: kişi yanıtlarken istek kapanmış (E18). */
export type SwapCardStatus =
  | 'open'
  | 'accepted'
  | 'declined'
  | 'withdrawn'
  | 'failed'
  | 'closed'
  | 'changed';

type CardState = { status: 'busy' | 'failed' | 'changed' } | undefined;

/** Gelen isteğin kartı. Kişi yanıtladıysa, yanıtı kaybolmuş olsa da, kendi yanıtının sonucu yazar. */
export function incomingStatus(swaps: Swaps | undefined, id: string, state: CardState): SwapCardStatus {
  // Kişinin isteği sürerken gelen haber kartı değiştirmez.
  if (state?.status === 'busy') return 'open';
  const answered = swaps?.closed.find((swap) => swap.id === id);
  if (answered) return answered.outcome;
  if (state?.status === 'changed') return 'changed';
  return !swaps || swaps.incoming.some((swap) => swap.id === id) ? 'open' : 'closed';
}

/** Gönderenin kartı. `alone`: diğer kişi evden ayrıldı; sonuç değil, isteğin kapandığı yazar. */
export function outgoingStatus(
  swaps: Swaps | undefined,
  id: string,
  state: CardState,
  alone: boolean,
): SwapCardStatus {
  if (state?.status === 'busy') return 'open';
  const outcome = swaps?.closed.find((swap) => swap.id === id)?.outcome;
  if (outcome === 'withdrawn') return outcome;
  if (state?.status === 'changed') return 'changed';
  if (outcome === 'accepted') return outcome;
  if (!outcome && (!swaps || swaps.outgoing.some((swap) => swap.id === id))) return 'open';
  return alone ? 'closed' : 'failed';
}
