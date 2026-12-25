// Each interior has an independent frame. Units are estimated metres, +Y is up.
// At zero yaw a visitor faces -Z. Room-local positions never enter the campus save.
export type Form = "box" | "drum" | "ball" | "panel";
export type Piece = {
  form: Form;
  finish: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  yaw: number;
  pitch: number;
  roll: number;
  text?: string;
};
export type Obstacle = {
  x: number;
  z: number;
  w: number;
  d: number;
  yaw: number;
  round: boolean;
  bottom: number;
  top: number;
};
export type Position = { x: number; z: number; yaw: number; pitch: number };
export type Stand = Position & { photo: string; floor: number };
export type Level = { x: number; z: number; w: number; d: number; yaw: number; y: number };
export const halfTurn = Math.PI,
  quarterTurn = halfTurn / 2;
export const rad = (angle: number) => (angle * Math.PI) / 180;

export class Layout {
  // Optional, supplied alongside the pool layout so dry rooms never load its shader.
  waterShader?: () => string;
  skyShader?: () => string;
  galleryShader?: () => string;
  stoneShader?: () => string;
  readonly pieces: Piece[] = [];
  readonly stops: Obstacle[] = [];
  readonly stations: Stand[] = [];
  // A camera on top of a table, or an uncalibrated room without a panorama,
  // needs a separate safe place to begin walking.
  // Seated panorama stations can be lower than standing eye level.
  // A separate walking height never changes the floor or tripod transform.
  walkingEyeHeight?: number;
  portraitArrival?: Pick<Position, "yaw" | "pitch">;
  walkStart?: Position & { floor: number };
  entry(x: number, z: number, yaw = 0, pitch = rad(-4), floor = 0) {
    this.walkStart = { ...this.point(x, z), yaw: this.angle + yaw, pitch, floor: this.oy + floor };
  }
  // Optional walkable starts on opposite sides of verified physical
  // boundaries. They never stand in for a surveyed panorama or a route.
  alternateEntries?: (Position & { name: string; floor: number })[];
  readonly levels: Level[] = [];
  private ox = 0;
  private oy = 0;
  private oz = 0;
  private angle = 0;
  constructor(
    readonly id: string,
    readonly width: number,
    readonly depth: number,
    readonly height: number,
    readonly eyeHeight = 1.53,
  ) {}
  point(u: number, v: number) {
    const c = Math.cos(this.angle),
      s = Math.sin(this.angle);
    return { x: this.ox + c * u + s * v, z: this.oz + c * v - s * u };
  }
  // Build a group in a rotated frame. The same transform applies to its visual
  // meshes, camera anchors, floor support and bounds.
  at(x: number, z: number, yaw: number, make: () => void, y = 0) {
    const p = this.point(x, z);
    const before = [this.ox, this.oy, this.oz, this.angle] as const;
    this.ox = p.x;
    this.oz = p.z;
    this.oy += y;
    this.angle += yaw;
    try {
      make();
    } finally {
      [this.ox, this.oy, this.oz, this.angle] = before;
    }
  }
  station(photo: string, x: number, z: number, yaw = 0, pitch = rad(-4), floor = 0) {
    this.stations.push({
      ...this.point(x, z),
      yaw: this.angle + yaw,
      pitch,
      photo,
      floor: this.oy + floor,
    });
  }
  piece(
    form: Form,
    finish: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    if (!(w > 0 && h > 0 && d > 0)) throw Error("Invalid dimensions in " + this.id + " " + finish);
    const p: Piece = {
      form,
      finish,
      ...this.point(x, z),
      y: y + this.oy,
      w,
      h,
      d,
      yaw: yaw + this.angle,
      pitch,
      roll,
    };
    this.pieces.push(p);
    return p;
  }
  box(
    f: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    return this.piece("box", f, x, y, z, w, h, d, yaw, pitch, roll);
  }
  round(f: string, x: number, y: number, z: number, dia: number, h: number, pitch = 0, roll = 0) {
    return this.piece("drum", f, x, y, z, dia, h, dia, 0, pitch, roll);
  }
  oval(
    f: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    return this.piece("ball", f, x, y, z, w, h, d, yaw, pitch, roll);
  }
  sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw = 0,
    style = "navy",
  ) {
    this.piece("panel", style, x, y, z, w, h, 0.005, yaw).text = text;
  }
  barrier(
    x: number,
    z: number,
    w: number,
    d: number,
    yaw = 0,
    round = false,
    top = 2.1,
    bottom = 0,
  ) {
    this.stops.push({
      ...this.point(x, z),
      w,
      d,
      yaw: this.angle + yaw,
      round,
      bottom: this.oy + bottom,
      top: this.oy + top,
    });
  }
  floor(f: string, x: number, z: number, w: number, d: number, y = 0, yaw = 0) {
    this.box(f, x, y - 0.055, z, w, 0.11, d, yaw);
    this.levels.push({ ...this.point(x, z), w, d, yaw: this.angle + yaw, y: this.oy + y });
  }
  solid(f: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) {
    this.box(f, x, y, z, w, h, d, yaw);
    this.barrier(x, z, w, d, yaw, false, y + h / 2, y - h / 2);
  }
  pillar(f: string, x: number, z: number, dia: number, h = this.height) {
    this.round(f, x, h / 2, z, dia, h);
    this.round("chalk", x, 0.06, z, dia + 0.038, 0.12);
    this.barrier(x, z, dia, dia, 0, true, h);
  }
}
export function range(n: number, spacing: number, place: (v: number, i: number) => void) {
  for (let i = 0; i < n; i++) place((i - (n - 1) * 0.5) * spacing, i);
}
