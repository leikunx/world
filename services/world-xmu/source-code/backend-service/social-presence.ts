import {
  maxVisible,
  motion,
  tag,
  type Down,
  type Motion,
  type Peer,
  type Person,
  type Selected,
} from "./social-protocol";

export type Send = (frame: string) => boolean;
export class Guest {
  pose?: Motion;
  cell?: number;
  wire = "";
  revision = 0;
  neighbours: Guest[] = [];
  hidden = new Set<string>();
  pins: string[] = [];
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
    readonly output: Send,
    readonly close: (code: number, reason: string) => void,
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
const same = (a: Motion, b: Motion) =>
  a.x === b.x &&
  a.y === b.y &&
  a.z === b.z &&
  a.yaw === b.yaw &&
  a.speed === b.speed &&
  a.mode === b.mode &&
  a.avatar === b.avatar &&
  a.skin === b.skin &&
  a.electric === b.electric;

export class Street {
  readonly players = new Map<string, Guest>();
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
    g.neighbours = [];
    g.delivered = [];
    this.version++;
    this.pending = true;
  }
  add(g: Guest) {
    if (this.players.has(g.id)) return false;
    this.players.set(g.id, g);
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
    g.encode(
      !old ||
        old.mode !== pose.mode ||
        old.avatar !== pose.avatar ||
        old.skin !== pose.skin ||
        old.electric !== pose.electric,
    );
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
    const slots = maxVisible - picked.length;
    if (!slots || !g.pose) return picked;
    const { x, y, z } = g.pose;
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
  refresh(g: Guest) {
    g.nextPick = 0;
    this.pending = true;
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
  }
}
