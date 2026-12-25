import {
  livePath,
  publicId,
  maxVisible,
  type Down,
  type Motion,
  type Peer,
  type Person,
  type Up,
} from "../../../../backend-service/social-protocol";
import type { Game } from "./game";

const preferences = "siming.campus.v1";
const invitation = "siming.friend";
const round = (n: number) => Math.round(n * 100) / 100;
export function locationOf(g: Game): Motion {
  const { x, z, yaw } = g.subject;
  return {
    x: round(x),
    z: round(z),
    y: round(g.height),
    yaw: round(yaw),
    speed: round(g.speed),
    mode: g.driving
      ? "car"
      : g.biking
        ? "bike"
        : g.boating
          ? "boat"
          : g.falling
            ? "chute"
            : g.flying
              ? "flight"
              : "foot",
    electric: g.carModel === "electric",
    avatar: g.character,
    skin: g.character === "changfeng" ? g.rewardFinish || g.mechSkin : g.outfit,
  };
}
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
type Signal = Down | { type: "status" };
export class CampusLink {
  me?: Person;
  friends: Person[] = [];
  hidden: Person[] = [];
  peers: Peer[] = [];
  count = 0;
  connected = false;
  enabled = true;
  inviter = "";
  status = "正在连接";
  private socket?: WebSocket;
  private backoff = 1000;
  private nextMove = 0;
  private previous = "";
  private hz = 5;
  private skew = 0;
  private retry?: number;
  private round = 0;
  private gone = false;

  constructor(private change: (message: Signal) => void) {
    try {
      const data = JSON.parse(localStorage.getItem(preferences) ?? "{}");
      this.friends = restore(data.friends, maxVisible);
      this.hidden = restore(data.hidden, 100);
      this.me = restore([data.me], 1)[0];
      this.enabled = data.enabled !== false;
    } catch {
      /* Private browsing still has in-memory preferences. */
    }
    const url = new URL(location.href);
    const id = url.searchParams.get("meet")?.toUpperCase();
    try {
      if (id && publicId.test(id)) {
        this.inviter = id;
        sessionStorage.setItem(invitation, id);
        // Forget the URL parameter so a later removal survives reload.
        url.searchParams.delete("meet");
        history.replaceState(history.state, "", url);
      } else this.inviter = sessionStorage.getItem(invitation) ?? "";
    } catch {
      this.inviter = id ?? "";
    }
    if (!publicId.test(this.inviter)) this.inviter = "";
  }
  private store() {
    try {
      localStorage.setItem(
        preferences,
        JSON.stringify({
          me: this.me,
          friends: this.friends,
          hidden: this.hidden,
          enabled: this.enabled,
        }),
      );
      sessionStorage.setItem(invitation, this.inviter);
    } catch {
      /* Optional storage. */
    }
  }
  get selected() {
    return priorities(this.me?.id ?? "", this.inviter, this.friends, this.hidden);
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
  start() {
    const refresh = () => {
      if (this.gone || document.hidden || !navigator.onLine) this.disconnect();
      else this.reconnect();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("offline", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("pagehide", () => {
      this.gone = true;
      refresh();
    });
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) {
        this.gone = false;
        refresh();
      }
    });
    refresh();
  }
  toggle() {
    this.enabled = !this.enabled;
    this.store();
    if (this.enabled) this.reconnect();
    else this.disconnect();
  }
  disconnect() {
    this.round++;
    clearTimeout(this.retry);
    this.socket?.close(1000);
    this.socket = undefined;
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
      () => this.reconnect(),
      // Do not reconnect hundreds of tabs within the same second after shedding.
      Math.max(wait, this.backoff) + Math.random() * (wait ? 12000 : Math.min(this.backoff, 8000)),
    );
    this.backoff = Math.min(this.backoff * 2, 30000);
  }
  async reconnect() {
    if (!this.enabled || this.gone || document.hidden || !navigator.onLine) {
      this.disconnect();
      return;
    }
    clearTimeout(this.retry);
    if (this.socket) return;
    const ticket = ++this.round;
    try {
      const url = new URL(livePath, location.origin);
      const session = await fetch(new URL("session", url), {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (ticket !== this.round) return;
      if (!session.ok) return this.again(ticket, session.status === 503 ? 30000 : 0);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      const socket = (this.socket = new WebSocket(new URL("live", url)));
      this.retry = window.setTimeout(() => this.again(ticket), 12000);
      socket.onmessage = ({ data }) => {
        if (ticket !== this.round) return;
        const msg: Down = JSON.parse(data);
        switch (msg.type) {
          case "hello":
            clearTimeout(this.retry);
            this.connected = true;
            this.status = "在线";
            this.count = msg.count;
            this.hz = msg.hz;
            this.backoff = 1000;
            this.skew = msg.now - Date.now();
            this.me = msg.me;
            if (this.inviter === this.me.id) this.inviter = "";
            this.store();
            this.send({ type: "choose", list: this.selected });
            this.nextMove = 0;
            break;
          case "total":
            this.count = msg.count;
            this.hz = msg.hz;
            break;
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
          this.disconnect();
          this.watch("另一页在线");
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
  move(g: Game, now: number, force = false) {
    if (!this.connected || !this.hz || document.hidden || (!force && now < this.nextMove)) return;
    this.nextMove = now + 1000 / this.hz;
    const pose = locationOf(g),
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
    if (action === "hide") this.hidden = [{ id: p.id, name: p.name }, ...this.hidden].slice(0, 100);
    this.store();
    this.send({ type: "choose", list: this.selected });
  }
}
