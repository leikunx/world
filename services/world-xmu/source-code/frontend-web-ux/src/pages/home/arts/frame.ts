import { Campus } from "../campus";
import { artsDrum, artsPost } from "./finish";
import { walks, type Floor } from "../walk-surfaces";

import { base, frame, type Frame } from "./axes";
export * from "./axes";
export const stone = "#b4aea1",
  ivory = "#f0efe9",
  trim = "#d2d0c7",
  steel = "#515d62",
  timber = "#97684c",
  glass = "#547688";
export const slate = "#7c817f",
  brass = "#be985e",
  tile = "#dfdbcf";
export const floorID = (i: number) => (i + 2) as Floor;
export type Part =
  | "412 西院"
  | "413 台阶"
  | "414 广场"
  | "415 柱廊"
  | "416 海侧"
  | "417 A楼"
  | "418 斜桥"
  | "419 B楼"
  | "420 F楼"
  | "421 F303"
  | "422 C楼"
  | "423 D楼"
  | "424 E楼"
  | "425 小厅"
  | "426 音乐厅"
  | "427 咖啡厅"
  | "428 D天台"
  | "429 E平台"
  | "430 E屋顶";
export class Site {
  readonly floor;
  constructor(readonly c: Campus) {
    this.floor = walks(c);
    c.base = base;
    c.lot = "";
  }
  at(f: Frame, part?: Part) {
    this.c.place(f.x, f.z, f.yaw);
    if (part && this.c.scene.userData.artSection) this.c.scene.userData.artSection(part);
  }
  get axes() {
    return { x: this.c.ox, z: this.c.oz, yaw: this.c.axis };
  }
  // Box from lower to upper face. Width is local east/west, depth north/south.
  box(x: number, z: number, w: number, d: number, lo: number, hi: number, col = ivory, yaw = 0) {
    this.c.box(x, (lo + hi) / 2, z, w, hi - lo, d, col, yaw);
  }
  block(x: number, z: number, w: number, d: number, lo: number, hi: number, yaw = 0) {
    const p = this.axes;
    if (yaw !== 0) {
      this.at(frame(p, x, z, yaw));
      x = z = 0;
    }
    this.floor.wall(this.c, x, z, w, d, base + lo, base + hi);
    if (yaw !== 0) this.at(p);
  }
  wall(x: number, z: number, w: number, d: number, lo: number, hi: number, col = ivory, yaw = 0) {
    this.box(x, z, w, d, lo, hi, col, yaw);
    this.block(x, z, w, d, lo, hi, yaw);
  }
  column(x: number, z: number, r: number, lo: number, hi: number, col = ivory, solid = true) {
    this.c.add(r > 0.25 ? artsDrum : artsPost, x, (lo + hi) / 2, z, r, hi - lo, r, col);
    if (solid) this.block(x, z, 1.8 * r, 1.8 * r, lo, hi);
  }
  // Only mark exposed slabs for the flight/roof index.
  slab(
    l: number,
    r: number,
    a: number,
    b: number,
    y: number,
    f: Floor,
    col = tile,
    thick = 0.21,
    roof = false,
  ) {
    const x = (l + r) / 2,
      z = (a + b) / 2;
    this.c.rooftop = roof;
    this.box(x, z, r - l, b - a, y - thick, y, col);
    this.c.rooftop = false;
    this.floor.landing(this.c, x, z, r - l, b - a, base + y, f, false, roof);
  }
  roof(l: number, r: number, a: number, b: number, y: number, finish = "#bbbdb8") {
    this.c.rooftop = true;
    this.box((l + r) / 2, (a + b) / 2, r - l, b - a, y - 0.22, y, finish);
    this.c.rooftop = false;
  }
  zone(
    l: number,
    r: number,
    a: number,
    b: number,
    y: number,
    title: string,
    code?: string,
    openAir = false,
  ) {
    this.floor.room(this.c, l, r, a, b, y, title, { code, openAir });
  }
  label(
    text: string,
    x: number,
    z: number,
    y: number,
    w: number,
    h: number,
    yaw = 0,
    bg = "transparent",
    fg = "#303b40",
  ) {
    this.c.sign(text, x, y, z, w, h, bg, fg, yaw);
  }
  // Run a fence along local X. One continuous collision surface includes gaps
  // between the pickets. Masonry bases stay below the outside sight line.
  rail(l: number, r: number, z: number, y: number, up = 0.5) {
    if (r <= l) return;
    const x = (l + r) / 2,
      w = r - l;
    this.wall(x, z, w, 0.14, y, y + up, trim);
    this.block(x, z, w, 0.1, y + up, y + 1.18);
    for (const h of [0.72, 1.08]) if (h > up) this.box(x, z, w, 0.052, y + h, y + h + 0.047, steel);
    const n = Math.ceil(w / 1.7);
    for (let j = 0; j <= n; j++) this.box(l + (w * j) / n, z, 0.051, 0.051, y + up, y + 1.1, steel);
  }
  vertical(x: number, a: number, b: number, y: number, up = 0.5) {
    const p = this.axes;
    this.at(frame(p, x, a, -Math.PI / 2));
    this.rail(0, b - a, 0, y, up);
    this.at(p);
  }
  // Every pier segment has its own real width and a clear cut through to
  // the room behind it. Use front-facing local frames for lintels and trim.
  span(
    l: number,
    r: number,
    z: number,
    y: number,
    top: number,
    cuts: readonly (readonly [number, number])[],
    col = ivory,
  ) {
    let start = l;
    for (const [x, w] of cuts) {
      const end = x - w / 2;
      if (end < start - 0.001 || x + w / 2 > r + 0.001) throw Error("Overlapping Arts door bays");
      if (end > start + 0.001) this.wall((end + start) / 2, z, end - start, 0.2, y, top, col);
      if (top > y + 2.58) this.wall(x, z, w, 0.2, y + 2.58, top, col);
      for (const side of [-1, 1])
        this.box(x + side * (w / 2 + 0.025), z, 0.075, 0.267, y, y + 2.59, steel);
      this.box(x, z, w + 0.13, 0.28, y + 2.54, y + 2.62, steel);
      start = x + w / 2;
    }
    if (r > start + 0.001) this.wall((r + start) / 2, z, r - start, 0.2, y, top, col);
  }
  // The panes live inside the masonry reveals. The hall and studio glazing
  // that looks out to sea is fitted separately with see-through surfaces.
  windows(l: number, r: number, z: number, y: number, top: number, n: number, clear = false) {
    const step = (r - l) / n,
      w = r - l,
      x = (r + l) / 2,
      foot = y + (clear ? 0.33 : 0.92),
      head = top - 0.53;
    this.wall(x, z, w, 0.205, y, foot);
    this.block(x, z, w, 0.13, foot, head);
    this.wall(x, z, w, 0.22, head, top, ivory);
    this.box(x, z, w, 0.338, foot - 0.064, foot, trim);
    for (let i = 0; i < n; i++) {
      const u = l + (i + 0.5) * step;
      if (!clear) this.box(u, z, step - 0.077, 0.067, foot, head, glass);
      this.box(u - step / 2 + 0.02, z, 0.081, 0.165, foot, head, steel);
      this.box(u, z, step, 0.11, head - 0.52, head - 0.47, steel);
    }
    this.box(r - 0.04, z, 0.08, 0.145, foot, head, steel);
  }
}
