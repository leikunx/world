import { Color, DoubleSide, MeshLambertMaterial } from "three";
import { facade, type Builder, type Material } from "./kit";
import { label, paint } from "./materials";
import { lakeBeds, lakeWarning, willows, type Tree } from "./plantings";
import { seeded } from "./site";

type Position = [number, number, number];

// A narrow hanging spray, with the fork at the top of the folded card.
// Stagger tips and leave sky between shoots, even in a distant mip level.
function streamers(): Material {
  if (typeof document === "undefined") return "leaves";
  const map = paint(256, 768, (p, w, h) => {
    const r = seeded(10819);
    for (let j = 0; j < 17; j++) {
      const u = (j + r()) / 17 - 0.5;
      const reach = (0.55 + 0.42 * r() - 0.21 * Math.abs(u)) * h;
      const phase = r() * 6.28;
      const line = (t: number) =>
        w * (0.5 + 0.87 * u * (1 - (1 - t) ** 7)) + (6 + 8 * t) * Math.sin(t * 6 + phase) * t;
      p.beginPath();
      p.moveTo(w / 2, 0);
      for (let i = 1; i <= 28; i++) p.lineTo(line(i / 28), (reach * i) / 28);
      p.lineWidth = 2.3;
      p.strokeStyle = "#a9a182";
      p.stroke();
      for (let i = 0; i < 55; i++) {
        const t = (i + r()) / 56;
        const x = line(t),
          y = reach * t;
        const side = (i % 2 ? 1 : -1) * (8 + r() * 13);
        const l = (24 + r() * 29) * (1 - 0.5 * t * t);
        const v = Math.round(137 + 92 * r() + 21 * t);
        p.fillStyle = "rgb(" + v + "," + (v + 5) + "," + (v - 18) + ")";
        p.beginPath();
        p.moveTo(x, y);
        p.quadraticCurveTo(x + side * 1.32, y + l * 0.32, x + side * 0.92, y + l);
        p.quadraticCurveTo(x + side * 0.54, y + l * 0.62, x, y);
        p.fill();
      }
    }
  });
  const mat = new MeshLambertMaterial({
    map,
    side: DoubleSide,
    alphaTest: 0.32,
    emissive: 0x101905,
  });
  mat.name = "leaves";
  mat.forceSinglePass = true;
  return mat;
}

function willow(b: Builder, { x, z, y, h, r, seed, eastBank }: Tree, foliage: Material) {
  const random = seeded(seed);
  const bark = 0x5a4a37;
  const bend: Position = [x + 0.11, y + 0.24 * h, z - 0.08];
  const fork: Position = [x + 0.04, y + 0.39 * h, z + 0.09];
  const leanX = eastBank ? -1.28 : z < -128 ? 0.18 : 1.02;
  const leanZ = eastBank ? 0.87 : z < -128 ? 1.18 : 0.16;
  b.beam("branch", bark, [x, y - 0.1, z], bend, h * 0.051, h * 0.049, "bark");
  b.beam("branch", bark, bend, fork, h * 0.043, h * 0.042, "bark");
  const phase = 6.28 * random();
  // Structural forks are independent of the detail tier. The mobile
  // canopy has fewer, wider sprays hanging from the same branch tips.
  // Broader, fewer folded sprays keep the extra east willow inside the
  // same geometry and draw budget. Both detail tiers share their forks.
  const forks = eastBank ? 9 : 12;
  const sprays = eastBank ? (b.low ? 2 : 3) : b.low ? 3 : 5;
  for (let i = 0; i < forks; i++) {
    const a = phase + 2.39996 * i + 0.24 * random(),
      c = Math.cos(a),
      s = Math.sin(a);
    const reach = r * (0.76 + 0.13 * random()) * Math.sqrt(1 - i / forks);
    const top = y + h * (0.68 + i * 0.023 + 0.047 * random());
    const u = x + leanX + c * reach,
      v = z + leanZ + s * reach;
    const elbow: Position = [
      fork[0] * 0.57 + u * 0.43,
      fork[1] * 0.33 + top * 0.67,
      fork[2] * 0.57 + v * 0.43,
    ];
    b.beam("branch", bark, fork, elbow, 0.115, 0.118, "bark");
    b.beam("branch", 0x63533a, elbow, [u, top, v], 0.072, 0.077, "bark");
    const tone = new Color(0x709a3d).multiplyScalar(0.65 + i * 0.046 + random() * 0.24);
    const tip = 1.08 + 1.45 * random() + i * 0.13;
    for (let j = 0; j < sprays; j++) {
      const angle = a + (j % 2 ? 1 : -1) * j * 0.69;
      const len = top - tip - 0.29 * j;
      const width = r * (eastBank ? (b.low ? 0.96 : 0.81) : b.low ? 0.72 : 0.58);
      const tilt = -0.14 - 0.055 * j;
      const offset = (-Math.sin(tilt) * len) / 2;
      // Anchor the upper edge at the actual shoot junction.
      b.add(
        "sprig",
        tone,
        u + Math.cos(angle) * offset,
        top - ((1 + Math.cos(tilt)) * len) / 2,
        v + Math.sin(angle) * offset,
        width,
        len,
        0.135,
        Math.PI / 2 - angle,
        foliage,
        tilt,
      );
    }
    // Short sprays cover the upper fork. Use the shared broadleaf atlas.
    b.add("sprig", tone, u, top - 0.83, v, r * 0.84, 1.24, 0.34, -a, "leaves", -0.62);
    b.add("sprig", tone, u, top - 0.94, v, r * 0.79, 1.32, 0.32, 1.6 - a, "leaves", 0.33);
  }
}

export function lakeTrees(b: Builder) {
  if (!willows.length) return;
  const foliage = streamers();
  for (const t of willows) willow(b, t, foliage);
}

export function lakeGarden(b: Builder) {
  if (!lakeBeds.length) return;
  // Right-hand verge in 晚26. The break in the kerb is the bridge mouth.
  const r = seeded(8156);
  for (const { x, z, yaw, width, depth, height } of lakeBeds) {
    const f = facade(b, x, z, yaw);
    f("block", 0x96958d, 0, -0.04, 0, width, 0.21, depth, "stone");
    f("block", 0x53452c, 0, 0.17, 0, width - 0.12, 0.018, depth - 0.12);
    if (typeof document === "undefined") {
      f("block", 0x62842e, 0, 0.18, 0, width, height - 0.18, depth);
      continue;
    }
    const count = b.low ? 38 : 62;
    for (let i = 0; i < count; i++) {
      const v = depth * ((i + 0.5) / count - 0.5);
      const u = ((i % 3) - 1) * width * 0.265;
      const h = height * (0.88 + 0.16 * r());
      f(
        "sprig",
        i % 3 === 1 ? 0x729339 : 0x59792b,
        u,
        0.15,
        v,
        0.87,
        h,
        0.36,
        "leaves",
        r() * Math.PI,
      );
      b.add(
        "sprig",
        0x87a845,
        x + Math.cos(yaw) * u + Math.sin(yaw) * v,
        h - 0.03,
        z - Math.sin(yaw) * u + Math.cos(yaw) * v,
        0.75,
        0.63,
        0.12,
        r() * Math.PI,
        "leaves",
        -1.35,
      );
    }
  }
  const sign = facade(b, lakeWarning.x, lakeWarning.z, lakeWarning.yaw);
  for (const u of [-0.34, 0.34]) sign("column", 0x777878, u, 0.16, -0.06, 0.048, 1.27, 0.048);
  sign("block", 0x969896, 0, 0.78, 0, 1.03, 0.69, 0.08);
  const face =
    typeof document === "undefined"
      ? "plain"
      : label(384, 256, (p, w, h) => {
          p.fillStyle = "#16478d";
          p.fillRect(0, 0, w, h);
          p.lineWidth = 4;
          p.strokeStyle = "#d2e2f5";
          p.strokeRect(6, 6, w - 12, h - 12);
          p.font = 'bold 79px "PingFang SC", "Microsoft YaHei", sans-serif';
          p.textAlign = "center";
          p.textBaseline = "middle";
          p.fillStyle = "#fff";
          p.fillText("水深危险", w / 2, 78);
          p.fillText("注意安全", w / 2, 180);
        });
  sign("block", 0xffffff, 0, 0.799, 0.046, 0.99, 0.652, 0.015, face);
}
