/**
 * Testler için sahte Supabase sunucusu ve telefon deposu. Gerçek supabase-js çalışır, yalnızca ağ
 * ve güvenli depo taklit edilir; böylece kütüphanenin oturum davranışı da sınanır.
 */
import type { Invite } from '@/lib/household';
import { nextDay, weekdayOf } from '@/lib/local-date';
import type { Difficulty, Repeat, Task } from '@/lib/tasks';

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
  /** Verilirse hesaplanan durumun yerine geçer (ör. gecikmiş görev). */
  state?: Partial<Pick<Task, 'status' | 'due_on' | 'next_on'>>;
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
  today: TODAY,
  codesIssued: 0,
  tooManyAttempts: false,
  requests: [] as { path: string; body: any }[],
  online: true,
  /** Oturumu sunucuda iptal edilen kişiler */
  revoked: [] as string[],
  /** Yolu bu metni içeren istekler verilen hatayı alır. */
  failures: new Map<string, Failure>(),
  /** Yolu bu metinlerden birini içeren istek sunucuda tamamlanır ama yanıtı telefona ulaşmaz. */
  lostReplies: new Set<string>(),
  /** Doluysa istekler bu söz tamamlanana kadar bekler. */
  gate: null as Promise<void> | null,

  reset() {
    storage.clear();
    this.accounts.clear();
    this.households.length = 0;
    this.tasks.length = 0;
    this.today = TODAY;
    this.codesIssued = 0;
    this.tooManyAttempts = false;
    this.lostReplies.clear();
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

/** Sözleşme: docs/api/ev-fonksiyonlari.md ve gorev-fonksiyonlari.md */
function callFunction(name: string, args: any, userId: string): object {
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
            member_id: `uye-${id}`,
            display_name: nameOf(id),
            is_me: id === userId,
          })),
          invite: home.members.length === 1 ? { ...home.invite } : null,
        }
      : null,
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
            member_id: `uye-${task.assignee}`,
            display_name: nameOf(task.assignee),
            is_me: task.assignee === userId,
          }
        : null,
    ...scheduleOf(task),
    ...task.state,
    completed_today: [],
    last_completion: null,
  });
  const ownTask = server.tasks.find(({ id, homeId }) => id === args?.p_task_id && homeId === mine?.id);
  const memberLeft =
    args?.p_assignee_member_id &&
    !mine?.members.some((id) => `uye-${id}` === args.p_assignee_member_id);
  const fields = () => ({
    title: args.p_title,
    difficulty: args.p_difficulty,
    repeat: args.p_repeat,
    weekday: args.p_repeat === 'weekly' ? args.p_weekday : null,
    month_day: args.p_repeat === 'monthly' ? args.p_month_day : null,
    assignee: args.p_assignee_member_id?.replace('uye-', '') ?? null,
  });

  switch (name) {
    case 'get_tasks':
      if (!mine) return fail('no_household');
      return {
        ok: true,
        household_id: mine.id,
        timezone: 'Europe/Istanbul',
        today: server.today,
        day_ends_at: `${server.today}T21:00:00+00:00`,
        tasks: server.tasks
          .filter(({ homeId, deleted }) => homeId === mine.id && !deleted)
          .map(taskView),
      };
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
      if (!target) return { ok: true };
      if (target !== mine) return fail('not_member');
      if (mine.members.length > 1) return fail('household_not_empty');
      server.households.splice(server.households.indexOf(target), 1);
      return { ok: true };
    }
    default:
      throw new Error(`Bilinmeyen fonksiyon: ${name}`);
  }
}

const HOUR = 3600;

export function makeSession(userId: string, expiresIn = HOUR) {
  const expiresAt = Math.floor(Date.now() / 1000) + expiresIn;
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
  return {
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: userId, exp: expiresAt })}.${encode({})}`,
    refresh_token: `refresh-${userId}`,
    token_type: 'bearer',
    expires_in: expiresIn,
    expires_at: expiresAt,
    user: { id: userId, aud: 'authenticated', email: 'ada@example.com', user_metadata: {} },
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
  const reply = await handle(input, init);
  const { pathname } = new URL(String(input));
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
    return json(200, callFunction(url.pathname.split('/').pop()!, body, userOf(init)));
  }
  throw new Error(`Sahte sunucu bu isteği tanımıyor: ${path}`);
};
