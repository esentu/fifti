/**
 * Testler için sahte canlı bağlantı sunucusu. Gerçek realtime-js çalışır, yalnızca WebSocket taklit
 * edilir. `jest.setup.js` bunu WebSocket yerine koyar.
 */
type Message = [joinRef: string | null, ref: string | null, topic: string, event: string, body: any];

export const live = {
  online: true,
  sockets: [] as FakeSocket[],
  /** Açık bağlantılardaki kanallar */
  topics: () => live.sockets.flatMap(({ joined }) => [...joined.keys()]),
  /** Kanallara katılan her isteğin oturum belgesi */
  tokens: [] as string[],
  announce(userIds: string[], event: 'tasks_changed' | 'expenses_changed' | 'household_changed') {
    for (const id of userIds) {
      const topic = `realtime:user:${id}`;
      for (const socket of live.sockets.filter(({ joined }) => joined.has(topic))) {
        socket.receive([null, null, topic, 'broadcast', { type: 'broadcast', event, payload: {} }]);
      }
    }
  },
  /** Sunucu kanalı kapatır, bağlantı açık kalır (ör. oturum belgesinin süresi doldu). */
  closeChannels() {
    for (const socket of live.sockets) {
      for (const [topic, joinRef] of socket.joined) {
        socket.joined.delete(topic);
        socket.receive([joinRef, null, topic, 'phx_close', {}]);
      }
    }
  },
  /** Bağlantı kopar; `online` açılana kadar yenisi kurulamaz. */
  drop() {
    live.online = false;
    [...live.sockets].forEach((socket) => socket.end(1006));
  },
  reset() {
    live.online = true;
    live.sockets.length = 0;
    live.tokens.length = 0;
  },
};

export class FakeSocket {
  readyState = 0;
  bufferedAmount = 0;
  binaryType = 'arraybuffer';
  onopen?: (event: object) => void;
  onclose?: (event: object) => void;
  onerror?: (event: object) => void;
  onmessage?: (event: { data: string }) => void;
  joined = new Map<string, string | null>();

  constructor() {
    void Promise.resolve().then(() => {
      if (this.readyState !== 0) return;
      if (!live.online) return this.end(1006);
      this.readyState = 1;
      live.sockets.push(this);
      this.onopen?.({});
    });
  }

  receive(message: Message) {
    void Promise.resolve().then(() => {
      if (this.readyState === 1) this.onmessage?.({ data: JSON.stringify(message) });
    });
  }

  send(data: string) {
    const [joinRef, ref, topic, event, body] = JSON.parse(data) as Message;
    const reply = () =>
      this.receive([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: {} }]);
    if (event === 'phx_join') {
      // Kişinin kanalı özeldir; açık kanala katılana haber gitmez.
      if (!body.config?.private) {
        this.receive([joinRef, ref, topic, 'phx_reply', { status: 'error', response: {} }]);
        return;
      }
      live.tokens.push(body.access_token);
      this.joined.set(topic, joinRef);
      reply();
      const ready = { extension: 'system', status: 'ok', message: '', channel: topic };
      this.receive([joinRef, null, topic, 'system', ready]);
      return;
    }
    if (event === 'phx_leave') this.joined.delete(topic);
    reply();
  }

  /** Gerçek bağlantı gibi hemen kapanmaz. */
  close(code = 1000) {
    if (this.readyState > 1) return;
    this.readyState = 2;
    setTimeout(() => this.end(code), 100);
  }

  end(code: number) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    live.sockets = live.sockets.filter((socket) => socket !== this);
    this.onclose?.({ code });
  }
}
