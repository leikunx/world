export const furongHouses = [
  // First and third halls present their arcades to opposite sides of the lake.
  [-570.5, -90.6, Math.PI + 0.19, 117.6, 12.6],
  [-467.6, -251.4, -1.391, 127.4, 13.6],
  [-529.9, -389.1, -0.372, 101.2, 14.1],
  [-413.1, -136.7, -1.22, 100.2, 15.5],
] as const;

// Share the schedule with the optional arcade fittings.
export function arcadeBays(width: number) {
  const section = (width - 33) / 2;
  const count = Math.round(section / 3.83);
  return { count, bay: section / count };
}

// The central doors belong to the residences. Reach each public arcade
// through the garden, in the middle of a clear bay at either end.
export const hallLots = [154987227, 154987221, 156166982, 154987217];
const hallKeys = ["b382470", "b382474", "b382487", "b382476"];
export function gardenGates(width: number) {
  const { count, bay } = arcadeBays(width);
  return [5.5 + 1.5 * bay, 5.5 + (count - 1.5) * bay] as const;
}
// The two stairs interrupt each of the eight railings. The planted bed,
// collision, atlas and color viewer must agree at each end of a stair.
export function gardenRail(hall: number, width: number, halfDepth: number) {
  const [entry, exit] = gardenGates(width);
  const start = 5.66;
  return {
    entry,
    exit,
    z: halfDepth + (hall < 3 ? 0.75 : 1.48),
    spans: [
      [start, entry - 1.46],
      [entry + 1.46, exit - 1.46],
      [exit + 1.46, start + (width - 33) / 2 - 0.36],
    ] as const,
  };
}

export function arcadeVisit(key: string) {
  const i = hallKeys.indexOf(key);
  if (i < 0) return;
  const [x, z, a, w, d] = furongHouses[i]!;
  const c = Math.cos(a),
    s = Math.sin(a),
    u = gardenGates(w)[0];
  const at = (v: number) => [x + c * u + s * v, z - s * u + c * v];
  const name = "芙蓉" + (i + 1);
  return {
    walk: at(d / 2 + 4.45),
    look: at(d / 2 - 1),
    pitch: -0.036,
    access: {
      label: "可走连廊",
      hint: "上台阶后沿右侧柱廊走，在另一端下楼回到花园。宿舍正门关闭。",
    },
    aliases: [name + "连廊", name + "号楼连廊", "芙蓉楼群底部连廊", "芙蓉楼群拱廊"],
  };
}

// The two rows of palms follow the straight section of OSM 300460812.
// Reserve the same opening in the high-altitude procedurally planted canopy.
export function palmAxis(v: number) {
  return (0.5 * (55.8 - v)) / 43.1;
}
const [originX, originZ, bearing] = furongHouses[0],
  co = Math.cos(bearing),
  si = Math.sin(bearing);
export function firstWalk(x: number, z: number, radius: number) {
  if (x < -622 || x > -542 || z < -174 || z > -91) return false;
  const dx = x - originX,
    dz = z - originZ;
  const u = dx * co - dz * si,
    v = dx * si + dz * co;
  if (v < 15 || v > 66) return false;
  // The two ranks stand in an open strip of lawn, bordered by tall
  // broadleaf trees. Keep the lawn visible down to the fork (091).
  const lawn = v < 24 ? 3.85 : Math.min(10.4, 3.85 + (v - 24) * 0.54);
  return Math.abs(u - palmAxis(v)) < lawn + radius;
}

// Keep random roadside trees off the paved fourth-hall plaza. The two
// planted beds next to the arcade have their own surveyed trees.
const [fourthX, fourthZ, fourthYaw] = furongHouses[3],
  cq = Math.cos(fourthYaw),
  sq = Math.sin(fourthYaw);
export function onFurongPlaza(x: number, z: number, r = 0) {
  const dx = x - fourthX,
    dz = z - fourthZ;
  const u = dx * cq - dz * sq,
    v = dx * sq + dz * cq;
  return v > 11 - r && v < 34.9 + r && Math.abs(u) < Math.min(24, 6.71 + 1.53 * (v - 11)) + r;
}
