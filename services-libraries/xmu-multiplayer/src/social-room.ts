import {
  boardNames,
  chatInterval,
  chatLimit,
  historyLimit,
  waveInterval,
  cleanChat,
  cleanName,
  maxVisible,
  worldChatThreshold,
  pageSize,
  tag,
  validList,
  validMotion,
  waterCentre,
  type Invitation,
  type SceneShot,
  type Up,
} from "./social-protocol";
import { Guest, Street } from "./social-presence";
import { Guard } from "./social-pressure";
import type { SocialStore } from "./social-store";

type Gathering = {
  host: Guest;
  site: string;
  by: number;
  token: string;
  offered: Set<Guest>;
  guests: Set<Guest>;
  shot?: SceneShot;
};
export const roomLimit = 600;

export class Campus {
  readonly street: Street;
  private events = new Map<string, Gathering>();
  private membership = new Map<Guest, Gathering>();
  private nextTotal = 0;
  private lastRate = 5;
  private lastTotal = -1;
  private nextPrune = 0;
  private pauseDeadline = 0;
  constructor(
    readonly db: SocialStore,
    readonly guard = new Guard(),
    private population?: () => number,
    private allowCharacter?: (id: string, skin: number) => boolean,
    allowWorldChat = false,
  ) {
    this.street = new Street(allowWorldChat);
  }
  private get users() {
    return this.population?.() ?? this.active.size;
  }
  get active() {
    return this.street.players;
  }
  // Keep headroom for TLS and the rest of the VM even before a busy second
  // has been observed. The CPU guard can always lower either ceiling.
  get hz() {
    const users = this.users;
    return Math.min(this.guard.hz, users >= 300 ? 2 : users >= 100 ? 3 : 5);
  }
  arrive(g: Guest, now: number, play = false): Guest | undefined {
    if (!this.guard.admit || this.users >= roomLimit) {
      g.close(4013, "Busy");
      return;
    }
    const current = this.active.get(g.id);
    if (current && !play) {
      g.close(4002, "Another tab is playing");
      return;
    }
    const marks = this.db.sites ? this.db.marks(g.id) : [];
    if (!this.active.size) this.pauseDeadline = 0;
    if (!current) this.street.add(g);
    const hello = JSON.stringify({
      type: "hello",
      privateChat: true,
      me: current?.me ?? g.me,
      marks,
      count: this.active.size,
      hz: this.hz,
      now,
    });
    if (!g.output(hello)) {
      if (!current) this.leave(g);
      g.close(4013, "Slow connection");
      return;
    }
    // Only an admitted connection can refresh the active seat from persistent marks.
    const admitted = current ?? g;
    admitted.paddleStamp = marks.some((mark) => mark.site === waterCentre);
    if (!current) return g;
    // Keep the same slot, pose, visibility, invitations and rate limits.
    // Only the new receiver needs a fresh baseline for movement deltas.
    const close = current.close;
    current.foreground++;
    current.output = g.output;
    current.close = g.close;
    current.delivered = [];
    this.street.chatMode(current);
    this.street.refresh(current);
    close(4002, "Playing in another tab");
    return current;
  }
  leave(g: Guest) {
    this.street.remove(g);
    const event = this.membership.get(g);
    if (event) this.depart(g, event);
  }
  private near(g: Guest, k: string) {
    return !!(g.pose && this.db.sites?.near(k, g.pose));
  }
  private report(g: Guest, k: string, now: number) {
    const data = this.db.report(k, now);
    let here = 0;
    for (const person of this.active.values()) if (this.near(person, k)) here++;
    g.tell({ type: "stats", report: { ...data, here } });
  }
  private offer(e: Gathering) {
    const invite: Invitation = {
      token: e.token,
      site: e.site,
      by: e.by,
      host: tag(e.host.me),
      people: [...e.guests].map((g) => tag(g.me)),
    };
    for (const g of e.offered) g.tell({ type: "offer", invite });
  }
  private end(e: Gathering, text: string) {
    this.events.delete(e.token);
    for (const g of e.offered) {
      this.membership.delete(g);
      g.tell({ type: "end", token: e.token, text });
    }
  }
  private depart(g: Guest, e: Gathering) {
    if (g === e.host || (e.shot && e.guests.has(g))) return this.end(e, "合影已取消");
    this.membership.delete(g);
    e.guests.delete(g);
    e.offered.delete(g);
    g.tell({ type: "end", token: e.token, text: "已离开合影" });
    if (e.offered.size === 1) this.end(e, "暂时没有同行者");
    else if (!e.shot) this.offer(e);
  }
  private invite(g: Guest, k: string, now: number) {
    if (this.membership.has(g)) return g.note("已有合影邀请");
    if (now - g.lastInvite < 20000) return g.note("稍后再邀请吧");
    const offered = new Set([g]);
    for (const other of this.street.pick(g)) {
      if (this.near(other, k) && !this.membership.has(other) && !other.hidden.has(g.id))
        offered.add(other);
    }
    if (offered.size < 2) return g.note("邀请好友也来到这里，一起留影");
    const event: Gathering = {
      host: g,
      site: k,
      by: now + 40000,
      token: crypto.randomUUID(),
      offered,
      guests: new Set([g]),
    };
    g.lastInvite = now;
    for (const person of offered) this.membership.set(person, event);
    this.events.set(event.token, event);
    this.offer(event);
  }
  private group(g: Guest, msg: Extract<Up, { token: string }>, now: number) {
    const e = this.membership.get(g);
    if (!e || e.token !== msg.token) return;
    if (msg.type === "decline" || msg.type === "cancel") return this.depart(g, e);
    if (e.shot || now >= e.by) return;
    if (!this.near(g, e.site)) return this.depart(g, e);
    if (msg.type === "join") {
      if (!e.guests.has(g)) {
        e.guests.add(g);
        this.offer(e);
      }
      return;
    }
    if (msg.type !== "shoot" || e.host !== g || e.guests.size < 2) return;
    for (const person of e.offered) {
      if (!e.guests.has(person)) {
        this.membership.delete(person);
        e.offered.delete(person);
        person.tell({ type: "end", token: e.token, text: "本次合影已开始" });
      }
    }
    if ([...e.guests].some((p) => !this.near(p, e.site))) return this.end(e, "有人已离开打卡点");
    e.by = now + 3000;
    const shot = (e.shot = {
      token: e.token,
      site: e.site,
      at: e.by,
      people: [...e.guests].map((p) => p.peer()),
    });
    for (const person of e.guests) person.tell({ type: "timer", shot });
  }
  private finish(e: Gathering, now: number) {
    const shot = e.shot;
    if (!shot) return this.end(e, "邀请已过期");
    const group = [...e.guests];
    if (group.some((p) => !this.near(p, e.site) || this.active.get(p.id) !== p))
      return this.end(e, "有人已离开打卡点");
    try {
      // Capture the accepted names together with the party in one transaction.
      const result = this.db.stamp(shot.people, e.site, now, e.token);
      group.forEach((g, i) => {
        const { mark } = result[i]!;
        if (mark.site === waterCentre) g.paddleStamp = true;
        g.tell({ type: "picture", shot, mark });
      });
    } catch {
      return this.end(e, "合影未能保存，请重试");
    }
    this.end(e, "");
  }
  private track(from: Guest, peer: Guest, id: string) {
    if (peer.inbox.size >= historyLimit) peer.inbox.delete(peer.inbox.keys().next().value!);
    peer.inbox.set(id, { from: new WeakRef(from), delivered: false });
  }
  private receipt(g: Guest, m: Extract<Up, { type: "receipt" }>) {
    if (!g.direct || !g.chat || !Array.isArray(m.ids) || m.ids.length > historyLimit) return;
    if (m.state !== "delivered" && !(m.state === "viewed" && g.chat === "open")) return;
    for (const id of m.ids) {
      const entry = g.inbox.get(id);
      const from = entry?.from.deref();
      if (
        !entry ||
        !from ||
        this.active.get(from.id) !== from ||
        !from.chat ||
        !from.direct ||
        g.hidden.has(from.id) ||
        from.hidden.has(g.id)
      )
        continue;
      // Exactly one transition per receipt, on the original recipient's connection only.
      if (entry.delivered !== (m.state === "viewed")) continue;
      if (entry.delivered) g.inbox.delete(id);
      else entry.delivered = true;
      from.tell({ type: "receipt", id, state: m.state });
    }
  }
  private chat(g: Guest, message: Extract<Up, { type: "chat" | "whisper" }>, now: number) {
    const reject = (text: string) => g.tell({ type: "chatError", text });
    // A HUD reply can be sent without opening the modal. Public sends still require it.
    if (!g.chat || (message.type === "chat" && g.chat !== "open")) return reject("请先开启聊天");
    if (now - g.lastChat < chatInterval) return reject("发得有点快，请稍后再发");
    const text = cleanChat(message.text);
    if (!text) return reject("请输入 1–" + chatLimit + " 个字");
    if (message.type === "whisper") {
      // Never down-convert a private draft to ordinary chat, including with old tabs.
      const peer = this.street.audience(g).find((p) => p.id === message.to);
      if (!g.direct || !peer?.direct) return reject("对方暂时无法私聊，消息未发送");
      const wave = message.wave === true;
      if (wave && now - g.lastWave < waveInterval) return reject("刚打过招呼，稍后再试");
      const id = crypto.randomUUID();
      const line = { type: "chat" as const, from: tag(g.me), text, at: now, id };
      const direct = { wave, peer: line.from };
      if (!peer.output(JSON.stringify({ ...line, direct })))
        return reject("对方连接不畅，消息未发送");
      g.lastChat = now;
      if (wave) g.lastWave = now;
      this.track(g, peer, id);
      g.tell({ ...line, sent: 1, direct: { ...direct, peer: tag(peer.me) } });
      return;
    }
    // Old clients never opt into the larger audience. Re-check the current
    // room at send time, even if a threshold change hasn't been flushed yet.
    const world = message.world === true;
    if (world && !this.street.worldOpen(g)) return reject("聊天范围已改变，请确认接收人后再发");
    const limit = world ? worldChatThreshold - 2 : maxVisible;
    if (!Array.isArray(message.to) || message.to.length > limit) return reject("请重新选择同伴");
    const selected = new Set(message.to);
    g.lastChat = now;
    // An audience change can remove a reader but must never add a new
    // recipient to a message already composed for a different group.
    const id = g.direct ? crypto.randomUUID() : undefined;
    const line = {
      type: "chat" as const,
      text,
      at: now,
      from: tag(g.me),
      id,
      world: world || undefined,
    };
    const wire = JSON.stringify(line);
    let sent = 0;
    const audience = world ? this.street.worldAudience(g) : this.street.audience(g);
    for (const p of audience) {
      if (!selected.has(p.id) || !p.output(wire)) continue;
      if (id && p.direct) this.track(g, p, id);
      sent++;
    }
    if (!sent) return reject("没有同伴收到，等对方上线后再试");
    g.tell({ ...line, sent });
  }
  message(g: Guest, body: string, now: number) {
    if (this.active.get(g.id) !== g || !this.guard.hz) return;
    if (now >= g.nextQuota) {
      g.actions = g.inputs = 0;
      g.nextQuota = now + 1000;
    }
    if (++g.inputs > 30) return g.close(4008, "Slow down");
    let m: Up;
    try {
      m = JSON.parse(body);
    } catch {
      return;
    }
    if (!m || typeof m !== "object" || typeof m.type !== "string") return;
    if (m.type === "foreground") {
      // An evicted socket has no guest. Acknowledge this view only on the
      // currently admitted connection, with no move, database or fan-out.
      if (Number.isSafeInteger(m.view) && m.view > 0) {
        g.foreground++;
        g.tell({ type: "foreground", view: m.view });
      }
      return;
    }
    if (m.type === "move") {
      const { pose } = m;
      if (!validMotion(pose, this.allowCharacter)) return;
      if (!this.allowCharacter && pose.character !== undefined) delete pose.character;
      // The five Hz client also sends one final position before an action.
      // A device-only stamp cannot equip a craft on a public profile.
      if (pose.paddle && !g.paddleStamp) delete pose.paddle;
      this.street.move(g, pose);
      return;
    }
    if (++g.actions > 12) return g.note("操作太快，请稍候");
    switch (m.type) {
      case "choose":
        if (validList(m.list)) {
          g.canPause = m.pause === true;
          g.world = m.world === true;
          this.street.chatMode(
            g,
            m.chat === "open" || m.chat === "ready" ? m.chat : undefined,
            m.direct === true,
          );
          g.choose(m.list);
          this.street.refresh(g);
        }
        break;
      case "receipt":
        return this.receipt(g, m);
      case "whisper":
      case "chat":
        return this.chat(g, m, now);
      case "list": {
        if (
          typeof m.q !== "string" ||
          m.q.length > 40 ||
          !Number.isSafeInteger(m.offset) ||
          m.offset < 0
        )
          return;
        const q = m.q.trim().toLowerCase();
        const people = [];
        let total = 0;
        for (const p of this.active.values()) {
          if (p === g) continue;
          if (q && !p.id.toLowerCase().includes(q) && !p.me.name.toLowerCase().includes(q))
            continue;
          if (total++ >= m.offset && people.length < pageSize) people.push(tag(p.me));
          if (!q && people.length === pageSize) break;
        }
        g.tell({
          type: "players",
          people,
          offset: m.offset,
          total: q ? total : this.active.size - 1,
          q: m.q,
        });
        break;
      }
      case "rename": {
        const name = cleanName(m.name);
        if (!name) return g.note("昵称限 1–14 个汉字、字母或数字，可加空格、·、_、-");
        if (this.membership.has(g)) return g.note("请在合影结束后再改名");
        if (now - g.lastName < 5000) return g.note("请稍后再改名");
        this.db.rename(g.id, name);
        g.lastName = now;
        g.me.name = name;
        g.encode();
        this.street.refresh(g);
        g.tell({ type: "name", me: g.me });
        break;
      }
      case "rank":
        if (this.db.sites && typeof m.board === "string" && Object.hasOwn(boardNames, m.board))
          g.tell({
            type: "ranking",
            board: m.board,
            rows: this.db.board(m.board, now, this.hz <= 2),
          });
        break;
      case "stamp":
      case "visit":
      case "invite":
      case "info": {
        if (typeof m.site !== "string" || !this.db.sites?.name(m.site)) return;
        if (m.type !== "info" && !this.near(g, m.site)) return g.note("靠近一点再试试");
        if (m.type === "visit") {
          if (now - (g.sightings.get(m.site) ?? -Infinity) >= 60000) {
            this.db.visit(g.id, m.site, now);
            g.sightings.set(m.site, now);
          }
          return;
        }
        if (m.type === "invite") return this.invite(g, m.site, now);
        if (m.type === "stamp") {
          const result = this.db.stamp([g.me], m.site, now)[0]!;
          if (result.mark.site === waterCentre) g.paddleStamp = true;
          // Travel and the floating stamp only need a receipt. The details
          // panel asks for stats itself when open, including after a mark.
          return g.tell({ type: "mark", ...result });
        }
        this.report(g, m.site, now);
        break;
      }
      case "join":
      case "decline":
      case "cancel":
      case "shoot":
        this.group(g, m, now);
        break;
    }
  }
  tick(now: number) {
    const hz = this.hz;
    if (!hz) {
      // A single busy second should not force the whole campus through TLS,
      // session lookup and another copy of every passport. Pause once, then
      // leave the sockets idle. Older clients still use staggered reconnects.
      if (!this.pauseDeadline) {
        this.pauseDeadline = now + 45000;
        this.lastRate = 0;
        for (const e of this.events.values()) this.end(e, "联机暂时休息");
        const frame = JSON.stringify({ type: "total", count: this.active.size, hz: 0 });
        for (const g of this.active.values()) {
          if (!g.canPause || !g.output(frame)) g.close(4013, "Cooling down");
        }
      } else if (now >= this.pauseDeadline) {
        this.pauseDeadline = Infinity;
        for (const g of this.active.values()) g.close(4013, "Cooling down");
      }
      return;
    }
    const resuming = this.lastRate === 0;
    this.pauseDeadline = 0;
    if (this.lastRate !== hz || (this.lastTotal !== this.active.size && now >= this.nextTotal)) {
      const frame = JSON.stringify({ type: "total", count: this.active.size, hz });
      for (const g of this.active.values()) {
        if (!g.output(frame) && resuming) g.close(4013, "Slow connection");
      }
      this.nextTotal = now + 800;
      this.lastRate = hz;
      this.lastTotal = this.active.size;
    }
    this.street.flush(now);
    for (const e of this.events.values()) if (now >= e.by) this.finish(e, now);
    if (this.db.sites && now >= this.nextPrune) {
      this.nextPrune = now + 60000;
      this.db.prune(now);
    }
  }
}
