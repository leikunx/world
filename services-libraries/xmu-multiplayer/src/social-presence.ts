import {
  maxVisible,
  worldChatThreshold,
  motion,
  tag,
  type Down,
  type ChatState,
  type Motion,
  type Peer,
  type Person,
  type Selected,
} from "./social-protocol";

export type Send = (frame: string) => boolean;
export class Guest {
  pose?: Motion;
  paddleStamp = false;
  cell?: number;
  seat = 0;
  // A same-player handover or return can supersede an unfinished join.
  foreground = 0;
  wire = "";
  revision = 0;
  neighbours: Guest[] = [];
  hidden = new Set<string>();
  pins: string[] = [];
  canPause = false;
  chat?: ChatState;
  direct = false;
  world = false;
  lastWave = -Infinity;
  // Pending receipts contain no text and never keep a disconnected guest alive.
  readonly inbox = new Map<string, { from: WeakRef<Guest>; delivered: boolean }>();
  audience?: string;
  lastChat = -Infinity;
  delivered: { who: Guest; revision: number; style: number }[] = [];
  style = 0;
  path = "";
  evaluated = 0;
  nextPick = 0;

  lastInvite = -Infinity;
  lastName = -Infinity;
  nextQuota = 0;
  actions = 0;
  inputs = 0;

  readonly sightings = new Map<string, number>();
  constructor(
    readonly me: Person,
    public output: Send,
    public close: (code: number, reason: string) => void,
  ) {}
  tell(frame: Down) {
    this.output(JSON.stringify(frame));
  }
  note(text: string) {
    this.tell({ type: "note", text });
  }
  get id() {
    return this.me.id;
  }
  peer(): Peer {
    return { ...tag(this.me), ...motion(this.pose!) };
  }
  encode(style = true) {
    if (!this.pose) return;
    if (style) this.style++;
    const { x, y, z, yaw, speed } = this.pose;
    this.path = "," + x + "," + y + "," + z + "," + yaw + "," + speed + "]";
    this.wire = "";
    this.revision++;
  }
  full() {
    return (this.wire ||= JSON.stringify(this.peer()));
  }
  choose(list: Selected) {
    this.hidden = new Set(list.hidden);
    this.pins = [...new Set(list.inviter ? [list.inviter, ...list.pins] : list.pins)].filter(
      (id) => id !== this.id && !this.hidden.has(id),
    );
    this.nextPick = 0;
  }
}
const tile = (v: number) => Math.floor(v / 100);
const address = (x: number, z: number) => x * 1024 + z;
const sameAppearance = (a: Motion, b: Motion) =>
  a.mode === b.mode &&
  a.paddle === b.paddle &&
  a.avatar === b.avatar &&
  a.character === b.character &&
  a.skin === b.skin &&
  a.electric === b.electric &&
  a.edition === b.edition;
const same = (a: Motion, b: Motion) =>
  a.x === b.x &&
  a.y === b.y &&
  a.z === b.z &&
  a.yaw === b.yaw &&
  a.speed === b.speed &&
  sameAppearance(a, b);

export class Street {
  constructor(private readonly allowWorldChat = false) {}
  readonly players = new Map<string, Guest>();
  private seats?: Guest[];
  private watching = new Set<Guest>();
  private audienceChanged = false;
  private buckets = new Map<number, Set<Guest>>();
  private picks = 0;
  private pending = false;
  private version = 1;
  private unplace(g: Guest) {
    if (g.cell === undefined) return;
    const bucket = this.buckets.get(g.cell);
    bucket?.delete(g);
    if (!bucket?.size) this.buckets.delete(g.cell);
    g.cell = undefined;
  }
  remove(g: Guest) {
    if (this.players.get(g.id) !== g) return;
    this.unplace(g);
    this.players.delete(g.id);
    this.seats = undefined;
    this.watching.delete(g);
    this.audienceChanged = true;
    g.inbox.clear();
    g.neighbours = [];
    g.delivered = [];
    this.version++;
    this.pending = true;
  }
  add(g: Guest) {
    if (this.players.has(g.id)) return false;
    this.players.set(g.id, g);
    this.seats = undefined;
    this.audienceChanged = this.pending = true;
    return true;
  }
  move(g: Guest, pose: Motion) {
    const old = g.pose;
    if (old && same(old, pose)) return;
    const k = address(tile(pose.x), tile(pose.z));
    if (k !== g.cell) {
      this.unplace(g);
      if (!this.buckets.has(k)) this.buckets.set(k, new Set());
      this.buckets.get(k)!.add(g);
      g.cell = k;
      g.nextPick = 0;
    }
    g.pose = motion(pose);
    g.encode(!old || !sameAppearance(old, pose));
    this.version++;
    this.pending = true;
  }
  pick(g: Guest) {
    const picked: Guest[] = [];
    for (const id of g.pins) {
      const who = this.players.get(id);
      if (who?.pose) picked.push(who);
      if (picked.length === maxVisible) return picked;
    }
    if (!g.pose) return picked;
    const { x, y, z } = g.pose;
    // At a shared spawn point, insertion order would show everyone the same
    // ten avatars, leaving later arrivals unable to chat with anyone. Give
    // coincident players symmetric neighbours in a ring before breaking any
    // remaining ties by distance. Rebuild the order only on joins and leaves.
    if (this.players.size > maxVisible) {
      if (!this.seats) {
        this.seats = Array.from(this.players.values());
        this.seats.forEach((p, i) => (p.seat = i));
      }
      const seats = this.seats;
      for (let i = 1; i <= maxVisible / 2; i++) {
        for (const offset of [i, -i]) {
          const other = seats[(g.seat + offset + seats.length) % seats.length]!;
          const p = other.pose;
          if (p?.x !== x || p.y !== y || p.z !== z) continue;
          if (g.hidden.has(other.id) || picked.includes(other)) continue;
          picked.push(other);
          if (picked.length === maxVisible) return picked;
        }
      }
    }
    const slots = maxVisible - picked.length;
    // Keep a bounded top ten, even when hundreds arrive at the gate together.
    const distance: number[] = [];
    const nearest: Guest[] = [];
    for (let i = tile(x - 180); i <= tile(x + 180); i++)
      for (let j = tile(z - 180); j <= tile(z + 180); j++) {
        const group = this.buckets.get(address(i, j));
        if (!group) continue;
        for (const other of group) {
          if (g === other || g.hidden.has(other.id) || picked.includes(other)) continue;
          const p = other.pose!;
          const d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2;
          if (d > 180 ** 2 || d >= (distance[slots - 1] ?? Infinity)) continue;
          let n = nearest.length;
          while (n > 0 && d < distance[n - 1]!) n--;
          nearest.splice(n, 0, other);
          distance.splice(n, 0, d);
          if (nearest.length > slots) {
            nearest.pop();
            distance.pop();
          }
        }
      }
    return picked.concat(nearest);
  }
  chatMode(g: Guest, mode?: ChatState, direct = false) {
    if (mode === g.chat && mode !== "open" && direct === g.direct) return;
    g.direct = direct;
    if (!mode || !direct) g.inbox.clear();
    g.chat = mode;
    g.audience = undefined;
    if (mode === "open") this.watching.add(g);
    else this.watching.delete(g);
    this.audienceChanged = this.pending = true;
  }
  // This remains the only list for whispers, waves and nearby messages.
  audience(g: Guest) {
    const recipients: Guest[] = [];
    if (!g.chat) return recipients;
    for (const { who } of g.delivered) {
      if (
        who.chat &&
        this.players.get(who.id) === who &&
        !g.hidden.has(who.id) &&
        !who.hidden.has(g.id) &&
        who.delivered.some((slot) => slot.who === g)
      )
        recipients.push(who);
    }
    return recipients;
  }
  // Count this room's active players, including the writer and muted readers.
  // Never use the VM-wide population used by the CPU guard for this decision.
  worldOpen(g: Guest) {
    return this.allowWorldChat && g.world && this.players.size < worldChatThreshold;
  }
  worldAudience(g: Guest) {
    const recipients: Guest[] = [];
    if (!g.chat || !this.worldOpen(g)) return recipients;
    for (const p of this.players.values()) {
      if (p !== g && p.chat && !g.hidden.has(p.id) && !p.hidden.has(g.id)) recipients.push(p);
    }
    return recipients;
  }
  refresh(g: Guest) {
    g.nextPick = 0;
    // A remote player can hide the writer without changing any actor slots.
    this.audienceChanged = this.pending = true;
  }
  // Pose bytes are encoded once by the sender. A recipient gets at most one
  // frame per tick, never one packet per visible player.
  flush(now: number) {
    if (!this.pending && this.picks > now) return;
    this.pending = false;
    this.picks = Infinity;
    for (const g of this.players.values()) {
      if (!g.pose) continue;
      if (g.nextPick <= now && (g.evaluated !== this.version || g.nextPick === 0)) {
        const found = this.pick(g);
        // Distance changes should not reorder stable slots. Retain the relative
        // order of returning guests so identical groups need no new snapshot.
        const kept = g.neighbours.filter((p) => found.includes(p));
        g.neighbours = kept.concat(found.filter((p) => !kept.includes(p)));
        g.evaluated = this.version;
        // Spread nearest-neighbour scans over several ticks in a crowd.
        // Explicit changes to the selected list bypass this delay.
        const delay = this.players.size >= 300 ? 1600 : 900;
        g.nextPick = now + delay + (parseInt(g.id.slice(-2), 16) % 8) * 125;
      }
      if (g.evaluated !== this.version) this.picks = Math.min(this.picks, g.nextPick);
      let snapshot = g.neighbours.length !== g.delivered.length;
      let changes = "";
      for (let i = 0; i < g.neighbours.length; i++) {
        const other = g.neighbours[i]!;
        if (this.players.get(other.id) !== other) {
          g.nextPick = 0;
          this.pending = true;
          snapshot = true;
          continue;
        }
        const old = g.delivered[i];
        if (!old || old.who !== other || old.style !== other.style) snapshot = true;
        else if (!snapshot && old.revision !== other.revision)
          changes += (changes ? "," : "") + "[" + i + other.path;
      }
      if (snapshot) {
        if (g.nextPick === 0)
          g.neighbours = g.neighbours.filter((p) => this.players.get(p.id) === p);
        const body = g.neighbours.map((p) => p.full()).join(",");
        if (g.output('{"type":"peers","actors":[' + body + "]}")) {
          this.audienceChanged = true;
          g.delivered = g.neighbours.map((who) => ({
            who,
            revision: who.revision,
            style: who.style,
          }));
        } else this.pending = true;
      } else if (changes) {
        if (g.output('{"type":"steps","updates":[' + changes + "]}")) {
          for (const sent of g.delivered) sent.revision = sent.who.revision;
        } else this.pending = true;
      }
    }
    if (this.audienceChanged) {
      this.audienceChanged = false;
      for (const g of this.watching) {
        const nearby = this.audience(g);
        const world = this.worldOpen(g) || undefined;
        const ids = (world ? this.worldAudience(g) : nearby).map((p) => p.id);
        const direct = g.direct ? nearby.filter((p) => p.direct).map((p) => p.id) : undefined;
        const key = (world ? "w" : "n") + ids.join(",") + "/" + (direct?.join(",") ?? "");
        if (key === g.audience) continue;
        if (g.output(JSON.stringify({ type: "audience", ids, direct, world }))) g.audience = key;
        else this.pending = this.audienceChanged = true;
      }
    }
  }
}
