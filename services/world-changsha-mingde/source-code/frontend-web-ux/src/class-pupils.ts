// Original seated figures assembled from the shared Sculta kit.
// Coordinates are relative to one desk. The front of the room is −X.
import * as T from "three";
import { desk, type PupilSeat } from "./desk-plan";
import type { Library } from "./kit";

type Shape = "curl" | "column" | "block";
const up = new T.Vector3(0, 1, 0);
const ink = 0x344861,
  paper = 0xfffae5,
  white = 0xeff1e7,
  trousers = 0x283e61;

// Write transforms straight into the three instance buffers. The first
// traversal counts the parts. Subsequent poses have the same topology.
class Parts {
  private readonly buckets = new Map<Shape, { count: number; mesh?: T.InstancedMesh }>();
  private readonly item = new T.Object3D();
  private readonly axis = new T.Vector3();
  private readonly anchor = new T.Matrix4();
  private readonly origin = new T.Vector3();
  private attached = false;
  private coloring = true;
  begin(seat: PupilSeat) {
    this.origin.set(seat.x, seat.y, seat.z);
  }
  reset() {
    for (const batch of this.buckets.values()) batch.count = 0;
  }
  allocate(lib: Library) {
    const root = new T.Group();
    root.name = "自习 · 读写与提问";
    for (const [shape, batch] of this.buckets) {
      const mesh = new T.InstancedMesh(lib.geometry.get(shape)!, lib.materials.plain, batch.count);
      mesh.name = root.name + " · " + shape;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batch.mesh = mesh;
      root.add(mesh);
    }
    return root;
  }
  flush(initial: boolean) {
    this.coloring = false;
    for (const batch of this.buckets.values()) {
      const mesh = batch.mesh!;
      mesh.instanceMatrix.needsUpdate = true;
      if (initial) {
        mesh.computeBoundingSphere();
        mesh.boundingSphere!.radius += 0.82;
      }
    }
  }
  // Rigid attachment for the face, hair and ears, or the pages of a book.
  attach(x: number, y: number, z: number, pitch: number, yaw = 0) {
    this.item.position.set(x, y, z).add(this.origin);
    this.item.rotation.set(0, yaw, pitch, "YXZ");
    this.item.scale.setScalar(1);
    this.item.updateMatrix();
    this.anchor.copy(this.item.matrix);
    this.attached = true;
  }
  detach() {
    this.attached = false;
  }
  private put(shape: Shape, tint: number) {
    let batch = this.buckets.get(shape);
    if (!batch) this.buckets.set(shape, (batch = { count: 0 }));
    const index = batch.count++;
    const mesh = batch.mesh;
    if (!mesh) return;
    if (!this.attached) this.item.position.add(this.origin);
    this.item.updateMatrix();
    if (this.attached) this.item.matrix.premultiply(this.anchor);
    mesh.setMatrixAt(index, this.item.matrix);
    if (this.coloring) mesh.setColorAt(index, new T.Color(tint));
  }
  part(
    shape: Shape,
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
  ) {
    this.item.position.set(x, y, z);
    this.item.scale.set(w, h, d);
    this.item.rotation.set(0, 0, roll);
    this.put(shape, tint);
  }
  joint(tint: number, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) {
    this.part("curl", tint, x, y, z, w, h, d, roll);
  }
  bar(tint: number, x: number, y: number, z: number, a: number, b: number, c: number, r: number) {
    this.axis.set(a - x, b - y, c - z);
    this.item.position.set((x + a) / 2, (y + b) / 2, (z + c) / 2);
    this.item.scale.set(r, this.axis.length(), r);
    this.item.quaternion.setFromUnitVectors(up, this.axis.normalize());
    this.put("column", tint);
  }
}

function uniform(p: Parts, seat: PupilSeat, blue: number, low: boolean) {
  // Seat top and shoe soles share the room's physical contact planes.
  const hip = desk.seat + 0.06;
  p.joint(trousers, 0.371, hip, 0, 0.223, 0.12, 0.325);
  for (const side of [-1, 1]) {
    const z = side * 0.085,
      toe = side > 0 ? -0.057 : -0.041;
    p.bar(trousers, 0.355, hip, z, 0.038, 0.474, z, 0.118);
    p.joint(trousers, 0.038, 0.474, z, 0.123, 0.124, 0.122);
    p.bar(trousers, 0.038, 0.474, z, toe + 0.05, 0.089, z, 0.106);
    p.joint(white, toe, 0.054, z, 0.229, 0.098, 0.104);
    p.part("block", 0xcdcabc, toe, 0.014, z, 0.211, 0.028, 0.094);
    p.joint(blue, toe + 0.065, 0.077, z, 0.087, 0.04, 0.109);
    if (!low) {
      p.bar(white, 0.349, hip + 0.005, z + side * 0.059, 0.023, 0.48, z + side * 0.059, 0.009);
      p.bar(white, 0.027, 0.477, z + side * 0.059, toe + 0.051, 0.116, z + side * 0.053, 0.009);
    }
  }
  if (seat.style === 1 || seat.style === 4) p.joint(blue, 0.368, 0.595, 0, 0.209, 0.206, 0.31);
}

function book(p: Parts, seat: PupilSeat, low: boolean, tilt: number) {
  const cover = [0x377b79, 0xa44637, 0x5475a3][seat.style % 3]!;
  // Lift the far edge about the edge resting on the desk. The open
  // notebook remains horizontal under the writer's pen.
  p.attach(0.144, desk.top + 0.006, 0, -tilt);
  p.part("block", cover, -0.119, 0, 0, 0.241, 0.009, 0.322);
  for (const side of [-1, 1]) {
    p.part("block", paper, -0.118, 0.009, side * 0.08, 0.23, 0.011, 0.154);
    p.part("block", cover, -0.193, 0.015, side * 0.081, 0.009, 0.002, 0.1);
    if (!low)
      for (let i = 0; i < 7; i++)
        p.part(
          "block",
          0x91a2a8,
          -0.164 + 0.021 * i,
          0.015,
          side * 0.08,
          0.002,
          0.001,
          0.109 - (i % 3) * 0.011,
        );
  }
  p.detach();
}

function head(p: Parts, style: number, tone: number, hair: number, low: boolean) {
  p.joint(tone, 0, 0, 0, 0.196, 0.233, 0.188);
  p.joint(hair, 0.018, 0.043, 0, 0.219, 0.206, 0.208);
  p.joint(hair, 0.071, -0.003, 0, 0.094, 0.175, 0.186);
  p.joint(hair, -0.069, 0.068, 0.032, 0.097, 0.083, 0.129, -0.35);
  for (const side of [-1, 1]) {
    p.joint(tone, 0.007, -0.02, side * 0.092, 0.04, 0.058, 0.024);
    p.joint(hair, -0.024, 0.039, side * 0.079, 0.096, 0.107, 0.042);
    p.joint(0x302731, -0.085, -0.01, side * 0.035, 0.016, 0.02, 0.012);
    if (!low) p.joint(hair, -0.085, 0.013, side * 0.035, 0.012, 0.007, 0.027);
  }
  p.joint(tone, -0.092, -0.033, 0, 0.025, 0.022, 0.018);
  p.joint(0x914e46, -0.081, -0.058, 0, 0.011, 0.006, 0.033);
  if (style % 3 === 1) {
    p.joint(hair, 0.114, 0.067, 0, 0.092, 0.094, 0.087);
    p.joint(0x925141, 0.134, 0.056, 0, 0.063, 0.056, 0.092);
    p.joint(hair, 0.16, -0.028, 0, 0.082, 0.197, 0.095, 0.18);
  } else if (style % 3 === 2) {
    p.joint(hair, 0.069, -0.026, 0, 0.112, 0.224, 0.209);
    p.joint(hair, -0.039, 0.062, -0.054, 0.135, 0.088, 0.106, 0.44);
  } else {
    p.joint(hair, -0.012, 0.117, -0.018, 0.157, 0.07, 0.146, 0.2);
  }
}

function pupil(p: Parts, seat: PupilSeat, time: number, low: boolean) {
  const { style, task } = seat;
  const tone = [0xf0b68c, 0xeeb68e, 0xd49a71][style % 3]!;
  const hair = [0x262632, 0x30282b, 0x1b202b][style % 3]!;
  const blue = [0x2b6291, 0x336596, 0x315379][style % 3]!;
  const t = time * (0.93 + style * 0.034) + seat.phase;
  const read = task === "read",
    write = task === "write";
  const lift = task === "raise" ? T.MathUtils.smootherstep(Math.sin(0.84 * t), -0.37, 0.47) : 0;
  const look = read || write ? T.MathUtils.smootherstep(Math.sin(0.57 * t), 0.64, 0.98) : 0;
  const lean = (read ? 0.051 : write ? 0.074 : 0.008) * (1 - look) + 0.007 * Math.sin(1.72 * t);
  const shoulder = 0.324 - lean,
    h = 1.004 + 0.009 * (style % 3) - lean * 0.57 + 0.004 * Math.sin(t * 2.1);
  const tilt = read ? 0.71 + 0.04 * Math.cos(t * 0.93) : 0;
  p.begin(seat);
  uniform(p, seat, blue, low);
  book(p, seat, low, tilt);

  // Sports jacket. The neck and the sleeve seams follow the moving shoulders.
  const x = (shoulder + 0.369) * 0.5;
  const roll = Math.atan2(0.369 - shoulder, h - 0.53);
  p.joint(white, x, (0.53 + h) / 2, 0, 0.222, h - 0.47, 0.329, roll);
  p.joint(blue, 0.359, 0.582, 0, 0.202, 0.142, 0.294, roll);
  p.joint(blue, shoulder + 0.006, h - 0.018, 0, 0.209, 0.168, 0.391, roll);
  p.joint(white, shoulder + 0.009, h - 0.055, 0, 0.224, 0.133, 0.297, roll);
  p.bar(tone, shoulder, h, 0, shoulder - 0.025, h + 0.134, 0, 0.096);
  p.joint(blue, shoulder - 0.004, h + 0.039, 0, 0.14, 0.063, 0.162, roll);
  const nod = (read ? 0.37 : write ? 0.56 : 0.035) * (1 - look) + 0.043 * Math.sin(1.33 * t);
  p.attach(
    shoulder - 0.035 - 0.041 * nod,
    h + 0.171 - 0.016 * nod,
    0,
    nod,
    0.093 * Math.sin(0.89 * t),
  );
  head(p, style, tone, hair, low);
  p.detach();

  for (const side of [-1, 1]) {
    const raise = side === -1 ? lift : 0;
    const pen = write && side === -1;
    const sx = shoulder,
      sy = h - 0.009,
      sz = side * 0.177;
    // Start at the page. Swing both rigid segments around the shoulder
    // and elbow. As the hand rises the forearm also turns away from the
    // book, so its planar projection grows but its full length is fixed.
    const rest = 0.816;
    const ez = side * 0.206;
    const scribble = 0.031 * Math.sin(t * 2.6) + 0.004 * Math.sin(t * 11);
    const startX = read
      ? 0.144 - 0.118 * Math.cos(tilt)
      : pen
        ? 0.073 + 0.006 * Math.sin(t * 9)
        : 0.048;
    const startY = read
      ? desk.top + 0.025 + 0.118 * Math.sin(tilt)
      : pen
        ? 0.816 + 0.003 * Math.sin(t * 11)
        : 0.81;
    const startZ = side * (read ? 0.148 : pen ? 0.074 + scribble : 0.123);
    const wz = startZ + (ez - startZ) * raise;
    const upper = Math.hypot(sx - 0.239, sy - rest);
    const fore = Math.hypot(0.239 - startX, rest - startY, ez - startZ);
    const planar = Math.sqrt(fore * fore - (ez - wz) ** 2);
    const a = Math.atan2(sy - rest, sx - 0.239) * (1 - raise) - 0.99 * raise;
    const b = Math.atan2(rest - startY, 0.239 - startX) * (1 - raise) - 1.67 * raise;
    const ex = sx - upper * Math.cos(a),
      ey = sy - upper * Math.sin(a);
    const wx = ex - planar * Math.cos(b),
      wy = ey - planar * Math.sin(b);
    p.joint(blue, sx, sy, sz, 0.12, 0.117, 0.117);
    p.bar(blue, sx, sy, sz, ex, ey, ez, 0.107);
    p.joint(blue, ex, ey, ez, 0.109, 0.109, 0.108);
    p.bar(white, ex, ey, ez, wx, wy, wz, 0.083);
    p.bar(
      blue,
      ex,
      ey,
      ez,
      ex + (wx - ex) * 0.205,
      ey + (wy - ey) * 0.205,
      ez + (wz - ez) * 0.205,
      0.091,
    );
    if (!low) p.bar(white, sx, sy, sz + side * 0.053, ex, ey, ez + side * 0.052, 0.012);
    p.attach(wx, wy, wz, -1.64 * raise);
    p.joint(tone, -0.016, 0, 0, 0.084, 0.059, 0.066);
    p.joint(tone, -0.022, 0.009, -side * 0.027, 0.049, 0.025, 0.027, -0.16);
    if (!low && task === "raise") {
      for (let finger = 0; finger < 4; finger++) {
        p.joint(
          tone,
          -0.061 + Math.abs(finger - 1.3) * 0.004,
          0.001,
          (finger - 1.5) * 0.013,
          0.063,
          0.027,
          0.014,
        );
      }
    }
    p.detach();
    if (pen)
      p.bar(
        ink,
        wx - 0.038,
        desk.top + 0.021,
        wz + 0.017,
        wx + 0.034,
        wy + 0.096,
        wz - 0.022,
        0.009,
      );
  }
}

export function classPupils(lib: Library, seats: PupilSeat[], low: boolean) {
  const parts = new Parts();
  function draw(seconds: number) {
    parts.reset();
    for (const seat of seats) pupil(parts, seat, seconds, low);
  }
  draw(0);
  const root = parts.allocate(lib);
  draw(0);
  parts.flush(true);
  function pose(seconds: number) {
    draw(seconds);
    parts.flush(false);
  }
  return { root, pose };
}
