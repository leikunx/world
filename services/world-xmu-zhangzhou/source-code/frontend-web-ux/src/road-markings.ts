import { roadNames, nanyangScreen, xuerenRail } from "./site-plan";
import { avenues, campusBend, campusExit, nanguang, southStreets, tunnelWarning } from "./avenues";
import { Finish as F, type Pieces } from "./kit";
import { Surface, type Land } from "./land";
import type { Plant } from "./plantings";
import { local } from "./survey";

// ZRH-0590/0620, 1510, 1890/1920. Northbound stations, not
// measurements. Do not mirror the observed arrows into the other lane.
export const junctions = [-204, 195, 361] as const;
const paint = 0xeeeae0;
function streetEdges(b: Pieces) {
  const s = nanyangScreen,
    r = xuerenRail;
  b.frame(s);
  b.box(0, 0.287, 0, s.w, 0.574, s.d, 0xd1cbc2, F.Stone);
  b.box(0, 1.56, 0, 0.749, 2.02, 0.69, 0x883e2e, F.Brick);
  // The recessed upper band and the cap are visible above the
  // horizontal pale brick joints. Aperture pitch is an estimate.
  b.box(0, 2.71, 0, 0.763, 0.32, 0.717, 0x79382b, F.Brick);
  b.tier(1);
  for (let i = 0; i <= 5; i++) b.box(0, 0.581 + 0.389 * i, 0, 0.77, 0.028, 0.71, 0xd9d1b6, F.Stone);
  b.tier(2);
  for (const side of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      b.box(
        i * 0.141,
        2.712,
        side * 0.36,
        0.093,
        0.143,
        0.014,
        0x392622,
        F.Brick,
        0,
        0,
        Math.PI / 4,
      );
      b.box(side * 0.382, 2.712, i * 0.13, 0.014, 0.143, 0.093, 0x392622, F.Brick, 0, Math.PI / 4);
    }
  }
  b.frame({ ...r, yaw: 0 }, 1);
  for (let i = 0; i < r.count; i++) {
    const u = i * r.spacing;
    b.post(u, r.h / 2, 0, 0.118, r.h, 0xe7e3d4);
    b.post(u, 0.127, 0, 0.143, 0.254, 0xbcbaae, F.Stone);
    if (i) b.box(u - r.spacing / 2, 0.638, 0, r.spacing, 0.054, 0.06, 0xdadacb, F.Steel);
  }
  b.frame();
}
function jiageng(b: Pieces) {
  const stripe = (x: number, z: number, w: number, d: number, angle = 0) =>
    b.box(x, 0.019, z, w, 0.021, d, paint, F.Paint, angle);
  function arrow(x: number, left: boolean, forward = true) {
    b.frame({ x, z: 141.71, yaw: 0 }, 1);
    stripe(forward ? -0.535 : -1.285, 0, forward ? 3.09 : 1.59, 0.233);
    if (forward) b.put("arrowhead", 1.56, 0.019, 0, 1.16, 0.022, 0.866, paint, F.Paint);
    if (left) {
      stripe(-0.12, -0.36, 1.28, 0.199, 0.584);
      b.put("arrowhead", 0.56, 0.019, -0.927, 0.728, 0.022, 0.927, paint, F.Paint, 1.081);
    }
  }
  for (const x of junctions) {
    arrow(x - 21, true);
    b.frame({ x: x - 14.4, z: 141.8, yaw: 0 }, 1);
    stripe(0, 0, 0.28, 3.36);
    b.frame({ x: x - 41.3, z: 141.74, yaw: 0 }, 1);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) stripe(s * 0.72, t * 0.339, 1.61, 0.136, s * t * 0.443);
    // The disks and rectangular grates have distinct sizes and finishes.
    for (const [dx, side] of [
      [-17.42, 1.07],
      [1.68, 0.57],
      [4.25, 1.9],
    ] as const) {
      b.frame({ x: x + dx, z: 140 + side, yaw: 0 }, 2);
      b.post(0, 0.014, 0, 0.737, 0.027, 0x484540, F.Steel);
      b.post(0, 0.027, 0, 0.62, 0.009, 0x353635, F.Steel);
    }
  }
  // The plaza interrupts lane paint. A directional bend precedes the
  // paving, then a straight arrow after the bicycle stands.
  arrow(-76, true, false);
  arrow(-166, false);
  arrow(82, false);
  // ZRH-1920. This shallow rubber strip sits before the Nanqiao turn.
  b.frame({ x: 345.17, z: 140, yaw: 0 }, 1);
  for (let i = 0; i < 26; i++)
    b.box(
      0,
      0.02,
      (i - 12.5) * 0.249,
      0.389,
      0.038,
      0.249,
      i % 2 === 0 ? 0xc78a36 : 0x333638,
      F.Paint,
    );
  b.frame();
}

function atHill(b: Pieces, land: Land) {
  for (const road of southStreets) {
    // Locate the ends of each chord before fitting the edge stripe.
    // Do not continue the line into a branch or across the tunnel slab.
    const n = Math.ceil(road.length / 2.61);
    const step = road.length / n;
    for (let i = 0; i < n; i++) {
      const t = step * (i + 0.5),
        p = road.at(t);
      if (road.inJunction(p, 0.77) || land.at(p.x, p.z) !== Surface.Asphalt) continue;
      // The 75 cm terrain grid can oscillate at the edge of a curved
      // street. Fit a chord between actual offset endpoints and check a
      // full shoulder away from the centre to find branching lanes.
      function chord(offset: number) {
        const a = road.at(i * step, offset),
          c = road.at((i + 1) * step, offset);
        b.frame(
          { x: (a.x + c.x) * 0.5, z: (a.z + c.z) * 0.5, yaw: Math.atan2(a.z - c.z, c.x - a.x) },
          1,
        );
        return Math.hypot(a.x - c.x, a.z - c.z);
      }
      if (road !== nanguang || t < 300 || i % 2 === 0) {
        const w = chord(0);
        b.box(0, 0.012, 0, w + 0.012, 0.014, 0.118, paint, F.Paint);
      }
      for (const sign of [-1, 1]) {
        const r = sign * (road.width * 0.5 - 0.192);
        const v = local(p, 0, r + sign * 1.91);
        if (land.at(v.x, v.z) === Surface.Asphalt) continue;
        const w = chord(r);
        b.box(0, 0.014, 0, w + 0.008, 0.018, 0.102, paint, F.Paint);
        // The blue shoulder is visible only along the wooded cut.
        b.box(
          0,
          0.07,
          sign * 0.394,
          w - 0.012,
          0.141,
          0.217,
          road === campusBend && sign < 0 && t < 189 ? 0x637d92 : 0x9e9c96,
          F.Stone,
        );
        if (i % 11 !== 5) continue;
        b.tier(2);
        b.box(0, 0.027, 0, 0.687, 0.032, 0.393, 0x565457, F.Steel);
        for (let slat = -3; slat <= 3; slat++)
          b.box(0.087 * slat, 0.046, 0, 0.049, 0.008, 0.334, 0x272526, F.Steel);
      }
      if (i % 15 === 10) {
        b.frame(road.at(t, road === nanguang ? 1.86 : -1.86), 2);
        b.post(0, 0.009, 0, 0.689, 0.015, 0x4d4846, F.Steel);
        b.post(0, 0.018, 0, 0.582, 0.005, 0x383737, F.Steel);
      }
    }
  }
  b.frame(tunnelWarning, 1);
  b.post(0, 1.64, 0, 0.098, 3.28, 0x817e76);
  b.post(0, 0.08, 0, 0.177, 0.16, 0x787676, F.Stone);
  b.put("drum", 0, 2.246, 0.073, 0.738, 0.066, 0.738, 0x777676, F.Steel, 0, Math.PI / 2);
  b.put("drum", 0, 2.246, 0.107, 0.715, 0.02, 0.715, 0xc12620, F.Paint, 0, Math.PI / 2);
  // ZSH-3440. On leaving the south portal the raised kerbs continue
  // past three transverse lines before the dormitory junction.
  for (const t of [34, 35.5, 37]) {
    b.frame(campusExit.at(t), 1);
    b.box(0, 0.022, 0, 0.205, 0.02, 6.18, paint, F.Paint);
  }
  b.frame();
}
// Other streets use the common paint in Y21-76. They are not surveys.
export function roads(b: Pieces, land: Land, plants: readonly Plant[]) {
  jiageng(b);
  streetEdges(b);
  atHill(b, land);
  for (const road of avenues) {
    if (road.name.startsWith("凌波路")) continue;
    const main = road.name.startsWith("嘉庚大道");
    const n = Math.ceil(road.length / 3);
    for (let i = 0; i < n; i++) {
      const step = road.length / n,
        pos = road.at(step * (i + 0.5));
      if (land.at(pos.x, pos.z) !== Surface.Asphalt) continue;
      // ZCC-1090/1110, at the Zhongqu dining entrance. This is a
      // single unmarked service lane. Avoid carrying a painted
      // centreline or raised stones through an intersecting path.
      const dining = road.name === "紫荆路" && pos.x > 394 && pos.x < 465;
      if (dining) {
        if (!road.inJunction(pos, 0.06)) {
          for (const side of [-1, 1]) {
            const lateral = side * (road.width * 0.5 + 0.051);
            const a = road.at(i * step, lateral),
              c = road.at((i + 1) * step, lateral);
            b.frame(
              { x: (a.x + c.x) * 0.5, z: (a.z + c.z) * 0.5, yaw: Math.atan2(a.z - c.z, c.x - a.x) },
              1,
            );
            b.box(
              0,
              0.061,
              0,
              Math.hypot(c.x - a.x, c.z - a.z) - 0.008,
              0.122,
              0.164,
              0xc3c2b9,
              F.Stone,
            );
          }
        }
        if (i === 22 || i === 34) {
          for (const r of [-1.46, 0.52]) {
            b.frame({ ...local(pos, 0, r), yaw: pos.yaw }, 2);
            b.post(0, 0.012, 0, 0.672, 0.02, 0x474747);
            b.post(0, 0.022, 0, 0.593, 0.006, 0x393d40);
          }
        }
        continue;
      }
      const observed = main && pos.x > -476 && pos.x < 616;
      // The eastern kerb continues opposite all three T junctions.
      const sports = road.name === "体育路" && pos.z > -77;
      // ZNR-4340, ZNQ-4390: light side stripes, raised stone
      // edge and paired covers along the courts on Zhishan Avenue.
      const athletics = road.name === "至善大道运动段" && pos.x < 629;
      const wooded = road.name === "自强大道丰庭段" && pos.x < 691;
      if ((observed && Math.abs(pos.x) > 56) || sports || wooded || athletics) {
        b.frame(pos, 1);
        for (const side of [-1, 1]) {
          if (
            road.inJunction(pos, 1) &&
            (wooded || sports || athletics || side < 0 || pos.x < -455 || pos.x > 600)
          )
            continue;
          const r = side * (road.width * 0.5 - 0.256);
          if (!sports) b.box(0, 0.014, r, step + 0.008, 0.018, 0.128, paint, F.Paint);
          b.box(
            0,
            0.075,
            side * (road.width * 0.5 + 0.225),
            step - 0.012,
            0.15,
            0.21,
            0xaaa9a4,
            F.Stone,
          );
        }
      }
      if (road.inJunction(pos, 2)) continue;
      if (Math.abs(pos.x) < 72 && pos.z > 130) continue;
      b.frame(pos, 1);
      if (!sports)
        b.box(
          0,
          0.016,
          0,
          step + 0.017,
          0.022,
          observed ? 0.128 : 0.099,
          observed ? paint : 0xe4dfcf,
          F.Paint,
        );
      // Keep pairs together. The service paths interrupt the regular
      // spacing. Offset the two covers along the lane in ZNQ-4390.
      if (athletics && i % 14 === 7) {
        for (const r of [-1.23, 1.26]) {
          b.frame({ ...local(pos, r * 0.717, r), yaw: pos.yaw }, 2);
          b.post(0, 0.01, 0, 0.677, 0.016, 0x605c56);
          b.post(0, 0.019, 0, 0.588, 0.006, 0x414043);
        }
      }
      if (i % 8 !== 0) continue;
      b.frame(pos, 1);
      for (const s of [-1, 1]) {
        const r = s * (road.width * 0.5 - (observed ? 0.18 : 0.24)),
          at = local(pos, 0, r);
        if (land.at(at.x, at.z) !== Surface.Asphalt) continue;
        // Flush storm drains sit below the kerb on both sides.
        b.tier(2);
        b.box(
          0,
          observed ? 0.024 : 0.016,
          r,
          0.71,
          observed ? 0.029 : 0.024,
          observed ? 0.433 : 0.324,
          observed ? 0x444345 : 0x666860,
          F.Steel,
        );
        for (let k = -3; k <= 3; k++)
          b.box(
            k * 0.093,
            observed ? 0.041 : 0.03,
            r,
            0.057,
            0.01,
            observed ? 0.346 : 0.235,
            0x222725,
            F.Steel,
          );
      }
    }
  }
  for (const p of roadNames) {
    b.frame(p);
    b.box(0, 0.317, 0, 0.694, 0.634, 0.694, 0xb7b6ae, F.Stone);
    b.box(0, 1.69, 0, 0.622, 2.109, 0.622, 0x843727, F.Brick);
    b.box(0, 2.76, 0, 0.654, 0.065, 0.654, 0x4a372d, F.Steel);
  }
  for (const sign of [-1, 1]) {
    for (let z = -83; z < 136; z += 1.5) {
      if ([-45, 2, 73, 134].some((v) => Math.abs(z - v) < 5.7)) continue;
      b.frame({ x: 361 + sign * 3.84, z, yaw: 0 }, 1);
      b.box(0, 0.084, 0, 0.24, 0.168, 1.485, 0xb5b6af, F.Stone);
    }
  }
  // The kerb follows the apron, with flush gaps on the two
  // continuations from the diagonal crossing. Heights are estimates.
  for (let t = -15; t < 24; t++) {
    if ((t >= -5 && t <= 3) || (t >= 12 && t <= 15)) continue;
    const pitch = t >= 0 ? 0.341 : 0.121;
    const mean = t + 0.5;
    b.frame({ x: 819.76 + pitch * mean, z: -166 - mean, yaw: Math.atan2(1, pitch) }, 1);
    b.box(0, 0.046, 0, Math.hypot(1, pitch) - 0.016, 0.092, 0.228, 0x6b6965, F.Stone);
  }
  // North dining hall, the long transverse stripes in ZNR-3280
  // and the perpendicular crossing towards the track in ZNQ-3460.
  // Trim each end independently on this broad, curved junction.
  for (const [x, z, yaw, width, count] of [
    [820.1, -175.2, 1.156, 13.6, 12],
    [804, -163.27, 0, 5.18, 4],
  ] as const) {
    const at = { x, z, yaw };
    b.frame(at, 1);
    for (let i = -count; i <= count; i++) {
      let lo = Infinity,
        hi = -Infinity;
      const u = i * 0.765;
      for (let v = -width / 2; v < width / 2; v += 0.17) {
        const q = local(at, u, v);
        if (land.at(q.x, q.z) !== Surface.Asphalt) continue;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      if (hi - lo > 1.77)
        b.box(u, 0.016, (lo + hi) / 2, 0.373, 0.018, hi - lo - 0.19, paint, F.Paint);
    }
  }
  // Painted transverse bands terminate at the curb. The centre of every
  // three-way junction is kept clear between the incoming marks.
  for (const [x, z, yaw] of [
    [-204, 130, 0],
    [195, 130, 0],
    [361, 130, 0],
    [-204, -92, 0],
    [195, -91, 0],
    [361, -78, 0],
    [620, -78, 0],
    ...junctions.flatMap((cx) =>
      [-1, 1].map((sign) => [cx + 11.6 * sign, 140, Math.PI / 2] as const),
    ),
    [374, -88, Math.PI / 2],
    [608, -88, Math.PI / 2],
  ] as const) {
    const p = { x, z, yaw };
    b.frame(p, 1);
    for (let i = -4; i <= 4; i++) {
      const q = local(p, i * 0.76, 0);
      if (land.at(q.x, q.z) === Surface.Asphalt)
        b.box(i * 0.76, 0.022, 0, 0.38, 0.021, 2.74, 0xd7d3c6, F.Paint);
    }
  }
  // White edging follows the ellipse of the science forecourt, interrupted
  // where a side path reaches the grass. Kerb height is an estimate.
  for (let i = 0; i < 124; i++) {
    const t = -1.685 + i * 0.0249;
    const x = -20 + 27.67 * Math.cos(t),
      z = -415 + 39.63 * Math.sin(t);
    if (land.at(x, z) === Surface.Asphalt) continue;
    b.frame({ x, z, yaw: Math.atan2(-39.63 * Math.cos(t), -27.67 * Math.sin(t)) }, 2);
    const length = 0.0249 * Math.hypot(39.63 * Math.cos(t), 27.67 * Math.sin(t));
    b.box(0, 0.065, 0, length + 0.012, 0.13, 0.174, 0xd4cec0, F.Stone);
  }
  for (const tree of plants) {
    if (tree.stakes) {
      // J23-28. Three inclined stakes meet at the binding, with bases
      // individually set on the triangular surface of the grass bank.
      for (let i = 0; i < 3; i++) {
        const yaw = tree.direction + (Math.PI * 2 * i) / 3;
        const u = { ...tree, yaw };
        b.frame(u, 2);
        const foot = local(u, 0, 0.437);
        const y = land.ground(foot.x, foot.z) - 0.036;
        const rise = tree.y + 1.236 - y;
        b.box(
          0,
          y + rise * 0.5,
          0.244,
          0.054,
          Math.hypot(0.386, rise),
          0.054,
          0x745038,
          F.Timber,
          0,
          -Math.atan2(0.386, rise),
        );
      }
      b.post(0, tree.y + 1.212, 0, 0.207, 0.086, 0x594332);
    }
    if (
      !tree.avenue ||
      land.at(tree.x, tree.z) === Surface.Grass ||
      land.at(tree.x, tree.z) === Surface.Forest
    )
      continue;
    b.frame({ ...tree, yaw: tree.avenue.yaw }, 2);
    b.box(0, 0.007, 0, 1.46, 0.021, 1.46, 0x514032, F.Timber);
    for (const s of [-1, 1]) {
      b.box(0, 0.027, 0.763 * s, 1.66, 0.079, 0.12, 0xc5b9a5, F.Stone);
      b.box(0.763 * s, 0.027, 0, 0.12, 0.079, 1.41, 0xc5b9a5, F.Stone);
    }
  }
  b.frame();
}
