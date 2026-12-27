import { walks } from "./walk-surfaces";
import { approach } from "./campus-approaches";
import { wulaoSigns } from "./wulao-signs";
import { wulaoPath } from "./wulao-path";
import {
  landingCanopyFloor,
  slopeCanopyFloor,
  slopeRockRadius,
  slopeRoofScale,
} from "./wulao-slope-canopy";
import { drawSails } from "./sail-profile";
import { hulishan } from "./hulishan";
import { distantShore } from "./sea-horizon";

import * as T from "three";
import { Campus, disk, post, roof, round } from "./campus";
import { canopy } from "./plants";
import { terrainHeight, seasideLanes } from "./relief";
import { waterLevels } from "./heightmap";
import { span, map, distanceToSegment } from "./geography";
import { segments } from "./terrain";
import { inGateApproach } from "./gate-clearance";
import { GradedPaving } from "./graded-paving";
import { huandaoVerge } from "./huandao-verge";

// Off-campus scenery. The Wulao trail also registers walkable stonework.
export function panorama(c: Campus) {
  c.place();
  c.base = 0;
  sanctuary(c);
  c.base = 0;
  mountain(c);
  if (c.game.bridges) distantShore(c.scene);
  hulishan(c);
  waterfront(c);
  skyline(c);
  c.base = undefined;
  c.place();
}
function tree(c: Campus, x: number, z: number, h: number, palm = false, crownLift = 0) {
  const stem = h + crownLift;
  c.support(x, stem * 0.5, z, h * 0.041, stem, h * 0.041, "#635340", 0, post);
  const base = c.base;
  if (crownLift) c.base = (base ?? terrainHeight(x, z)) + crownLift;
  if (palm) c.fronds(x, z, h / 6, h);
  else c.crown(x, z, h / 3.6, h);
  c.base = base;
}
const spruce = "#35725e",
  stone = "#dfd4bb";
function pavilion(c: Campus, y: number, r: number, tile = spruce) {
  c.add(roof, 0, y + r * 0.18, 0, r, r * 0.36, r * 0.85, tile);
  c.box(0, y, 0, 2 * r, 0.31, r * 1.7, "#a54f22");
  c.box(0, y + r * 0.37, 0, r * 0.64, 0.44, 0.57, "#efe5b5");
  for (const s of [-1, 1]) {
    for (const end of [-1, 1]) {
      c.box(
        s * r * 0.91,
        y + r * 0.054,
        end * r * 0.84,
        r * 0.36,
        0.25,
        0.33,
        "#b98b4c",
        0,
        s * 0.34,
      );
      c.box(s * r * 1.06, y + r * 0.144, end * r * 0.84, r * 0.18, 0.19, 0.23, stone, 0, s * 0.81);
    }
    c.box(s * r * 0.37, y + r * 0.415, 0, r * 0.2, 0.28, 0.31, stone, 0, s * 0.47);
  }
}
function sanctuary(c: Campus) {
  // Keep the real pond footprint. Low granite parapets have a recessed rail.
  c.base = waterLevels[164548746];
  const shore = map.water.find(([id]) => id === 164548746)![1];
  segments([...shore, shore[0]!], (x, z, len, a) => {
    c.place(x, z, a);
    c.box(0, 0.14, 0, len, 0.4, 0.42, "#908979");
    for (const y of [0.55, 0.96]) c.box(0, y, 0, len, 0.095, 0.12, stone);
    for (let i = 0; i < len; i += 2.12) {
      c.box(i - len / 2, 0.68, 0, 0.19, 1.36, 0.19, stone);
      c.add(round, i - len / 2, 1.38, 0, 0.16, 0.17, 0.16, stone);
    }
  });
  for (const s of [-1, 1]) {
    c.place(-853, -703, -0.37);
    // Preserve the established flag footing elevations.
    const datum = c.project(s * 23, 13);
    c.base = terrainHeight(datum.x, datum.z);
    c.add(post, 15 * s, 9, 15, 0.11, 18, 0.11, "#cbb994");
    c.box(15 * s + 1.84, 16.48, 15, 3.7, 2.31, 0.09, "#ce2717");
  }
  for (const [id, h, p] of map.buildings) {
    if (id < 164548742 || id > 164548750) continue;
    const { x, z, w, d } = span(p);
    c.place(x, z, -0.37);
    c.base = terrainHeight(x, z);
    const r = Math.max(w, d) * 0.52;
    // The western hall has orange tiles in the view from the south.
    const tile = id === 164548742 ? "#c7613b" : spruce;
    pavilion(c, h + 1, r, tile);
    if (id === 164548747 || id === 164548750) {
      c.box(0, h + 5, 0, 1.08 * r, 8, 0.9 * r, "#97432c");
      pavilion(c, h + 9, r * 0.75);
    }
  }
  // A short flight rises from the pond apron to the existing temple
  // doors. Outside the central aisle, the trees frame the pagodas.
  c.place(-853, -703, -0.37);
  c.base = terrainHeight(c.ox, c.oz);
  approach(c, 0, 10.45, 15.43, 15.6, c.base + 0.51, 5, "#b5b2a7");
  c.box(0, 0.21, 8.84, 15.6, 0.6, 3.22, "#b5b2a7");
  walks(c).landing(c, 0, 8.84, 15.6, 3.22, c.base + 0.51);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const u = side * (18.4 + 3.6 * j),
        v = 19.1 + 0.68 * Math.cos(j * 3.2);
      const at = c.project(u, v);
      if (c.game.solid(at.x, at.z, 0.47)) continue;
      c.base = terrainHeight(at.x, at.z);
      tree(c, u, v, 4.38 + 0.42 * Math.cos(j * 2.5));
      c.solid(u, v, 0.38, 0.38, 4.4, true);
    }
  }
  c.place();
  const paths = map.roads.filter(([, , , p]) => p.some(([x, z]) => x < -650 && z < -610));
  for (let i = 0; i < 275; i++) {
    const x = -950 + 300 * c.rnd(),
      z = -937 + 251 * c.rnd();
    if ((z > -737 && x > -900 && x < -802) || c.game.solid(x, z, 1.3)) continue;
    if (
      paths.some(([, w, , p]) =>
        p.some((a, j) => j > 0 && distanceToSegment(x, z, a, p[j - 1]!) < w * 0.5 + 1),
      )
    )
      continue;
    c.base = terrainHeight(x, z);
    const size = 5 + 8 * c.rnd();
    if (Math.abs(x + 849) > 10 || z > -918) {
      const floor = slopeCanopyFloor(x, z, size * 0.74);
      const lift = floor === undefined ? 0 : Math.max(0, floor - c.base - size * 0.39);
      tree(c, x, z, size, false, lift);
    }
  }
}
function mountain(c: Campus) {
  // Blend the canopy and exposed granite into the existing low-resolution DEM
  // beyond the north edge. Leave the campus side of the contour at ground level.
  const height = (x: number, z: number) => {
    const rise = Math.max(0, -z - 929);
    const profile = Math.max(0, 1 - ((x + 817) / 522) ** 2);
    const peak = 0.87 + 0.082 * Math.sin(x / 32 + z / 67) + 0.043 * Math.sin(x / 14 - z / 32);
    const distant = profile * Math.min(rise * 0.78, 227, Math.max(0, (610 - rise) * 0.93)) * peak;
    // The inner hillside now belongs to the same height field as the paths.
    return Math.max(terrainHeight(x, z), distant * T.MathUtils.smoothstep(rise, 185, 360));
  };
  const g = new T.PlaneGeometry(1044, 620, 86, 60).rotateX(-Math.PI / 2).translate(-817, 0, -1237);
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)) - 1);
  // The canopy and steps use the actual height field within its extent.
  // Suppress the old coarse surface there so it cannot cover the new mesh.
  for (let i = 0; i < pos.count; i++) if (pos.getZ(i) > -1240) pos.setY(i, -4);
  g.computeVertexNormals();
  c.scene.add(new T.Mesh(g, new T.MeshLambertMaterial({ color: "#436139" })));
  for (let i = 0; i < 1900; i++) {
    const x = -1270 + c.rnd() * 900,
      z = -932 - c.rnd() * 449,
      y = height(x, z);
    if (Math.abs(x + 849) < 22 && z > -1020) continue;
    const rock = i % 22 === 0,
      r = 3.6 + c.rnd() * 8.4;
    const tint = ["#627d3f", "#375937", "#527235", "#6a853f", "#3f622e"][i % 5]!;
    if (rock) {
      const radius = slopeRockRadius(x, z, r);
      if (radius > 0) c.add(round, x, y, z, radius * 1.35, radius * 0.97, radius, "#b7b4a9", i);
      continue;
    }
    const scale = slopeRoofScale(x, z, r);
    if (scale === 0) continue;
    const floor = slopeCanopyFloor(x, z, r) ?? landingCanopyFloor(x, z, r);
    const close = floor !== undefined || scale < 1;
    // Near the walk, crossed foliage leaves gaps and softens the shadow
    // that the distant solid core would cast as a single flat surface.
    if (!close) c.add(round, x, y, z, r * 1.35, r * 0.97, r, tint, i);
    const raised = floor !== undefined && y - 0.97 * r < floor;
    const width = r * 3.1 * scale;
    const cardHeight = r * (raised ? 1.05 : 2.3) * scale;
    const crownY = y + 0.68 * r;
    for (let j = 0; j < (close ? 4 : 3); j++) {
      const pitch = j === 0 ? 0.45 : j === 3 ? 0.78 : 1.1;
      const roll = raised ? (j === 3 ? -0.19 : 0.09) : 0.28;
      // Use the lowest projected corner after both tilts (YXZ).
      const halfY =
        floor === undefined
          ? 0
          : ((width * Math.sin(Math.abs(roll)) + cardHeight * Math.cos(roll)) * Math.cos(pitch)) /
            2;
      const centre = floor === undefined ? crownY : Math.max(crownY, floor + halfY);
      c.add(canopy, x, centre, z, width, cardHeight, 1, tint, i + j * 1.87, roll, pitch);
    }
  }
  wulaoPath(c);
  if (!c.scene.userData.recordLot) wulaoSigns(c);
  // Keep shade to the sides of the stair. The 28 tree and offset
  // samples retain the downstream planting sequence along the coast.
  for (let i = 0; i < 28; i++) {
    const side = i % 2 ? 1 : -1;
    const x = -849 + side * (10.4 + 1.15 * Math.sin(1.76 * i)),
      z = -929 - 2.28 * i;
    c.base = height(x, z);
    const h = 4.08 + c.rnd() * 2.1;
    const offset = 1.2 + c.rnd() * 1.55;
    tree(c, x - side * offset, z, h);
  }
  c.base = 0;
}
function waterfront(c: Campus) {
  const paint = new GradedPaving(c);
  for (const [id, w, , p] of map.roads) {
    if (id !== 1329802045 && id !== 1329802046) continue;
    segments(p, (x, z, len, a) => {
      if (x > 144 || x < -264) return;
      c.place(x, z, a);
      for (let i = 4; i < len; i += 11) {
        const u = i - len / 2,
          v = w * 0.5 + 1.8;
        const at = c.project(u, v);
        if (at.x < -230) continue;
        const h = 6 + c.rnd() * 3;
        // The north lanes follow an exposed bank and the Haibin
        // sidewalk. Its own palm strip leaves both lane mouths clear.
        if (id === 1329802045 && at.x > -197 && at.x < 87) continue;
        // Put the root and crown on the actual verge, above sea level.
        // Leave the boarding apron and the exit of the bus yard open.
        c.base = terrainHeight(at.x, at.z);
        const yard = id === 1329802046 && at.x > 16 && at.x < 136;
        if (yard) {
          // Preserve the random stream used by the next palms.
          for (let k = 0; k < 12; k++) c.rnd();
          c.base = 0;
          continue;
        }
        if (!inGateApproach(at, 2)) tree(c, u, v, h, id === 1329802046);
        if (id === 1329802045)
          for (let j = 0; j < 4; j++) {
            const x = u + j * 2,
              z = v + 0.2;
            if (!inGateApproach(c.project(x, z), 2.5))
              c.add(canopy, x, 1, z, 5, 2.5, 1, "#6d893e", j);
          }
        c.base = 0;
      }
      if (seasideLanes(id, x)) return;
      for (let j = -1; j <= 1; j++)
        for (let i = 0; i < len - 3; i += 7)
          c.box(i - len / 2, 0.018, j * 3, 2.75, 0.013, 0.125, "#f3eee2");
    });
  }
  if (c.game.bridges) huandaoVerge(c, paint);
  paint.finish();
  c.place();
}
function skyline(c: Campus) {
  // Distant city blocks beyond the western edge of the playable area.
  for (let i = 0; i < 230; i++) {
    const x = -1860 - c.rnd() * 1007,
      z = -343 + (x + 1860) * 0.68 - c.rnd() * 490,
      h = 12 + c.rnd() ** 3 * 109;
    c.support(x, h * 0.46, z, 36, h * 1.08, 34, i % 3 ? "#bbbbaf" : "#829397");
    for (let k = 8; k < h; k += 6) c.box(x, k, z, 36.7, 2.6, 34.7, "#466678");
  }
  for (const [id, , p] of map.buildings) {
    if (id !== 564921671 && id !== 564921672) continue;
    const { x, z } = span(p);
    c.place(x, z, 1.17);
    c.base = terrainHeight(x, z);
    c.support(0, 6.8, 0, 52, 13.6, 39, "#a4a8a4", 0, disk);
    for (let j = 0; j < 4; j++) c.add(disk, 0, 3 + j * 3.58, 0, 52.35, 1.48, 39.4, "#4a6f89");
    c.place();
  }
  if (!c.scene.userData.recordLot) drawSails(c, terrainHeight);
}
