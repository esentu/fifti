/**
 * Testler için sahte Supabase sunucusu ve telefon deposu. Gerçek supabase-js çalışır, yalnızca ağ
 * ve güvenli depo taklit edilir; böylece kütüphanenin oturum davranışı da sınanır.
 */
// Yalnızca tipler: bu dosya istemciden önce yüklenir, istemciyi içe aktaran modül burada çalıştırılmaz.
import type { Category, Expense } from '@/lib/expenses';
import type { Invite } from '@/lib/household';
import { addMonths, monthOf, nextDay, previousDay, weekdayOf } from '@/lib/local-date';
import type { Difficulty, Repeat, Task } from '@/lib/tasks';

import { live } from './fake-socket';

const HOUR = 3600;
const SHARED = 'shared';

type Account = { id: string; password: string; name: string };
type FakeHousehold = {
  id: string;
  name: string;
  type: string;
  requestId: string;
  /** Üyelerin hesap kimlikleri, katılma sırasıyla */
  members: string[];
  invite: Invite;
};
type FakeTask = {
  id: string;
  homeId: string;
  requestId: string;
  title: string;
  difficulty: Difficulty;
  repeat: Repeat;
  weekday: number | null;
  month_day: number | null;
  /** Sorumlunun hesap kimliği; null: "Birlikte" */
  assignee: string | null;
  deleted: boolean;
  /** Takasla el değiştiren sefer ve o seferin sorumlusunun hesap kimliği */
  swapped?: { day: string; to: string };
  /** Verilirse hesaplanan durumun yerine geçer (ör. gecikmiş görev). */
  state?: Partial<Pick<Task, 'status' | 'due_on' | 'next_on'>>;
};
type FakeCompletion = {
  id: string;
  taskId: string;
  requestId: string;
  completedAt: string;
  /** Evin günü */
  on: string;
  /** Kapanan işin günü; "gerektiğinde"de null */
  dueOn: string | null;
  /** Yapanların hesap kimlikleri */
  people: string[];
  together: boolean;
  undone: boolean;
  /** 24 saat doldu */
  expired: boolean;
  /** Tamamlandığı andaki zorluk; puanı bu belirler (H26.4). */
  difficulty: Difficulty;
  /** Teşekkür edenin hesap kimliği */
  thankedBy: string | null;
};
type FakeExpense = {
  id: string;
  homeId: string;
  /** Kaydedilmiş isteklerin kimlikleri; ilki eklemenindir. */
  requestIds: string[];
  amount: number;
  category: Category;
  spent_on: string;
  note: string | null;
  /** Ödeyenin hesap kimliği ya da `SHARED` */
  payer: string;
  deleted: boolean;
};
type FakeBudget = {
  /** Yazılmış isteklerin kimlikleri; bütçe kaldırılınca da kalır. */
  requestIds: string[];
  amount: number | null;
};
type FakeReward = {
  id: string;
  title: string;
  /** Açıldığı haftanın pazartesisi; null: bekliyor */
  openedWeek: string | null;
};
type FakeWeek = {
  /** Pazartesi planından; null: bu hafta hedef yok */
  goal: number | null;
  /** Verilmezse bu haftanın işlerinden hesaplanır. */
  points?: number;
  /** Verilmezse puandan; hedefi silmelerle 0'a inmiş ama ulaşılmış haftada verilir. */
  reached?: boolean;
  /** Verilmezse tekrarlı görev varsa vardır. */
  nextWeekHasGoal?: boolean;
  /** Verilmezse bekleyen iş yoktur. */
  health?: { value: number; waiting: number };
  /** Eskisi önce */
  rewards: FakeReward[];
  /** Bu haftanın ödülüne "Yaptık" dendi. */
  done: boolean;
  requestIds: string[];
};
type FakeSwapTurn = { taskId: string; day: string; difficulty: Difficulty; owner: string | null };
type FakeSwap = {
  id: string;
  homeId: string;
  requestId: string;
  /** İsteği açanın ve alanın hesap kimlikleri */
  from: string;
  to: string;
  /** Açanın verdiği ve karşılığında aldığı iş */
  give: FakeSwapTurn;
  take: FakeSwapTurn;
  /** `dropped`: günü bitti, işlerden biri değişti ya da biri evden ayrıldı */
  state: 'pending' | 'accepted' | 'declined' | 'withdrawn' | 'dropped';
  /** Açan kişi sonucu gördü. */
  seen: boolean;
};
type Failure = { status: number; body: object };

/** Sunucunun günü: cumartesi */
export const TODAY = '2026-12-26';

export const INVITE_DATE = new Date(2027, 0, 2, 14, 30).toISOString();

export const storage = new Map<string, string>();

export const server = {
  accounts: new Map<string, Account>(),
  households: [] as FakeHousehold[],
  tasks: [] as FakeTask[],
  completions: [] as FakeCompletion[],
  /** Eklenme sırasıyla */
  expenses: [] as FakeExpense[],
  /** Evin kimliğiyle */
  budgets: new Map<string, FakeBudget>(),
  /** Oyunlaştırma ayarı, evin kimliğiyle; yoksa kapalıdır. */
  games: new Map<string, { requestIds: string[]; enabled: boolean }>(),
  /** Evin haftası, evin kimliğiyle; `setWeek` ile hazırlanır. */
  weeks: new Map<string, FakeWeek>(),
  rewardsIssued: 0,
  /** Takas istekleri, açılma sırasıyla; hepsi bu haftanın hakkından sayılır. */
  swaps: [] as FakeSwap[],
  /** Kapalıysa `get_tasks` takas bilgisini döndürmez. */
  knowsSwaps: true,
  /** Üyenin eve katıldığı gün, hesap kimliğiyle; verilmezse çok eskidir. */
  joinedOn: new Map<string, string>(),
  today: TODAY,
  timezone: 'Europe/Istanbul',
  /** Günün bitişi; verilmezse altı saat sonrası */
  dayEndsAt: null as string | null,
  codesIssued: 0,
  /** Kişinin kaç evden ayrıldığı; her katılmada yeni üyelik kimliği verilir. */
  departures: new Map<string, number>(),
  tooManyAttempts: false,
  requests: [] as { path: string; body: any }[],
  online: true,
  /** Oturumu sunucuda iptal edilen kişiler */
  revoked: [] as string[],
  /** Yolu bu metni içeren istekler verilen hatayı alır. */
  failures: new Map<string, Failure>(),
  /** Yolu bu metinlerden birini içeren istek sunucuda tamamlanır ama yanıtı telefona ulaşmaz. */
  lostReplies: new Set<string>(),
  /** Yolu bu metni içeren istek sunucuya bu kadar ms geç varır. */
  delays: new Map<string, number>(),
  /** Doluysa istekler bu söz tamamlanana kadar bekler. */
  gate: null as Promise<void> | null,

  reset() {
    storage.clear();
    this.accounts.clear();
    this.households.length = 0;
    this.tasks.length = 0;
    this.completions.length = 0;
    this.expenses.length = 0;
    this.budgets.clear();
    this.games.clear();
    this.weeks.clear();
    this.rewardsIssued = 0;
    this.swaps.length = 0;
    this.knowsSwaps = true;
    this.joinedOn.clear();
    live.reset();
    this.today = TODAY;
    this.dayEndsAt = null;
    this.timezone = 'Europe/Istanbul';
    this.codesIssued = 0;
    this.departures.clear();
    this.tooManyAttempts = false;
    this.lostReplies.clear();
    this.delays.clear();
    this.requests.length = 0;
    this.failures.clear();
    this.revoked.length = 0;
    this.online = true;
    this.gate = null;
  },
  addAccount(email: string, password: string, name = 'Ada') {
    const id = `user-${this.accounts.size + 1}`;
    this.accounts.set(email, { id, password, name });
    return id;
  },
  newInvite(): Invite {
    // CODE22, CODE33... gerçek kod alfabesinden
    const digit = String(2 + (this.codesIssued++ % 8));
    return { code: `CODE${digit}${digit}`, expires_at: INVITE_DATE, status: 'active' };
  },
  addHousehold(members: string[], values: Partial<FakeHousehold> = {}) {
    const household: FakeHousehold = {
      id: `ev-${this.households.length + 1}-${this.codesIssued}`,
      name: 'Bizim ev',
      type: 'couple',
      requestId: 'başka',
      members,
      invite: this.newInvite(),
      ...values,
    };
    this.households.push(household);
    return household;
  },
  memberId(userId: string) {
    const count = this.departures.get(userId);
    return `uye-${userId}${count ? `-${count}` : ''}`;
  },
  /** Kişi evinden ayrılır (ör. başka telefonundan); kalan kişinin eski kodu kullanılmış görünür. */
  leave(userId: string) {
    const home = this.households.find(({ members }) => members.includes(userId))!;
    home.members.splice(home.members.indexOf(userId), 1);
    home.invite.status = 'used';
    for (const task of this.tasks) {
      if (task.assignee === userId) task.assignee = null;
      if (task.homeId === home.id) delete task.swapped;
    }
    // Kalana yeni sonuç gösterilmez; açık kart "görülmüş" olarak kapanır.
    for (const swap of this.swaps.filter(({ homeId }) => homeId === home.id)) {
      if (swap.state === 'pending' || swap.state === 'accepted') swap.state = 'dropped';
      swap.seen = true;
    }
    this.week(home.id).rewards.length = 0;
    this.departures.set(userId, (this.departures.get(userId) ?? 0) + 1);
  },
  addTask(homeId: string, values: Partial<FakeTask> = {}) {
    const task: FakeTask = {
      id: `gorev-${this.tasks.length + 1}`,
      homeId,
      requestId: `istek-${this.tasks.length + 1}`,
      title: 'Çamaşır',
      difficulty: 'medium',
      repeat: 'daily',
      weekday: null,
      month_day: null,
      assignee: null,
      deleted: false,
      ...values,
    };
    this.tasks.push(task);
    return task;
  },
  /** `give` işini `take` ile değiştirme isteği; `from` işi verendir. */
  addSwap(from: string, give: FakeTask, take: FakeTask, values: Partial<FakeSwap> = {}) {
    const side = (task: FakeTask): FakeSwapTurn => ({
      taskId: task.id,
      day: turnDay(task)!,
      difficulty: task.difficulty,
      owner: task.assignee,
    });
    const home = this.households.find(({ id }) => id === give.homeId)!;
    const swap: FakeSwap = {
      id: `takas-${this.swaps.length + 1}`,
      homeId: home.id,
      requestId: `istek-s${this.swaps.length + 1}`,
      from,
      to: home.members.find((id) => id !== from)!,
      give: side(give),
      take: side(take),
      state: 'pending',
      seen: false,
      ...values,
    };
    this.swaps.push(swap);
    return swap;
  },
  /** İsteği kapatır; kabulde iki seferin sorumlusu değişir. */
  closeSwap(swap: FakeSwap, state: Exclude<FakeSwap['state'], 'pending'>) {
    swap.state = state;
    if (state !== 'accepted') return;
    const taskOf = ({ taskId }: FakeSwapTurn) => this.tasks.find(({ id }) => id === taskId)!;
    taskOf(swap.give).swapped = { day: swap.give.day, to: swap.to };
    taskOf(swap.take).swapped = { day: swap.take.day, to: swap.from };
  },
  /** Tamamlama kaydı; varsayılan olarak bugünün işini 13.30'da (İstanbul) kapatır. */
  addCompletion(task: FakeTask, people: string[], values: Partial<FakeCompletion> = {}) {
    const completion: FakeCompletion = {
      id: `tamamlama-${this.completions.length + 1}`,
      taskId: task.id,
      requestId: `istek-t${this.completions.length + 1}`,
      completedAt: `${this.today}T10:30:00+00:00`,
      on: this.today,
      dueOn: task.repeat === 'as_needed' ? null : (task.state?.due_on ?? this.today),
      people,
      together: people.length > 1,
      undone: false,
      expired: false,
      difficulty: task.difficulty,
      thankedBy: null,
      ...values,
    };
    this.completions.push(completion);
    return completion;
  },
  /** Varsayılan olarak bugün ortak hesaptan ödenmiş 100 TL'lik market gideri */
  addExpense(homeId: string, values: Partial<FakeExpense> = {}) {
    const expense: FakeExpense = {
      id: `gider-${this.expenses.length + 1}`,
      homeId,
      requestIds: [`istek-g${this.expenses.length + 1}`],
      amount: 10000,
      category: 'groceries',
      spent_on: this.today,
      note: null,
      payer: SHARED,
      deleted: false,
      ...values,
    };
    this.expenses.push(expense);
    return expense;
  },
  setBudget(homeId: string, amount: number | null) {
    const requestIds = this.budgets.get(homeId)?.requestIds ?? [];
    this.budgets.set(homeId, { requestIds, amount });
  },
  setGame(homeId: string, enabled: boolean) {
    const requestIds = this.games.get(homeId)?.requestIds ?? [];
    this.games.set(homeId, { requestIds, enabled });
  },
  week(homeId: string): FakeWeek {
    const week = this.weeks.get(homeId) ?? { goal: null, rewards: [], done: false, requestIds: [] };
    this.weeks.set(homeId, week);
    return week;
  },
  setWeek(homeId: string, values: Partial<FakeWeek>) {
    return Object.assign(this.week(homeId), values);
  },
  addReward(homeId: string, title: string, openedWeek: string | null = null) {
    const reward = { id: `odul-${++this.rewardsIssued}`, title, openedWeek };
    this.week(homeId).rewards.push(reward);
    return reward;
  },
  count(path: string) {
    return this.requests.filter((request) => request.path.includes(path)).length;
  },
};

/** Kuralın bugünkü sonucu; geçmişe dönük gecikme hesaplanmaz, testler `state` ile verir. */
function scheduleOf({ repeat, weekday, month_day: monthDay }: FakeTask) {
  if (repeat === 'as_needed') return { status: 'as_needed', due_on: null, next_on: null };
  const falls = (date: string) => {
    if (repeat === 'daily') return true;
    if (repeat === 'weekly') return weekdayOf(date) === weekday;
    const day = Number(date.slice(8));
    // Kısa ayda son güne düşer.
    return day === monthDay || (day < monthDay! && nextDay(date).endsWith('-01'));
  };
  let next = nextDay(server.today);
  while (!falls(next)) next = nextDay(next);
  return falls(server.today)
    ? { status: 'due', due_on: server.today, next_on: next }
    : { status: 'upcoming', due_on: null, next_on: next };
}

const isClosed = ({ id }: FakeTask, dueOn: string | null) =>
  server.completions.some((item) => !item.undone && dueOn && item.taskId === id && item.dueOn === dueOn);

/** Sıradaki seferin günü */
function turnDay(task: FakeTask): string | null {
  const { due_on: dueOn, next_on: nextOn } = { ...scheduleOf(task), ...task.state };
  return dueOn && !isClosed(task, dueOn) ? dueOn : nextOn;
}

/** Günü biten ya da işlerinden biri değişen istekler düşer (H34.5, H35.4). */
function dropSwaps() {
  for (const swap of server.swaps) {
    if (swap.state !== 'pending') continue;
    const same = [swap.give, swap.take].every((side) => {
      const task = server.tasks.find(({ id }) => id === side.taskId)!;
      return (
        !task.deleted &&
        side.day >= server.today &&
        side.day === turnDay(task) &&
        side.difficulty === task.difficulty &&
        side.owner === task.assignee
      );
    });
    if (!same) swap.state = 'dropped';
  }
}

/** Sözleşme: docs/api/takas-fonksiyonlari.md, ev-fonksiyonlari.md, gorev-fonksiyonlari.md, gider-fonksiyonlari.md, ozet-fonksiyonlari.md, hafta-fonksiyonlari.md */
function callFunction(name: string, args: any, userId: string): object {
  dropSwaps();
  const mine = server.households.find(({ members }) => members.includes(userId));
  const fail = (error: string) => ({ ok: false, error });
  const nameOf = (id: string) =>
    [...server.accounts.values()].find((account) => account.id === id)!.name;
  const view = (home?: FakeHousehold) => ({
    ok: true,
    household: home
      ? {
          id: home.id,
          name: home.name,
          type: home.type,
          members: home.members.map((id) => ({
            member_id: server.memberId(id),
            display_name: nameOf(id),
            is_me: id === userId,
          })),
          invite: home.members.length === 1 ? { ...home.invite } : null,
        }
      : null,
  });

  const gameEnabled = () => server.games.get(mine?.id ?? '')?.enabled ?? false;
  /** İşin teşekkürsüz puanı; "gerektiğinde" görevin günde yalnızca ilk iki kaydı puanlıdır. */
  const chorePoints = (item: FakeCompletion) => {
    const sameDay = server.completions.filter(
      ({ taskId, on, undone }) => !undone && taskId === item.taskId && on === item.on,
    );
    if (item.dueOn === null && sameDay.indexOf(item) > 1) return 0;
    return { easy: 5, medium: 10, hard: 20 }[item.difficulty];
  };
  let weekStart = server.today;
  while (weekdayOf(weekStart) > 1) weekStart = previousDay(weekStart);
  /** Hedefe ulaşıldıysa bekleyen ödülü açar, altına düşüldüyse yeniden bekletir (H30.4). */
  const refreshWeek = (week: FakeWeek) => {
    const taskIds = server.tasks.filter(({ homeId }) => homeId === mine!.id).map(({ id }) => id);
    const points =
      week.points ??
      server.completions
        .filter(({ taskId, on, undone }) => !undone && on >= weekStart && taskIds.includes(taskId))
        .reduce((sum, item) => sum + chorePoints(item), 0);
    const reached = week.reached ?? (week.goal !== null && points >= week.goal);
    if (gameEnabled()) {
      for (const reward of week.rewards) {
        if (reached && !reward.openedWeek) reward.openedWeek = weekStart;
        else if (!reached && reward.openedWeek === weekStart) reward.openedWeek = null;
      }
    }
    return { points, reached };
  };
  const weekView = () => {
    const week = server.week(mine!.id);
    const { points, reached } = refreshWeek(week);
    const known = { ok: true, household_id: mine!.id, has_reward: week.rewards.length > 0 };
    if (!gameEnabled()) return { ...known, game_enabled: false };
    const repeating = server.tasks.some(
      ({ homeId, deleted, repeat }) => homeId === mine!.id && !deleted && repeat !== 'as_needed',
    );
    const view = ({ id, title }: FakeReward) => ({ id, title });
    const waiting = week.rewards.find(({ openedWeek }) => !openedWeek);
    return {
      ...known,
      game_enabled: true,
      today: server.today,
      day_ends_at: server.dayEndsAt ?? new Date(Date.now() + 6 * HOUR * 1000).toISOString(),
      week_start: weekStart,
      days_left: 8 - weekdayOf(server.today),
      points,
      goal: week.goal,
      reached,
      next_week_has_goal: week.nextWeekHasGoal ?? repeating,
      reward: waiting ? view(waiting) : null,
      reward_locked: reached || week.done,
      opened_rewards: week.rewards.filter(({ openedWeek }) => openedWeek).map(view),
      health: repeating ? (week.health ?? { value: 100, waiting: 0 }) : null,
    };
  };
  const thanksPoints = (item: FakeCompletion) => (item.thankedBy && chorePoints(item) > 0 ? 2 : 0);
  const thanksObstacle = (item: FakeCompletion) => {
    if (item.together || item.people[0] === userId) return 'not_thankable';
    if (!mine!.members.includes(item.people[0])) return 'member_left';
    return item.expired ? 'too_late' : null;
  };
  const thanksView = (item: FakeCompletion) => {
    if (item.thankedBy) return item.thankedBy === userId ? 'sent' : 'received';
    return thanksObstacle(item) ? null : 'available';
  };
  const completionView = (item: FakeCompletion) => ({
    id: item.id,
    completed_at: item.completedAt,
    completed_on: item.on,
    together: item.together,
    people: item.people.map((id) =>
      mine!.members.includes(id)
        ? { member_id: server.memberId(id), display_name: nameOf(id), is_me: id === userId }
        : { member_id: null, display_name: null, is_me: false },
    ),
    can_undo: !item.expired,
    ...(gameEnabled() && {
      game: { points: chorePoints(item) + thanksPoints(item), thanks: thanksView(item) },
    }),
  });
  const completionsOf = (task: FakeTask) =>
    server.completions.filter(({ taskId, undone }) => taskId === task.id && !undone);
  /** Bekleyen işin günü; kapanmışsa kaydı */
  const dueOf = (task: FakeTask) => {
    const { due_on: dueOn } = { ...scheduleOf(task), ...task.state };
    return { dueOn, closed: completionsOf(task).find((item) => dueOn && item.dueOn === dueOn) };
  };

  const personView = (id: string | null) =>
    id && mine!.members.includes(id)
      ? { member_id: server.memberId(id), display_name: nameOf(id), is_me: id === userId }
      : null;
  const swapsOfHome = server.swaps.filter(({ homeId }) => homeId === mine?.id);
  const turnView = (task: FakeTask) => {
    const day = turnDay(task);
    const swapped = !!day && task.swapped?.day === day;
    const pending = server.swaps.some(
      ({ state, give, take }) => state === 'pending' && [give.taskId, take.taskId].includes(task.id),
    );
    const { status } = { ...scheduleOf(task), ...task.state };
    const overdue = status === 'overdue' && !dueOf(task).closed;
    return {
      day,
      assignee: personView(swapped ? task.swapped!.to : task.assignee),
      swapped,
      swap_obstacle: !task.assignee
        ? 'together'
        : task.repeat === 'as_needed'
          ? 'as_needed'
          : overdue
            ? 'overdue'
            : pending
              ? 'pending'
              : swapped
                ? 'swapped'
                : null,
    };
  };
  const swapView = ({ id, from, give, take }: FakeSwap) => {
    const side = ({ taskId, day, difficulty }: FakeSwapTurn) => ({
      task_id: taskId,
      title: server.tasks.find((task) => task.id === taskId)!.title,
      difficulty,
      day,
    });
    const last = give.day < take.day ? give.day : take.day;
    return {
      id,
      expires_on: last,
      expires_at: `${last}T21:00:00+00:00`,
      give: side(from === userId ? give : take),
      take: side(from === userId ? take : give),
    };
  };
  const closedView = ({ id, from, state, seen }: FakeSwap) => {
    if (state === 'pending') return [];
    if (from !== userId) {
      return state === 'accepted' || state === 'declined'
        ? [{ id, outcome: state, unseen: false }]
        : [];
    }
    if (state === 'withdrawn') return [{ id, outcome: state, unseen: false }];
    return [{ id, outcome: state === 'accepted' ? state : 'failed', unseen: !seen }];
  };
  const swapsView = () => {
    const pending = swapsOfHome
      .filter(({ state }) => state === 'pending')
      .sort((a, b) => swapView(a).expires_on.localeCompare(swapView(b).expires_on));
    return {
      remaining: Math.max(0, 2 - swapsOfHome.filter(({ from }) => from === userId).length),
      incoming: pending.filter(({ to }) => to === userId).map(swapView),
      outgoing: pending.filter(({ from }) => from === userId).map(swapView),
      closed: swapsOfHome.flatMap(closedView),
    };
  };
  const listView = () => ({
    ok: true,
    household_id: mine!.id,
    timezone: server.timezone,
    game_enabled: gameEnabled(),
    today: server.today,
    day_ends_at: server.dayEndsAt ?? new Date(Date.now() + 6 * HOUR * 1000).toISOString(),
    tasks: server.tasks
      .filter(({ homeId, deleted }) => homeId === mine!.id && !deleted)
      .map(taskView),
    ...(server.knowsSwaps && { swaps: swapsView() }),
  });

  const taskView = (task: FakeTask) => ({
    id: task.id,
    title: task.title,
    difficulty: task.difficulty,
    repeat: task.repeat,
    weekday: task.weekday,
    month_day: task.month_day,
    assignee:
      task.assignee && mine!.members.includes(task.assignee)
        ? {
            member_id: server.memberId(task.assignee),
            display_name: nameOf(task.assignee),
            is_me: task.assignee === userId,
          }
        : null,
    ...scheduleOf(task),
    ...task.state,
    ...(dueOf(task).closed && { status: 'done', due_on: null }),
    ...(server.knowsSwaps && { turn: turnView(task) }),
    completed_today: completionsOf(task)
      .filter(({ on }) => on === server.today)
      .map(completionView),
    last_completion: completionsOf(task).map(completionView).at(-1) ?? null,
  });
  const ownTask = server.tasks.find(({ id, homeId }) => id === args?.p_task_id && homeId === mine?.id);
  const memberOf = (memberId: string) =>
    mine?.members.find((id) => server.memberId(id) === memberId) ?? null;
  const memberLeft = args?.p_assignee_member_id && !memberOf(args.p_assignee_member_id);
  const fields = () => ({
    title: args.p_title,
    difficulty: args.p_difficulty,
    repeat: args.p_repeat,
    weekday: args.p_repeat === 'weekly' ? args.p_weekday : null,
    month_day: args.p_repeat === 'monthly' ? args.p_month_day : null,
    assignee: memberOf(args.p_assignee_member_id),
  });

  const currentMonth = monthOf(server.today);
  const earliestDate = addMonths(currentMonth, -12);
  const expensesOfHome = server.expenses.filter(({ homeId }) => homeId === mine?.id);
  const ownExpense = expensesOfHome.find(({ id }) => id === args?.p_expense_id);
  const payerView = (payer: string): Expense['payer'] => {
    if (payer !== SHARED && mine!.members.includes(payer)) {
      return {
        kind: 'member',
        member_id: server.memberId(payer),
        display_name: nameOf(payer),
        is_me: payer === userId,
      };
    }
    const kind = payer === SHARED ? 'shared' : 'left';
    return { kind, member_id: null, display_name: null, is_me: false };
  };
  const expenseView = (expense: FakeExpense): Expense => ({
    id: expense.id,
    amount: expense.amount,
    category: expense.category,
    spent_on: expense.spent_on,
    note: expense.note,
    payer: payerView(expense.payer),
  });
  /** Yalnızca verilen alanlar denetlenir; biri reddedilirse hiçbiri yazılmaz. */
  const expenseFields = (given: any): { error: string } | { values: Partial<FakeExpense> } => {
    const { payer, ...values } = given;
    if ('amount' in given && !(Number.isInteger(given.amount) && given.amount >= 1 && given.amount <= 1e8)) {
      return { error: 'invalid_input' };
    }
    if (given.spent_on && (given.spent_on > server.today || given.spent_on < earliestDate)) {
      return { error: 'date_out_of_range' };
    }
    if (!('payer' in given)) return { values };
    if (payer === 'left' || !payer) return { error: 'invalid_input' };
    const account = payer === SHARED ? SHARED : memberOf(payer);
    return account ? { values: { ...values, payer: account } } : { error: 'member_left' };
  };

  switch (name) {
    case 'get_expenses': {
      if (!mine) return fail('no_household');
      const all = expensesOfHome.filter(({ deleted }) => !deleted);
      const month = monthOf(args?.p_month ?? server.today);
      const shown = all
        .filter(({ spent_on: day }) => monthOf(day) === month)
        .reverse()
        .sort((a, b) => b.spent_on.localeCompare(a.spent_on));
      const total = shown.reduce((sum, { amount }) => sum + amount, 0);
      // Geçmiş ayda "bütçe yok" ile aynı yanıt gelir (H18.5).
      const budget =
        month === currentMonth ? (server.budgets.get(mine.id)?.amount ?? null) : null;
      return {
        ok: true,
        household_id: mine.id,
        timezone: server.timezone,
        today: server.today,
        day_ends_at: server.dayEndsAt ?? new Date(Date.now() + 6 * HOUR * 1000).toISOString(),
        earliest_date: earliestDate,
        first_month: [earliestDate, ...all.map(({ spent_on: day }) => monthOf(day))].sort()[0],
        current_month: currentMonth,
        month,
        has_expenses: all.length > 0,
        total,
        budget,
        remaining: budget === null ? null : budget - total,
        expenses: shown.map(expenseView),
      };
    }
    case 'create_expense': {
      if (!mine || mine.id !== args.p_household_id) return fail('not_member');
      const known = expensesOfHome.find(({ requestIds }) => requestIds[0] === args.p_request_id);
      if (known?.deleted) return fail('expense_deleted');
      if (known) return { ok: true, expense: expenseView(known), repeated: true };
      const fields = expenseFields({
        amount: args.p_amount,
        category: args.p_category,
        spent_on: args.p_spent_on,
        payer: args.p_payer,
        note: args.p_note,
      });
      if ('error' in fields) return fail(fields.error);
      const added = server.addExpense(mine.id, {
        ...fields.values,
        requestIds: [args.p_request_id],
      });
      return { ok: true, expense: expenseView(added), repeated: false };
    }
    case 'update_expense': {
      if (!ownExpense) return fail('not_found');
      if (ownExpense.deleted) return fail('expense_deleted');
      if (!ownExpense.requestIds.includes(args.p_request_id)) {
        const fields = expenseFields(args.p_changes);
        if ('error' in fields) return fail(fields.error);
        Object.assign(ownExpense, fields.values);
        ownExpense.requestIds.push(args.p_request_id);
      }
      return { ok: true, expense: expenseView(ownExpense) };
    }
    case 'delete_expense':
      if (!ownExpense) return fail('not_found');
      ownExpense.deleted = true;
      return { ok: true };
    case 'set_budget':
    case 'remove_budget': {
      if (!mine || mine.id !== args.p_household_id) return fail('not_member');
      const amount = name === 'set_budget' ? args.p_amount : null;
      if (!server.budgets.get(mine.id)?.requestIds.includes(args.p_request_id)) {
        if (name === 'set_budget' && !(amount >= 1 && amount <= 1e9)) return fail('invalid_input');
        server.setBudget(mine.id, amount);
        server.budgets.get(mine.id)!.requestIds.push(args.p_request_id);
      }
      return { ok: true, budget: server.budgets.get(mine.id)!.amount };
    }
    case 'get_game_setting':
      if (!mine) return fail('no_household');
      return {
        ok: true,
        household_id: mine.id,
        game_enabled: server.games.get(mine.id)?.enabled ?? false,
      };
    case 'set_game_enabled': {
      if (!mine || mine.id !== args.p_household_id) return fail('not_member');
      if (!server.games.get(mine.id)?.requestIds.includes(args.p_request_id)) {
        server.setGame(mine.id, args.p_enabled);
        server.games.get(mine.id)!.requestIds.push(args.p_request_id);
      }
      return { ok: true, game_enabled: server.games.get(mine.id)!.enabled };
    }
    case 'get_home_week':
      return mine ? weekView() : fail('no_household');
    case 'set_reward':
    case 'remove_reward': {
      if (!mine || mine.id !== args.p_household_id) return fail('not_member');
      if (!gameEnabled()) return fail('game_disabled');
      const week = server.week(mine.id);
      if (!week.requestIds.includes(args.p_request_id)) {
        if (refreshWeek(week).reached || week.done) return fail('reward_locked');
        if (name === 'set_reward' && !args.p_title) return fail('invalid_input');
        week.rewards = week.rewards.filter(({ openedWeek }) => openedWeek);
        if (name === 'set_reward') server.addReward(mine.id, args.p_title);
        week.requestIds.push(args.p_request_id);
      }
      return weekView();
    }
    case 'finish_reward': {
      if (!mine) return fail('no_household');
      if (!gameEnabled()) return fail('game_disabled');
      const week = server.week(mine.id);
      refreshWeek(week);
      const reward = week.rewards.find(({ id }) => id === args.p_reward_id);
      if (reward && !reward.openedWeek) return fail('reward_not_open');
      if (reward) {
        week.rewards = week.rewards.filter((other) => other !== reward);
        week.done ||= reward.openedWeek === weekStart;
      }
      return weekView();
    }
    case 'get_month_chores': {
      if (!mine) return fail('no_household');
      const month = monthOf(args?.p_month ?? server.today);
      // Silinen görevin kayıtları da sayılır.
      const taskIds = server.tasks.filter(({ homeId }) => homeId === mine.id).map(({ id }) => id);
      const done = server.completions.filter(
        ({ taskId, on, undone }) => !undone && monthOf(on) === month && taskIds.includes(taskId),
      );
      const result = {
        ok: true,
        household_id: mine.id,
        today: server.today,
        day_ends_at: server.dayEndsAt ?? new Date(Date.now() + 6 * HOUR * 1000).toISOString(),
        current_month: currentMonth,
        month,
        view: 'shared',
        total: done.length,
      };
      const everyoneJoined = mine.members.every(
        (id) => monthOf(server.joinedOn.get(id) ?? '2020-01-01') <= month,
      );
      if (!server.games.get(mine.id)?.enabled || mine.members.length < 2 || !everyoneJoined) {
        return result;
      }
      const byMembers = ({ people }: FakeCompletion) =>
        people.filter((id) => mine.members.includes(id)).length;
      return {
        ...result,
        view: 'race',
        done_together: done.some((item) => byMembers(item) === 2),
        includes_former: done.some((item) => byMembers(item) === 0),
        includes_thanks: done.some((item) => byMembers(item) > 0 && thanksPoints(item) > 0),
        members: mine.members
          .map((id) => ({
            member_id: server.memberId(id),
            display_name: nameOf(id),
            is_me: id === userId,
            count: done.filter(({ people }) => people.includes(id)).length,
            points: done
              .filter(({ people }) => people.includes(id))
              .reduce((sum, item) => sum + chorePoints(item) + thanksPoints(item), 0),
          }))
          // Eşitlikte önce katılan üsttedir.
          .map((member, index, all) => {
            const other = all[1 - index].points;
            const ahead = index === 0 ? member.points >= other : member.points > other;
            return { ...member, place: ahead ? 1 : 2 };
          })
          // Dizi iş sayısına göre gelir; ekran `place` ile sıralar.
          .sort((a, b) => b.count - a.count),
      };
    }
    case 'get_tasks':
      if (!mine) return fail('no_household');
      return listView();
    case 'open_swap': {
      if (!mine || mine.id !== args.p_household_id) return fail('not_member');
      if (swapsOfHome.some(({ requestId }) => requestId === args.p_request_id)) return listView();
      if (mine.members.length < 2) return fail('member_left');
      if (swapsView().remaining === 0) return fail('swap_limit');
      const find = (id: string, day: string, difficulty: string, byMe: boolean) => {
        const task = server.tasks.find((item) => item.id === id && item.homeId === mine.id);
        if (!task || task.deleted || task.difficulty !== difficulty) return undefined;
        const turn = turnView(task);
        const fits = turn.day === day && !turn.swap_obstacle && turn.assignee?.is_me === byMe;
        return fits ? task : undefined;
      };
      const give = find(args.p_my_task_id, args.p_my_day, args.p_my_difficulty, true);
      const take = find(args.p_their_task_id, args.p_their_day, args.p_their_difficulty, false);
      if (!give || !take) return fail('swap_unavailable');
      swapsOfHome.push(server.addSwap(userId, give, take, { requestId: args.p_request_id }));
      return listView();
    }
    case 'accept_swap':
    case 'reject_swap':
    case 'withdraw_swap': {
      if (!mine) return fail('no_household');
      const swap = swapsOfHome.find(({ id }) => id === args.p_swap_id);
      if (!swap) return fail('swap_unavailable');
      if (userId !== (name === 'withdraw_swap' ? swap.from : swap.to)) return fail('not_allowed');
      const state = (
        { accept_swap: 'accepted', reject_swap: 'declined', withdraw_swap: 'withdrawn' } as const
      )[name];
      if (swap.state === 'pending') server.closeSwap(swap, state);
      return swap.state === state ? listView() : fail('swap_unavailable');
    }
    case 'dismiss_swap_result': {
      const swap = server.swaps.find(({ id, from }) => id === args.p_swap_id && from === userId);
      if (swap) swap.seen = true;
      return { ok: true };
    }
    case 'create_task': {
      if (!mine || mine.id !== args.p_household_id) return fail('not_member');
      const known = server.tasks.find(
        ({ homeId, requestId }) => homeId === mine.id && requestId === args.p_request_id,
      );
      if (known) return known.deleted ? fail('task_deleted') : { ok: true, task: taskView(known) };
      if (memberLeft) return fail('member_left');
      const task = server.addTask(mine.id, { ...fields(), requestId: args.p_request_id });
      return { ok: true, task: taskView(task) };
    }
    case 'update_task':
      if (!ownTask) return fail('not_found');
      if (ownTask.deleted) return fail('task_deleted');
      if (memberLeft) return fail('member_left');
      Object.assign(ownTask, fields());
      return { ok: true, task: taskView(ownTask) };
    case 'delete_task':
      if (!ownTask) return fail('not_found');
      ownTask.deleted = true;
      return { ok: true };
    case 'complete_task': {
      if (!ownTask) return fail('not_found');
      const known = server.completions.find(({ requestId }) => requestId === args.p_request_id);
      if (known) return { ok: true, already_completed: false, task: taskView(ownTask) };
      if (ownTask.deleted) return fail('task_deleted');
      if (args.p_together && mine!.members.length < 2) return fail('member_left');
      const { dueOn, closed } = dueOf(ownTask);
      if (dueOn !== args.p_due_on) return fail('period_changed');
      if (!closed) {
        server.addCompletion(ownTask, args.p_together ? [...mine!.members] : [userId], {
          requestId: args.p_request_id,
        });
      }
      return { ok: true, already_completed: !!closed, task: taskView(ownTask) };
    }
    case 'undo_completion': {
      const item = server.completions.find(({ id }) => id === args.p_completion_id);
      const task = server.tasks.find(({ id, homeId }) => id === item?.taskId && homeId === mine?.id);
      if (!item || !task) return fail('not_found');
      if (task.deleted) return fail('task_deleted');
      if (item.expired && !item.undone) return fail('too_late');
      item.undone = true;
      return { ok: true, task: taskView(task) };
    }
    case 'thank_completion': {
      const item = server.completions.find(({ id }) => id === args.p_completion_id);
      const task = server.tasks.find(({ id, homeId }) => id === item?.taskId && homeId === mine?.id);
      if (!item || !task) return fail('not_found');
      if (!gameEnabled()) return fail('game_disabled');
      if (task.deleted) return fail('task_deleted');
      if (item.undone) return fail('completion_undone');
      if (item.thankedBy !== userId) {
        const obstacle = thanksObstacle(item);
        if (obstacle) return fail(obstacle);
        item.thankedBy = userId;
      }
      return { ok: true, task: taskView(task) };
    }
    case 'update_display_name': {
      const name = args.p_display_name.trim();
      if (!name || [...name].length > 20) return fail('invalid_input');
      [...server.accounts.values()].find(({ id }) => id === userId)!.name = name;
      return { ok: true, display_name: name };
    }
    case 'get_my_household':
      return view(mine);
    case 'create_household':
      if (mine) return mine.requestId === args.p_request_id ? view(mine) : fail('already_in_household');
      return view(
        server.addHousehold([userId], {
          name: args.p_name,
          type: args.p_type,
          requestId: args.p_request_id,
        }),
      );
    case 'renew_invite_code':
      if (!mine) return fail('no_household');
      if (mine.members.length > 1) return fail('household_full');
      if (mine.invite.code === args.p_current_code) mine.invite = server.newInvite();
      return { ok: true, invite: { ...mine.invite } };
    case 'join_household': {
      if (mine) return mine.invite.code === args.p_code ? view(mine) : fail('already_in_household');
      if (server.tooManyAttempts) return fail('too_many_attempts');
      const target = server.households.find(({ invite }) => invite.code === args.p_code);
      if (!target) return fail('invalid_code');
      if (target.members.length > 1) return fail('household_full');
      if (target.invite.status === 'used') return fail('invalid_code');
      if (target.invite.status === 'expired') return fail('code_expired');
      target.members.push(userId);
      target.invite.status = 'used';
      return view(target);
    }
    case 'delete_household': {
      const target = server.households.find(({ id }) => id === args.p_household_id);
      // Üyesi olmadığı ev dursa da silinmiş olsa da aynı yanıt gelir.
      if (!target || target !== mine) return { ok: true };
      if (mine.members.length > 1) return fail('household_not_empty');
      server.households.splice(server.households.indexOf(target), 1);
      return { ok: true };
    }
    case 'leave_household': {
      const target = memberOf(args.p_member_id);
      if (!args.p_member_id || (target && target !== userId)) return fail('not_member');
      if (!target) return { ok: true };
      if (mine!.members.length < 2) return fail('last_member');
      server.leave(userId);
      return { ok: true };
    }
    default:
      throw new Error(`Bilinmeyen fonksiyon: ${name}`);
  }
}

export function makeSession(userId: string, expiresIn = HOUR) {
  const expiresAt = Math.floor(Date.now() / 1000) + expiresIn;
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
  return {
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: userId, exp: expiresAt })}.${encode({})}`,
    refresh_token: `refresh-${userId}`,
    token_type: 'bearer',
    expires_in: expiresIn,
    expires_at: expiresAt,
    user: { id: userId, aud: 'authenticated', email: 'ada@example.com', user_metadata: { display_name: 'Kayıttaki ad' } },
  };
}

export const storeSession = (userId: string, expiresIn?: number) =>
  storage.set('fifti-session', JSON.stringify(makeSession(userId, expiresIn)));

const json = (status: number, body: object | null) =>
  new Response(body && JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'X-Supabase-Api-Version': '2024-01-01' },
  });

const authError = (status: number, code: string) => json(status, { code, message: `ham: ${code}` });

const userOf = (init: any): string => {
  const token = new Headers(init.headers).get('Authorization')!.replace('Bearer ', '');
  return JSON.parse(atob(token.split('.')[1])).sub;
};

export const fakeFetch = async (input: any, init: any = {}): Promise<Response> => {
  const { pathname } = new URL(String(input));
  for (const [part, ms] of server.delays) {
    if (pathname.includes(part)) await new Promise((resolve) => setTimeout(resolve, ms));
  }
  const reply = await handle(input, init);
  if ([...server.lostReplies].some((part) => pathname.includes(part))) {
    throw new TypeError('Network request failed');
  }
  return reply;
};

const handle = async (input: any, init: any): Promise<Response> => {
  const url = new URL(String(input));
  const path = url.pathname + url.search;
  const body = init.body ? JSON.parse(init.body) : null;
  server.requests.push({ path, body });

  if (server.gate) {
    const aborted = new Promise<never>((_resolve, reject) =>
      init.signal.addEventListener('abort', () => reject(new Error('Aborted'))),
    );
    await Promise.race([server.gate, aborted]);
  }
  if (!server.online) throw new TypeError('Network request failed');
  for (const [part, failure] of server.failures) {
    if (path.includes(part)) return json(failure.status, failure.body);
  }

  if (path.includes('/token?grant_type=password')) {
    const account = server.accounts.get(body.email);
    if (account?.password !== body.password) return authError(400, 'invalid_credentials');
    return json(200, makeSession(account!.id));
  }
  if (path.includes('/token?grant_type=refresh_token')) {
    const id = body.refresh_token.replace('refresh-', '');
    const known = [...server.accounts.values()].some((account) => account.id === id);
    return known ? json(200, makeSession(id)) : authError(400, 'refresh_token_not_found');
  }
  if (path.includes('/signup')) {
    if (server.accounts.has(body.email)) return authError(422, 'user_already_exists');
    return json(200, makeSession(server.addAccount(body.email, body.password)));
  }
  if (path.includes('/logout')) {
    server.revoked.push(userOf(init));
    return json(204, null);
  }
  if (path.includes('/rpc/')) {
    // join_household süzgeç ve sütun seçimi kabul etmez; hiçbir çağrıda kullanılmaz.
    if (url.search || init.method !== 'POST') throw new Error(`Süzgeçli istek: ${path}`);
    const name = url.pathname.split('/').pop()!;
    const userId = userOf(init);
    const membersOf = () =>
      server.households.find(({ members }) => members.includes(userId))?.members ?? [];
    const before = [...membersOf()];
    const gameOf = () =>
      server.games.get(server.households.find(({ members }) => members.includes(userId))?.id ?? '')
        ?.enabled ?? false;
    const gameBefore = gameOf();
    const reply = callFunction(name, body, userId);
    // Haber değişikliği yapana da gider.
    if ('ok' in reply && reply.ok) {
      if (name.endsWith('_task') || /^(undo|thank)_completion$/.test(name)) {
        live.announce(membersOf(), 'tasks_changed');
      }
      if (/^(open|accept|reject|withdraw)_swap$/.test(name)) {
        live.announce(membersOf(), 'tasks_changed');
      }
      // Yalnızca görenin öbür telefonlarına
      if (name === 'dismiss_swap_result') live.announce([userId], 'tasks_changed');
      if (/_(expense|budget)$/.test(name)) live.announce(membersOf(), 'expenses_changed');
      // Değer değişmediyse haber gitmez.
      if (name === 'set_game_enabled' && gameOf() !== gameBefore) {
        live.announce(membersOf(), 'household_changed');
      }
      if (/^(create|join)_household$/.test(name)) live.announce(membersOf(), 'household_changed');
      // Evi olmasa da kişinin kendi telefonlarına gider.
      if (name === 'update_display_name') {
        live.announce([...new Set([userId, ...membersOf()])], 'household_changed');
      }
      // Üyesi olunmayan evi silme ya da yinelenen ayrılma haber üretmez.
      if (/^(delete|leave)_household$/.test(name) && !membersOf().length) {
        live.announce(before, 'household_changed');
      }
    }
    return json(200, reply);
  }
  if (url.pathname.endsWith('/profiles')) {
    const userId = userOf(init);
    const account = [...server.accounts.values()].find(({ id }) => id === userId);
    if (url.searchParams.get('id') !== `eq.${userId}`) throw new Error(`Başkasının adı: ${path}`);
    // Hesap silinmiş: `.single()` satır bulamaz.
    if (!account) return json(406, { code: 'PGRST116', message: 'ham' });
    return json(200, { display_name: account.name });
  }
  throw new Error(`Sahte sunucu bu isteği tanımıyor: ${path}`);
};
