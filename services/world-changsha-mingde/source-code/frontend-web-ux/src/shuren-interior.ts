import * as T from "three";
import { edition } from "./edition";
import { exhibition, flatCarving, type Script } from "./shuren-exhibition";
import { galleryFerns } from "./shuren-ferns";
import { type Builder, type Material, pi } from "./kit";
import { daylight } from "./shuren-finish";
import { arcadePlaster, clerestory, reflectedLight } from "./shuren-light";
import { flatTablet } from "./shuren-tablet-plan";
import { paint, decal } from "./materials";
import { seeded } from "./site";
import {
  ceiling,
  deckHalf,
  hallLevel as floor,
  hallX,
  northFace,
  arcadeX,
  arcadePosts,
  arcadeMid,
  arcadeLength,
  alcove,
  blueStand,
} from "./shuren-plan";

function windowFrame(b: Builder) {
  const { x, front, end } = alcove;
  const w = end - front,
    mid = (front + end) / 2;
  const sill = 2.329,
    head = 4.568;
  b.box(0x706e68, x, floor, mid, 0.3, sill - floor, w + 0.04);
  b.box(0x98958e, x, head, mid, 0.3, ceiling - head, w + 0.04);
  b.box(0x8b8781, x + 0.037, sill - 0.037, mid, 0.431, 0.075, w + 0.113);
  // Carry the projecting stone sill back to the masonry on a solid apron.
  b.box(0x554c48, x + 0.083, sill - 0.084, mid, 0.237, 0.047, w + 0.04);
  b.box(0x65625e, x, floor, (end + alcove.back) / 2, 0.329, ceiling - floor, alcove.back - end);
  b.box(0x706b67, x + 0.014, floor, 1.649, 0.32, ceiling - floor, 1.02);
  for (let i = 0; i <= 4; i++)
    b.box(0x131b21, x + 0.028, sill, front + (w * i) / 4, 0.062, head - sill, 0.048);
  for (const y of [sill, 3.539, head]) b.box(0x171e22, x + 0.023, y - 0.034, mid, 0.13, 0.061, w);
  // Sky and foliage reflected at grazing incidence. Keep the full-depth
  // mullions separate from the translucent clear layer.
  const pane: Material =
    typeof document === "undefined"
      ? "glass"
      : decal(
          paint(512, 384, (p, w, h) => {
            // Backlit branches against the sky. Keep the forked twigs and the
            // gaps between clusters readable through the upper row of lights.
            const sky = p.createLinearGradient(0, 0, 0, h);
            sky.addColorStop(0, "#526887");
            sky.addColorStop(0.38, "#65809f");
            sky.addColorStop(0.66, "#b7bcaa");
            sky.addColorStop(1, "#8c927c");
            p.fillStyle = sky;
            p.fillRect(0, 0, w, h);
            const random = seeded(1803);
            const branch = (x: number, y: number, angle: number, len: number, depth: number) => {
              const u = x + Math.cos(angle) * len,
                v = y + Math.sin(angle) * len;
              p.lineWidth = 0.9 + depth * depth * 0.41;
              p.strokeStyle = depth > 2 ? "#202f39" : "#303430b8";
              p.beginPath();
              p.moveTo(x, y);
              p.quadraticCurveTo(
                (x + u) * 0.5 + len * (random() - 0.5) * 0.32,
                (y + v) * 0.5,
                u,
                v,
              );
              p.stroke();
              if (depth > 0) {
                for (const side of [-1, 1])
                  branch(
                    u,
                    v,
                    angle + side * (0.16 + random() * 0.68),
                    len * (0.58 + random() * 0.24),
                    depth - 1,
                  );
                return;
              }
              for (let j = 0; j < 17; j++) {
                const a = random() * 2 * pi,
                  r = random() * 34;
                p.fillStyle = ["#273832db", "#2d493edd", "#152633c8", "#436356cd", "#6b855eab"][
                  j % 5
                ]!;
                p.beginPath();
                p.ellipse(
                  u + r * Math.cos(a),
                  v + r * Math.sin(a),
                  5 + random() * 9,
                  2.7 + random() * 3,
                  a,
                  0,
                  2 * pi,
                );
                p.fill();
              }
            };
            branch(-32, 421, -0.97, 116, 5);
            branch(568, 327, -2.16, 139, 5);
            branch(68, -34, 0.53, 72, 4);
            branch(116, 448, -0.83, 77, 4);
            branch(471, -70, 2.83, 111, 5);
            // Several panes return more of the blue sky than the others.
            // Leave the two middle panes at different reflectances.
            p.fillStyle = "#0b1c32db";
            p.fillRect(0, 0, w / 4, h / 2);
            p.fillStyle = "#396091d7";
            p.fillRect(w / 2, h / 2, w / 4, h / 2);
            p.fillStyle = "#302f2b68";
            p.fillRect(0, h / 2, w / 4, h / 2);
            // Sun catches leaves at the edges of the branches.
            for (let i = 0; i < 326; i++) {
              p.fillStyle = ["#ffffff", "#eef3ff88", "#d5edff66", "#dce7ffd9"][i % 4]!;
              const x = 96 + random() * 311,
                y = random() * (x > 256 ? 165 : 437);
              if (random() < (y > 200 ? 0.08 : 0.5)) continue;
              p.beginPath();
              p.ellipse(
                x,
                y,
                1.4 + random() * 6.26,
                1.2 + random() * 3.8,
                random() * pi,
                0,
                pi * 2,
              );
              p.fill();
            }
            p.fillStyle = "#ededcf42";
            for (const x of [3, 127, 267, 389]) p.fillRect(x, 0, 6, h);
            const reveal = p.createLinearGradient(0, 0, w, 0);
            reveal.addColorStop(0, "#09141da8");
            reveal.addColorStop(0.3, "#17213613");
            reveal.addColorStop(0.74, "#272f431a");
            reveal.addColorStop(1, "#081722df");
            p.fillStyle = reveal;
            p.fillRect(0, 0, w, h);
          }),
        );
  if (pane instanceof T.MeshLambertMaterial) {
    pane.emissiveMap = pane.map;
    pane.emissive.setHex(0xe2efff);
    pane.emissiveIntensity = 0.464;
    daylight(pane, 0.21);
  }
  b.box(0xc0d7e4, x, sill, mid, w, head - sill, 0.019, pi / 2, pane);
  b.box(0x1f334d, x + 0.053, sill, mid, 0.01, head - sill, w, 0, "clear");
  for (let i = 0; i < 4; i++)
    b.box(0x544d3e, x + 0.103, 3.472, front + ((i + 0.21) * w) / 4, 0.046, 0.105, 0.018);
}

function previousArcadeFittings(b: Builder) {
  // Noticeboards and portable signs from the clock-tower exhibition.
  b.box(0x644f3d, 114.256, 1.965, 2.72, 0.074, 1.51, 1.8);
  b.box(0x57493e, 114.211, 2.042, 2.72, 0.025, 1.365, 1.677);
  for (let j = -1; j <= 1; j++)
    b.box(0x65564c, 114.193, 2.208, 2.72 + j * 0.499, 0.014, 0.993, 0.442);
  // Thin borders, hanging pins and a glazed inset on the noticeboard.
  for (let i = -1; i <= 1; i++) {
    const z = 2.72 + i * 0.499;
    b.box(0x564338, 114.18, 2.216, z, 0.015, 0.985, 0.416);
    b.box(i === 1 ? 0x3c3226 : 0x544637, 114.168, 2.23, z, 0.014, 0.947, 0.397);
    b.box(0xbda67b, 114.158, 3.066, z, 0.012, 0.04, 0.064);
    if (!b.low) {
      for (let j = 0; j < 9; j++)
        b.box(
          i === 1 ? 0x413a32 : 0x6d5c4d,
          114.158,
          2.32 + j * 0.071,
          z,
          0.01,
          0.019,
          0.29 - (j % 3) * 0.02,
        );
    }
  }
  b.box(0x362d27, 114.139, 2.061, 2.72, 0.009, 1.262, 1.651, 0, "clear");
  for (const z of [1.59, 4.1]) b.box(0x392522, 114.23, floor, z, 0.144, 2.94, 0.126);
  // The return above the notices is shaded by the deep beam.
  b.box(0x342b27, 114.231, 3.808, 2.72, 0.142, 0.047, 2.94);
  b.box(0x362d25, 114.244, 3.539, 2.72, 0.108, 0.026, 2.94);
  b.box(0x3b3026, 114.185, 3.759, 4.092, 0.142, 0.13, 0.21);
  b.box(0x786a52, 114.163, 3.418, 2.33, 0.09, 0.136, 0.149);
  b.box(0x3d3125, 114.118, 3.412, 2.33, 0.031, 0.126, 0.099);

  // A small paper notice on the west reveal is visible at the right
  // edge. The writing is too small to transcribe.
  b.box(0xddd9ce, 105.407, 3.008, 1.615, 0.016, 0.56, 0.398);
  b.box(0x9d3735, 105.419, 3.461, 1.615, 0.014, 0.042, 0.321);
  for (let i = 0; i < 3; i++)
    b.box(0x655951, 105.419, 3.182 + 0.071 * i, 1.615, 0.014, 0.018, 0.31);
  // A blue floor sign and the small fire point are visible in the
  // newspaper view. The lettering on the portable sign cannot be read.
  const { x: px, z: pz } = blueStand;
  b.box(0x5c5450, px, floor, pz, 0.662, 0.034, 0.352);
  b.add("column", 0xb7b3a8, px, floor + 0.02, pz, 0.045, 1.586, 0.045);
  b.box(0x243f73, px, 2.888, pz, 0.916, 0.594, 0.069);
  b.box(0x458fe4, px, 2.916, pz - 0.038, 0.866, 0.524, 0.021);
  for (const [y, w] of [
    [3.019, 0.518],
    [3.182, 0.723],
    [3.254, 0.39],
  ] as const)
    b.box(0x92b6d5, px, y, pz - 0.051, w, 0.031, 0.009);
  for (const dz of [1.72, 1.971]) {
    b.add("column", 0x792319, 114.123, floor, dz, 0.137, 0.53, 0.137, 0, "lacquer");
    b.add("bead", 0x731c15, 114.123, floor + 0.489, dz, 0.133, 0.125, 0.133);
    b.box(0x271b18, 114.104, floor + 0.592, dz, 0.065, 0.066, 0.136);
    b.box(0x332522, 114.054, floor + 0.126, dz + 0.06, 0.02, 0.459, 0.024);
  }
}

function arcade(b: Builder) {
  const bounce = arcadePlaster();
  // The jamb and its threshold molding stay with the modeled corridor.
  b.box(0x655a4b, 114.43, floor, 2.61, 0.28, ceiling - floor, 3.13, 0, bounce);
  b.box(0x413028, 114.258, floor, 2.61, 0.084, 0.116, 3.13, 0, bounce);
  if (edition) previousArcadeFittings(b);
  // Sunlight through the estimated rear opening bounces off the tiled reveal.
  b.box(0xfff4da, 115.91, floor, 18.412, 6.88, 0.931, 0.225, 0, bounce);
  b.box(0xfff7dd, 113.67, 2.32, 18.44, 0.28, 3.33, 0.357, 0, bounce);
  b.box(0xffedd2, 114.69, 5.01, 18.42, 4.447, 0.421, 0.221, 0, bounce);
  b.box(0xdceaf6, 117.305, 2.312, 19.134, 9.73, 3.62, 0.028, 0, clerestory());
  // The outside reveal is in direct sunlight. A dark metal drip and a
  // narrow tiled ledge break the light at the bottom of the opening.
  b.box(0xb28870, 114.74, 2.328, 18.348, 4.51, 0.027, 0.302);
  b.box(0xffebbd, 114.74, 2.362, 18.279, 4.52, 0.049, 0.226, 0, bounce);
  b.box(0xe7cba1, 114.74, 4.998, 18.326, 4.43, 0.056, 0.305, 0, bounce);
  b.box(0xffefd4, 113.77, 2.418, 18.235, 0.19, 2.61, 0.164, 0, bounce);
  b.box(0xffecd6, 116.1, 5.196, 16.97, 4.58, 0.18, 2.97, 0, bounce);
  // The return beam and shaded edge frame the two sunlit rear bays.
  b.box(0x959696, 115.85, 5.295, 11.49, 4.67, 0.65, 0.62);
  b.box(0xc1c1c0, 115.84, 5.263, 11.484, 4.69, 0.033, 0.65);
  b.box(0xf5e4cb, 115.295, 5.082, 12.85, 2.42, 0.23, 2.26, 0, bounce);
  b.add("column", 0x4f4b41, 114.23, 5.16, 11.365, 0.099, 0.116, 0.099);
  b.add("column", 0x514131, 115.925, 5.203, 11.316, 0.122, 0.066, 0.122);
  for (const z of arcadePosts) {
    b.box(0xfff3e6, arcadeX, floor, z, 0.38, ceiling - floor, 0.39, 0, bounce);
    b.box(0xffefd7, arcadeX, 5.45, z, 0.54, 0.49, 0.54);
  }
  b.box(
    0x80442e,
    arcadeX,
    floor,
    (arcadePosts[0] + arcadePosts[1]) * 0.5,
    0.284,
    0.766,
    arcadePosts[1] - arcadePosts[0],
    0,
    "brick",
  );
  b.box(
    0xffcca3,
    arcadeX,
    floor,
    (arcadePosts[1] + arcadePosts[2]) * 0.5,
    0.284,
    0.766,
    arcadePosts[2] - arcadePosts[1],
    0,
    bounce,
  );
  b.box(0xa69a87, arcadeX, floor + 0.761, arcadeMid, 0.38, 0.066, arcadeLength);
  for (let j = 1; j < 18; j++)
    b.box(
      0xb0a796,
      arcadeX,
      floor + 0.8,
      arcadePosts[0] + (j * arcadeLength) / 18,
      0.048,
      0.22,
      0.05,
    );
  b.box(0xbbaf9e, arcadeX, floor + 1.015, arcadeMid, 0.068, 0.061, arcadeLength);
  b.box(0xddd6c9, arcadeX, 5.375, arcadeMid, 0.48, 0.57, arcadeLength + 0.42);
  // Natural light reaches the rear through the high opening in the south
  // elevation. The low wall and reveal also frame it from the entrance.
  b.box(0xffedd1, 115.36, 5.29, 17.45, 3.53, 0.65, 3.23, 0, bounce);
  b.box(0xf8eada, 114.39, floor, 15.138, 0.367, ceiling - floor, 0.21, 0, bounce);
  b.box(0x342f20, 114.014, 4.258, 14.998, 0.322, 0.206, 0.095);
}

export function furnishShuren(b: Builder, tablets: readonly Script[]) {
  const stone = typeof document === "undefined" ? "stone" : finishFloor();
  b.add(
    "panel",
    0xffffff,
    hallX,
    floor + 0.001,
    10.2,
    deckHalf * 2,
    0.005,
    (10.2 - northFace) * 2,
    0,
    stone,
  );
  windowFrame(b);
  arcade(b);
  if (edition) {
    exhibition(b, tablets);
    galleryFerns(b);
  } else {
    flatCarving(b, tablets[1]!);
  }
  const halfWidth = flatTablet.width / 2;
  return (x: number, z: number) =>
    z >= 4.37 &&
    ((Math.abs(x - hallX) < 5.1 && z < 14.64) ||
      (!edition &&
        x >= flatTablet.x - halfWidth &&
        x <= flatTablet.x + halfWidth &&
        z < flatTablet.face));
}

function finishFloor() {
  const map = paint(1024, 1024, (p, w, h) => {
    const rnd = seeded(1903);
    // Reddish polished granite, brass intersections and paired black inlays.
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < 20; j++) {
        const value = 70 + Math.floor(rnd() * 15);
        p.fillStyle = "rgb(" + value + "," + (value - 29) + "," + (value - 33) + ")";
        p.fillRect((i * w) / 20, (j * h) / 20, w / 20 + 1, h / 20 + 1);
      }
    for (let i = 0; i <= 20; i++)
      for (const a of [0, 1]) {
        const at = (i * w) / 20;
        p.fillStyle = "#c3a79e9e";
        p.fillRect(a ? at : 0, a ? 0 : at, a ? 1 : w, a ? h : 1);
        if (i % 4 === 0) {
          p.fillStyle = "#281f20";
          p.fillRect(a ? at - 3 : 0, a ? 0 : at - 3, a ? 6 : w, a ? h : 6);
          for (let j = 0; j <= 20; j += 4) {
            p.fillStyle = "#c4ad82";
            p.fillRect(at - 3, (j * h) / 20 - 3, 6, 6);
          }
        }
      }
  });
  const mat = new T.MeshPhongMaterial({
    map,
    emissiveMap: map,
    emissive: 0xa7b0be,
    emissiveIntensity: 0.47,
    shininess: 53,
    specular: 0x766458,
  });
  mat.name = "granite";
  reflectedLight(mat);
  return mat;
}
