/**
 * Testler için sahte Supabase sunucusu ve telefon deposu. Gerçek supabase-js çalışır, yalnızca ağ
 * ve güvenli depo taklit edilir; böylece kütüphanenin oturum davranışı da sınanır.
 */
type Account = { id: string; password: string; name: string; householdId: string | null };
type Failure = { status: number; body: object };

export const storage = new Map<string, string>();

export const server = {
  accounts: new Map<string, Account>(),
  requests: [] as { path: string; body: any }[],
  online: true,
  /** Oturumu sunucuda iptal edilen kişiler */
  revoked: [] as string[],
  /** Yolu bu metni içeren istekler verilen hatayı alır. */
  failures: new Map<string, Failure>(),
  /** Doluysa istekler bu söz tamamlanana kadar bekler. */
  gate: null as Promise<void> | null,

  reset() {
    storage.clear();
    this.accounts.clear();
    this.requests.length = 0;
    this.failures.clear();
    this.revoked.length = 0;
    this.online = true;
    this.gate = null;
  },
  addAccount(email: string, password: string, householdId: string | null = null) {
    const id = `user-${this.accounts.size + 1}`;
    this.accounts.set(email, { id, password, name: 'Ada', householdId });
    return id;
  },
  count(path: string) {
    return this.requests.filter((request) => request.path.includes(path)).length;
  },
};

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

export const fakeFetch = async (input: any, init: any = {}): Promise<Response> => {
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
    const token = new Headers(init.headers).get('Authorization')!.replace('Bearer ', '');
    server.revoked.push(JSON.parse(atob(token.split('.')[1])).sub);
    return json(204, null);
  }
  if (path.includes('/household_members')) {
    const id = url.searchParams.get('user_id')?.replace('eq.', '');
    const householdId = [...server.accounts.values()].find((a) => a.id === id)?.householdId;
    return json(200, householdId ? [{ household_id: householdId }] : []);
  }
  throw new Error(`Sahte sunucu bu isteği tanımıyor: ${path}`);
};
