import {
  livePath,
  historyLimit,
  publicId,
  maxVisible,
  type ChatLine,
  type Down,
  type Motion,
  type Peer,
  type Person,
  type Up,
} from "./social-protocol";
export function priorities(me: string, inviter: string, pins: Person[], hidden: Person[]) {
  const hide = hidden.map((p) => p.id);
  const ordered = pins.map((p) => p.id);
  return {
    inviter:
      publicId.test(inviter) && inviter !== me && !hide.includes(inviter) ? inviter : undefined,
    pins: [...new Set(ordered)]
      .filter((id) => publicId.test(id) && id !== me && !hide.includes(id))
      .slice(0, maxVisible),
    hidden: hide,
  };
}
function restore(people: Person[], limit: number) {
  return Array.isArray(people)
    ? people.filter((p) => p && publicId.test(p.id) && typeof p.name === "string").slice(0, limit)
    : [];
}
export type Signal = Down | { type: "status" };
type Play = { resume(current: () => boolean): Promise<void>; pause(): void };
export class CampusLink {
  me?: Person;
  friends: Person[] = [];
  hidden: Person[] = [];
  peers: Peer[] = [];
  readonly messages: ChatLine[] = [];
  audience: string[] = [];
  world = false;
  audienceReady = false;
  readonly unreadLines = new Set<ChatLine>();
  get unread() {
    return this.unreadLines.size;
  }
  private resetMessages() {
    this.messages.length = 0;
    this.unreadLines.clear();
  }
  muted = false;
  direct = false;
  directPeers: string[] = [];
  chime = true;
  shareViews = false;
  private incoming = new Set<string>();
  private delivery?: number;
  private viewable = new Set<string>();
  private chatting = false;
  count = 0;
  connected = false;
  enabled = true;
  inviter = "";
  status = "正在连接";
  private socket?: WebSocket;
  private joining = false;
  private held?: Peer[];
  private choicesChanged = false;
  private backoff = 1000;
  private nextMove = 0;
  private trailingMove?: number;
  private previous = "";
  private hz = 5;
  private skew = 0;
  private retry?: number;
  private round = 0;
  private gone = false;

  private preferences: string;
  private invitation: string;
  constructor(
    private change: (message: Signal) => void,
    campus: string,
    meet?: string | null,
    readonly enhancedChat = false,
    private profile?: string,
  ) {
    const suffix = profile ? "." + profile : "";
    this.preferences = campus + ".campus.v1" + suffix;
    this.invitation = campus + ".friend" + suffix;
    try {
      const data = JSON.parse(localStorage.getItem(this.preferences) ?? "{}");
      this.friends = restore(data.friends, maxVisible);
      this.hidden = restore(data.hidden, 100);
      this.me = restore([data.me], 1)[0];
      this.enabled = data.enabled !== false;
      this.muted = data.muted === true;
      this.chime = data.chime !== false;
      this.shareViews = data.shareViews === true;
    } catch {
      /* Private browsing still has in-memory preferences. */
    }
    const url = new URL(location.href);
    const id = (url.searchParams.get("meet") ?? meet)?.toUpperCase();
    try {
      if (id && publicId.test(id)) {
        this.inviter = id;
        sessionStorage.setItem(this.invitation, id);
        // Forget the URL parameter so a later removal survives reload.
        url.searchParams.delete("meet");
        history.replaceState(history.state, "", url);
      } else this.inviter = sessionStorage.getItem(this.invitation) ?? "";
    } catch {
      this.inviter = id ?? "";
    }
    if (!publicId.test(this.inviter)) this.inviter = "";
  }
  // A failed join may still play locally. Do not change the shared
  // preferences, including the solo setting read on the next reload.
  private canStore = true;
  private store() {
    if (!this.canStore) return;
    try {
      localStorage.setItem(
        this.preferences,
        JSON.stringify({
          me: this.me,
          friends: this.friends,
          hidden: this.hidden,
          enabled: this.enabled,
          muted: this.muted,
          chime: this.chime,
          shareViews: this.shareViews,
        }),
      );
      sessionStorage.setItem(this.invitation, this.inviter);
    } catch {
      /* Optional storage. */
    }
  }
  get selected() {
    return priorities(this.me?.id ?? "", this.inviter, this.friends, this.hidden);
  }
  get paused() {
    return this.held !== undefined;
  }
  private syncChoices() {
    this.choicesChanged = !this.send({
      type: "choose",
      list: this.selected,
      pause: true,
      direct: this.direct || undefined,
      world: this.enhancedChat || undefined,
      chat: this.muted ? undefined : this.chatting ? "open" : "ready",
    });
  }
  chatPreference(key: "chime" | "shareViews", enabled: boolean) {
    this[key] = enabled;
    if (!this.shareViews) this.viewable.clear();
    this.store();
  }
  private clearReceipts() {
    clearTimeout(this.delivery);
    this.delivery = undefined;
    this.incoming.clear();
    this.viewable.clear();
    this.directPeers = [];
  }
  // Batch bursts from several people into a single small packet. Do not retain
  // or replay acknowledgements across a disconnect, mute or identity change.
  private delivered(id: string) {
    this.incoming.add(id);
    if (this.shareViews) this.viewable.add(id);
    this.delivery ??= window.setTimeout(() => {
      this.delivery = undefined;
      // A world burst can exceed the server's 40-entry receipt window.
      // Only the last history window is still tracked and fits in a frame.
      const ids = [...this.incoming].slice(-historyLimit);
      this.incoming.clear();
      if (ids.length && !document.hidden && !this.muted)
        this.send({ type: "receipt", state: "delivered", ids });
    }, 120);
  }
  viewed(visible: string[]) {
    if (!this.chatting || !this.shareViews || this.muted || document.hidden || !document.hasFocus())
      return;
    const ids = visible.filter((id) => this.viewable.has(id) && !this.incoming.has(id));
    if (ids.length && this.send({ type: "receipt", state: "viewed", ids }))
      for (const id of ids) this.viewable.delete(id);
  }
  chatWindow(open: boolean) {
    this.directPeers = [];
    this.chatting = open;
    if (!this.enhancedChat) this.unreadLines.clear();
    this.audience = [];
    this.audienceReady = false;
    this.syncChoices();
  }
  mute() {
    this.muted = !this.muted;
    this.clearReceipts();
    this.audience = [];
    this.audienceReady = false;
    this.store();
    this.syncChoices();
  }
  get time() {
    return Date.now() + this.skew;
  }
  get url() {
    const u = new URL("/", location.origin);
    if (this.me) u.searchParams.set("meet", this.me.id);
    return u.href;
  }
  private watch = (state: string) => {
    this.status = state;
    this.change({ type: "status" });
  };
  private initialName?: string;
  private inactive = false;
  private background?: number;
  private show?: () => void;
  private nextView = 0;
  private awaitingView = 0;
  private confirmView(socket: WebSocket) {
    if (this.awaitingView && socket === this.socket && socket.readyState === WebSocket.OPEN) {
      const message: Up = { type: "foreground", view: this.awaitingView };
      socket.send(JSON.stringify(message));
    }
  }
  private pausePage() {
    this.inactive = !!this.play;
    this.canStore = !this.inactive;
    this.disconnect();
    this.watch("另一页在线");
    this.play?.pause();
  }
  private play?: Play;
  start(initialName?: string, play?: Play) {
    this.initialName = initialName;
    this.play = play;
    this.canStore = !play || !this.enabled;
    let activation: number | undefined;
    const refresh = (retry = false) => {
      if (this.gone || document.hidden || !navigator.onLine) {
        clearTimeout(activation);
        activation = undefined;
      }
      if (this.inactive) return;
      clearTimeout(this.background);
      if (this.gone || !navigator.onLine) this.disconnect();
      else if (document.hidden) {
        // The server can have accepted this socket before the browser has
        // delivered its hello. Closing on hide can leave the same player
        // with no connection. Keep this socket like an established one.
        if (play && this.socket)
          this.background = window.setTimeout(() => this.disconnect(), 30000);
        else this.disconnect();
      } else {
        this.show?.();
        this.show = undefined;
        this.reconnect(retry);
      }
    };
    const foreground = () => {
      if (
        !this.inactive ||
        document.hidden ||
        this.gone ||
        !navigator.onLine ||
        activation !== undefined
      )
        return;
      // A tab shown only while cycling through other tabs must not take the
      // seat and then disappear. Coalesce focus and visibility for an already
      // paused page only. First entry and a still-active socket do not wait.
      activation = window.setTimeout(() => {
        activation = undefined;
        if (!this.inactive || document.hidden || this.gone || !navigator.onLine) return;
        this.inactive = false;
        void this.reconnect();
      }, 100);
    };
    if (play) {
      window.addEventListener("focus", foreground);
      // Split-screen and embedded browsers can keep both windows visible.
      // A real input in the paused game is also a return to this page.
      const interact = (event: Event) => {
        if (event.isTrusted) foreground();
      };
      window.addEventListener("pointerdown", interact, true);
      window.addEventListener("keydown", interact, true);
    }
    document.addEventListener("visibilitychange", () => {
      this.awaitingView = 0;
      if (play && this.socket && !document.hidden && !this.gone && navigator.onLine) {
        // A close event may still be queued even though the browser already
        // knows this connection has ended. Invalidate its handlers now.
        if (this.socket.readyState >= WebSocket.CLOSING) this.pausePage();
        else {
          // Only the admitted connection can acknowledge this particular
          // return. Its replacement may already have happened on the server.
          this.awaitingView = ++this.nextView;
          this.confirmView(this.socket);
        }
      }
      foreground();
      refresh();
    });
    window.addEventListener("offline", () => refresh());
    window.addEventListener("online", () => refresh(!!play));
    window.addEventListener("pagehide", () => {
      this.gone = true;
      refresh();
    });
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) {
        this.gone = false;
        foreground();
        refresh();
      }
    });
    refresh();
  }
  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.resetMessages();
    }
    this.store();
    if (this.enabled) this.reconnect();
    else this.disconnect();
  }
  disconnect() {
    clearTimeout(this.background);
    this.clearReceipts();
    this.cancelMove();
    this.round++;
    this.awaitingView = 0;
    this.show?.();
    this.show = undefined;
    this.joining = false;
    clearTimeout(this.retry);
    this.socket?.close(1000);
    this.socket = undefined;
    this.held = undefined;
    this.audience = [];
    this.audienceReady = false;
    this.connected = false;
    this.peers = [];
    this.count = 0;
    this.previous = "";
    this.watch(this.enabled ? "暂时离线" : "单人漫游");
  }
  private again(ticket: number, wait = 0) {
    if (ticket !== this.round) return;
    this.disconnect();
    this.watch(wait ? "联机休息中" : "正在重连");
    this.retry = window.setTimeout(
      () => this.reconnect(true),
      // Do not reconnect hundreds of tabs within the same second after shedding.
      Math.max(wait, this.backoff) + Math.random() * (wait ? 12000 : Math.min(this.backoff, 8000)),
    );
    this.backoff = Math.min(this.backoff * 2, 30000);
  }
  async reconnect(retry = false) {
    if (this.inactive) return;
    if (!this.enabled || this.gone || document.hidden || !navigator.onLine) {
      this.disconnect();
      return;
    }
    if (this.joining || this.socket) return;
    clearTimeout(this.retry);
    this.joining = true;
    const ticket = ++this.round;
    try {
      const url = new URL(livePath, location.origin);
      const endpoint = (path: string) => {
        const target = new URL(path, url);
        if (this.profile) target.searchParams.set("profile", this.profile);
        return target;
      };
      const join = () =>
        fetch(endpoint("session"), {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          // The cookie travels in the headers. The socket sends our profile in
          // hello, so the session need not queue another body behind map assets.
          headers: {
            Prefer: "return=minimal",
            ...(this.initialName && { "Content-Type": "application/json" }),
          },
          body: this.initialName ? JSON.stringify({ name: this.initialName }) : undefined,
          priority: "high",
          signal: AbortSignal.timeout(20000),
        });
      // Serialize creation of a new browser profile on simultaneous first visits.
      const session =
        this.play && !this.profile && !this.me && navigator.locks
          ? await navigator.locks.request(this.preferences, join)
          : await join();
      // Older releases send JSON. Drain it without delaying the upgrade or
      // retrying a successful session if only that unused body times out.
      if (session.body) void session.arrayBuffer().catch(() => {});
      if (ticket !== this.round) return;
      this.joining = false;
      if (this.play && document.hidden) return;
      if (!session.ok) {
        if (this.profile && session.status === 401) return this.watch("登录已过期，请重新登录");
        const seconds = Number(session.headers.get("Retry-After"));
        const wait = seconds >= 8 && seconds <= 30 ? seconds * 1000 : 30000;
        return this.again(ticket, session.status === 503 ? wait : 0);
      }
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      const live = endpoint("live");
      if (this.play && retry) live.searchParams.set("retry", "1");
      const view = session.headers.get("X-Campus-View");
      if (this.play && view !== null) live.searchParams.set("view", view);
      const socket = (this.socket = new WebSocket(live));
      this.retry = window.setTimeout(() => this.again(ticket), 12000);
      socket.onopen = () => this.confirmView(socket);
      socket.onmessage = async ({ data }) => {
        if (ticket !== this.round) return;
        const msg: Down = JSON.parse(data);
        switch (msg.type) {
          case "foreground":
            if (msg.view === this.awaitingView) this.awaitingView = 0;
            return;
          case "hello":
            this.world = false;
            this.initialName = undefined;
            clearTimeout(this.retry);
            if (this.play) {
              // A background handshake may hold the seat, never start play
              // or restore an old snapshot behind the foreground player's back.
              while (document.hidden && ticket === this.round)
                await new Promise<void>((shown) => {
                  this.show = shown;
                });
              if (ticket !== this.round) return;
              await this.play.resume(() => ticket === this.round);
              if (ticket !== this.round) return;
            }
            this.canStore = true;
            this.connected = true;
            this.status = "在线";
            this.count = msg.count;
            this.hz = msg.hz;
            this.backoff = 1000;
            this.skew = msg.now - Date.now();
            if (this.me && this.me.id !== msg.me.id) this.resetMessages();
            this.me = msg.me;
            this.direct = this.enhancedChat && msg.privateChat === true;
            if (this.inviter === this.me.id) this.inviter = "";
            this.store();
            this.syncChoices();
            this.nextMove = 0;
            break;
          case "total":
            this.count = msg.count;
            this.hz = msg.hz;
            if (!this.hz && !this.paused) {
              // Keep rigs in place, visibly paused. Restore the original
              // ordered slot table before the first movement delta.
              this.cancelMove();
              this.clearReceipts();
              this.held = this.peers;
              this.peers = this.peers.map((peer) => ({ ...peer, speed: 0 }));
              this.audience = [];
              this.audienceReady = false;
              this.connected = false;
              return this.watch("联机暂停，稍后自动恢复");
            }
            if (this.hz && this.held) {
              this.peers = this.held;
              this.held = undefined;
              this.connected = true;
              this.nextMove = performance.now() + Math.random() * 500;
              // An open request can cross the pause notification in flight.
              // Confirm the current recipients before re-enabling Send.
              if (this.choicesChanged || this.chatting) this.syncChoices();
              this.watch("在线");
              return this.change({ type: "peers", actors: this.peers });
            }
            break;
          case "audience":
            if (this.chatting && !this.muted) {
              this.world = msg.world === true;
              this.directPeers = msg.direct ?? [];
              this.audience = msg.ids;
              this.audienceReady = true;
            }
            break;
          case "chat":
            if (this.muted || this.hidden.some((p) => p.id === msg.from.id)) return;
            this.messages.push(msg);
            if (this.messages.length > historyLimit) {
              const old = this.messages.shift()!;
              this.unreadLines.delete(old);
              if (old.id) this.viewable.delete(old.id);
            }
            if (!msg.sent) {
              if (msg.id && this.direct) this.delivered(msg.id);
              if (!this.chatting || this.enhancedChat) this.unreadLines.add(msg);
            }
            break;
          case "receipt": {
            const sent = this.messages.find((line) => line.sent && line.id === msg.id);
            if (!sent?.sent) return;
            sent[msg.state] = Math.min(sent.sent, (sent[msg.state] ?? 0) + 1);
            break;
          }
          case "name":
            this.me = msg.me;
            this.store();
            break;
          case "peers":
            this.peers = msg.actors;
            break;
          case "steps":
            for (const [slot, x, y, z, yaw, speed] of msg.updates) {
              const p = this.peers[slot];
              if (p) this.peers[slot] = { ...p, x, y, z, yaw, speed };
            }
            break;
        }
        this.change(msg);
      };
      socket.onclose = (e) => {
        if (ticket !== this.round) return;
        if (e.code === 4002) {
          const returning = this.awaitingView && !document.hidden && document.hasFocus();
          this.pausePage();
          if (returning) {
            this.inactive = false;
            void this.reconnect();
          }
          return;
        }
        this.again(ticket, e.code === 4013 ? 30000 : 0);
      };
    } catch {
      this.again(ticket);
    }
  }
  send(msg: Up) {
    const ws = this.socket;
    if (!this.connected || ws?.readyState !== 1 || ws.bufferedAmount > 16384) return false;
    ws.send(JSON.stringify(msg));
    return true;
  }
  cancelMove() {
    clearTimeout(this.trailingMove);
    this.trailingMove = undefined;
  }
  moveWhenDue(sample: () => Motion, now: number, force = false) {
    if (!this.connected || !this.hz || document.hidden) return;
    // An event-driven scene may sleep between updates, including just after
    // the user lets go of a key. Sample the final pose once at the deadline.
    if (!force && now < this.nextMove) {
      this.trailingMove ??= window.setTimeout(
        () => {
          this.trailingMove = undefined;
          this.moveWhenDue(sample, performance.now());
        },
        Math.ceil(this.nextMove - now),
      );
      return;
    }
    this.cancelMove();
    this.nextMove = now + 1000 / this.hz;
    const pose = sample(),
      key = JSON.stringify(pose);
    if (key !== this.previous && this.send({ type: "move", pose })) this.previous = key;
  }
  choose(p: Person, action: "pin" | "remove" | "hide" | "show") {
    const drop = (list: Person[]) => list.filter((a) => a.id !== p.id);
    const list = drop(this.friends);
    if (action === "pin") {
      if (list.length === maxVisible) return "已固定 10 人，请先取消一位";
      list.push({ id: p.id, name: p.name });
    }
    if (action !== "show") this.friends = list;
    if (p.id === this.inviter) this.inviter = "";
    this.hidden = drop(this.hidden);
    if (action === "hide") {
      this.hidden = [{ id: p.id, name: p.name }, ...this.hidden].slice(0, 100);
      for (const line of this.messages) {
        if (line.from.id !== p.id) continue;
        this.unreadLines.delete(line);
        if (line.id) {
          this.incoming.delete(line.id);
          this.viewable.delete(line.id);
        }
      }
      this.change({ type: "status" });
    }
    this.store();
    this.syncChoices();
  }
}
