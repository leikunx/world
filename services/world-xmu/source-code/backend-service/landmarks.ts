// Local metres, east and south of 118.100° E, 24.437° N. Markers sit on public-facing approaches.
// The API ships without the scene files. The pin follows dockOrigin in training-dock.ts.
export const waterSportsCenter = {
  x: 83.69332,
  z: -339.62314,
  name: "水上运动中心",
  en: "Water Sports Center",
};
// School directory b389900, west forecourt between the approach and the first riser.
export const artsArrival = { x: 439.02, z: 407.79 };
// Dataset 143 and campus entry b392915. The former pin was in the staff
// housing precinct. Keep index 17 and share the public side of the main gate.
export const haiyunStudentIndex = 17;
export const haiyunStudentKey = "stop-" + haiyunStudentIndex;
export const haiyunStudentGate = { x: 1181, z: -368, yaw: 1.84 };
const haiyunGateSin = Math.sin(haiyunStudentGate.yaw);
const haiyunGateCos = Math.cos(haiyunStudentGate.yaw);
export const haiyunStudentArrival = {
  x: haiyunStudentGate.x + 4 * haiyunGateSin,
  z: haiyunStudentGate.z + 4 * haiyunGateCos,
};

export function haiyunStudentApproach(x: number, z: number) {
  const dx = x - haiyunStudentGate.x;
  const dz = z - haiyunStudentGate.z;
  const front = dx * haiyunGateSin + dz * haiyunGateCos;
  const across = dx * haiyunGateCos - dz * haiyunGateSin;
  return front >= 2.4 && front <= 7.5 && Math.abs(across) <= 3.5;
}

// The workstation emits only the doorway frame with the passport table.
// Both the local stamp picker and the standalone API use the same bounds.
export type StampPorch = {
  x: number;
  z: number;
  sin: number;
  cos: number;
  start: number;
  end: number;
  halfWidth: number;
};
export function inStampPorch(porch: StampPorch, x: number, z: number) {
  const dx = x - porch.x,
    dz = z - porch.z;
  const front = dx * porch.sin + dz * porch.cos;
  const across = dx * porch.cos - dz * porch.sin;
  return front >= porch.start && front <= porch.end && Math.abs(across) <= porch.halfWidth;
}

// Use the same rounded frontage for walking controls and the hall stamp.
// u is the absolute east-west offset, v points out of the two south doors.
export function insideFirstHall(u: number, v: number) {
  if (u > 22 || v < -12) return false;
  if (v <= 12) return true;
  // The central facade follows tangent segments. Both deep side openings
  // continue into the first hall past the line of the main floor slab.
  if (u <= 12.24 + 1.36) {
    const x = Math.min(4, Math.round(u / 2.72)) * 2.72;
    const curve = 12 + 2.4 * (x / 12.24) ** 2;
    if (v <= curve + ((u - x) * (4.8 * x)) / 12.24 ** 2) return true;
  }
  return v <= 15 && Math.abs(u - 17.25) <= 1.69;
}

export const firstDiningStamp = "b390040";
export function firstDiningApproach(hall: { x: number; z: number }, x: number, z: number) {
  const u = Math.abs(x - hall.x),
    v = z - hall.z;
  return insideFirstHall(u, v) || (v >= 15 && v <= 20.25 && Math.abs(u - 17.25) < 1.69);
}

export const stops = [
  { x: -745.8, z: -510, name: "大南校门", en: "Danan Gate" },
  { x: -541, z: -241, name: "芙蓉湖", en: "Furong Lake" },
  { x: -729, z: 37, name: "建南大会堂", en: "Jiannan Hall" },
  { x: -845, z: -612, name: "南普陀寺", en: "Nanputuo Temple" },
  { x: -1519, z: -113, name: "世茂双子塔", en: "Twin Towers" },
  { x: -276, z: 256, name: "白城沙滩", en: "Baicheng Beach" },
  { x: -721, z: -321, name: "颂恩楼", en: "Song’en Tower" },
  { x: -734.5, z: 94.7, name: "上弦场", en: "Shangxian Field" },
  { x: -1160.8, z: -308.2, name: "群贤校门", en: "Qunxian Gate" },
  { x: -986.5, z: -228.8, name: "群贤楼群", en: "Qunxian Complex" },
  { x: -283.3, z: 155, name: "白城校门", en: "Baicheng Gate" },
  { x: -974.7, z: -92.8, name: "演武场", en: "Yanwu Field" },
  { x: -493.5, z: -98.7, name: "三家村广场", en: "Sanjia Village" },
  { x: -102.5, z: -319.3, name: "情人谷", en: "Siyuan Valley" },
  { ...artsArrival, name: "艺术学院", en: "College of Arts" },
  { x: 245, z: 230, name: "法学院", en: "School of Law" },
  { x: -210, z: -114, name: "芙蓉隧道", en: "Furong Tunnel" },
  { ...haiyunStudentArrival, name: "厦大学生公寓", en: "Student Apartments" },
  { x: 854, z: 449, name: "厦大海韵校区", en: "Haiyun Campus" },
  waterSportsCenter,
];
// Include the outermost modeled buildings and enough room to approach their eaves.
export const bounds = { west: -2250, east: 1650, north: -1120, south: 715 };

// Match the door axis in architecture.ts and the steps and towers in panorama.ts.
export const nanputuoFrame = { x: -853, z: -703, axis: -0.37 };
const nanputuoCos = Math.cos(nanputuoFrame.axis);
const nanputuoSin = Math.sin(nanputuoFrame.axis);

export const nanputuoIndex = 3;
export const nanputuoKey = "stop-" + nanputuoIndex;
const nanputuoName = stops[nanputuoIndex]!.name;

// Pond 164548746 in siming.json, clockwise in world X/Z. Keep the check
// in the shared passport service without loading the entire campus map.
const shore: [number, number][] = [
  [-874.5, -647.6],
  [-842.9, -635.3],
  [-830.7, -668.9],
  [-862.8, -681.1],
];
const banks = shore.map(([x, z], i) => {
  const [u, v] = shore[(i + 1) % shore.length]!;
  const length = Math.hypot(u - x, v - z);
  return { x, z, nx: (z - v) / length, nz: (u - x) / length };
});

export const nanputuoBounds = { west: -900, south: -627, east: -820, north: -705 };
const eastBankOutline = "osm-1520559235";
const stepsOutline = "osm-164548745";
const westOutline = "osm-1520559236";

const pond = { label: nanputuoName + " · 池畔", reserved: [eastBankOutline] };
const court = {
  label: nanputuoName + " · 前场",
  reserved: [stepsOutline, westOutline, eastBankOutline],
};
const steps = { label: nanputuoName + " · 山门台阶", reserved: [stepsOutline] };
const tower = { label: nanputuoName + " · 西侧塔前", reserved: [westOutline] };

export const nanputuoNeighbors: ReadonlySet<string> = new Set(court.reserved);

export function nanputuoApproach(x: number, z: number) {
  const { west, east, north, south } = nanputuoBounds;
  if (x < west || x > east || z < north || z > south) return;
  const dx = x - nanputuoFrame.x;
  const dz = z - nanputuoFrame.z;
  const across = dx * nanputuoCos - dz * nanputuoSin;
  const front = dx * nanputuoSin + dz * nanputuoCos;
  if (front < 7 || front > 66) return;

  let fromBank = -Infinity;
  for (const bank of banks) {
    fromBank = Math.max(fromBank, (x - bank.x) * bank.nx + (z - bank.z) * bank.nz);
  }
  if (fromBank < 0) return;

  if (front <= 20 && Math.abs(across) <= 16) return steps;
  // The west side narrows toward the pond and leaves the separate footprint's
  // published walking point outside the temple approach.
  if (front <= 35 && across <= -6 && across >= -23 - Math.max(0, 20 - front)) return tower;
  if (front >= 15 && front < 24 && across >= -8 && across <= 37) return court;
  if (fromBank <= 6) return pond;
}
