import { table } from "./social-table";
import {
  firstDiningApproach,
  firstDiningStamp,
  inStampPorch,
  type StampPorch,
  haiyunStudentApproach,
  haiyunStudentArrival,
  haiyunStudentKey,
  nanputuoApproach,
  nanputuoBounds,
  nanputuoKey,
  nanputuoNeighbors,
} from "./landmarks";
export type Point3 = { x: number; z: number; y: number };
export const sites = table.rows.map(
  ([key, name, kind, x, z, walkX, walkZ, ceiling, doors, outline]) => ({
    key,
    name,
    kind,
    ...(key === haiyunStudentKey
      ? { ...haiyunStudentArrival, walkX: haiyunStudentArrival.x, walkZ: haiyunStudentArrival.z }
      : { x, z, walkX, walkZ }),
    ceiling,
    doors: key === haiyunStudentKey ? [] : doors,
    outline,
  }),
);
export type Site = (typeof sites)[number];
export const byKey = new Map(sites.map((s) => [s.key, s]));
export const legacySites = table.legacy;
export const siteById = (k: string) => byKey.get(k) ?? byKey.get(table.aliases[k]!);
// Index only the cells intersecting an approach or a footprint. The player
// picks the closest of a handful of neighbours regardless of campus size.
const grid = new Map<number, Set<Site>>();
const cell = (x: number) => Math.floor(x / 64);
const key = (i: number, j: number) => i * 4096 + j;
function cover(s: Site, x: number, z: number, u = x, v = z) {
  for (let i = cell(x - 22); i <= cell(u + 22); i++) {
    for (let j = cell(z - 22); j <= cell(v + 22); j++) {
      const k = key(i, j);
      if (!grid.has(k)) grid.set(k, new Set());
      grid.get(k)!.add(s);
    }
  }
}
for (const s of sites) {
  if (s.key === nanputuoKey) {
    const { west, north, east, south } = nanputuoBounds;
    cover(s, west, north, east, south);
  }
  cover(s, s.walkX, s.walkZ);
  cover(s, s.x, s.z);
  for (let i = 0; i < s.doors.length; i += 2) cover(s, s.doors[i]!, s.doors[i + 1]!);
  if (s.outline.length) {
    const x = s.outline.filter((_, i) => i % 2 === 0),
      z = s.outline.filter((_, i) => i % 2 === 1);
    cover(s, Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z));
  }
}
function containsPorch(porch: StampPorch | StampPorch[], { x, z }: Point3) {
  return Array.isArray(porch)
    ? porch.some((area) => inStampPorch(area, x, z))
    : inStampPorch(porch, x, z);
}

const isWestDistrict = (key: string) => key.startsWith("seaside-W");
function atWestPorch(p: Point3) {
  for (const site of grid.get(key(cell(p.x), cell(p.z))) ?? []) {
    if (!isWestDistrict(site.key) || p.y > site.ceiling) continue;
    const porch = table.porches[site.key];
    if (porch && containsPorch(porch, p)) return true;
  }
  return false;
}

export function metres(s: Site, p: Point3) {
  const { x, z } = p;
  if (p.y > s.ceiling) return Infinity;
  if (s.key === firstDiningStamp) return firstDiningApproach(table.firstHall, x, z) ? 0 : Infinity;
  const porch = table.porches[s.key];
  if (porch) return containsPorch(porch, p) ? 0 : Infinity;
  // A legacy radius cannot claim a different west building from a modeled doorway.
  if (isWestDistrict(s.key) && atWestPorch(p)) return Infinity;
  if (s.key === haiyunStudentKey) return haiyunStudentApproach(x, z) ? 0 : Infinity;
  if (s.key === nanputuoKey || nanputuoNeighbors.has(s.key)) {
    const approach = nanputuoApproach(x, z);
    if (approach) {
      if (s.key === nanputuoKey) return 0;
      if (approach.reserved.includes(s.key)) return Infinity;
    }
  }
  const dist = (u: number, v: number) => (x - u) ** 2 + (z - v) ** 2;
  let best = Math.min(dist(s.walkX, s.walkZ), dist(s.x, s.z));
  for (let i = 0; i < s.doors.length; i += 2)
    best = Math.min(best, dist(s.doors[i]!, s.doors[i + 1]!));
  const a = s.outline;
  let inside = false;
  for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
    const u = a[i]!,
      v = a[i + 1]!,
      h = a[j]!,
      k = a[j + 1]!,
      dx = h - u,
      dz = k - v;
    if (v > z !== k > z && x < u + (dx * (z - v)) / dz) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - u) * dx + (z - v) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, dist(u + t * dx, v + t * dz));
  }
  return inside ? 0 : Math.sqrt(best);
}
export const stampRange = 18;
export function around(p: Point3) {
  const matches: { site: Site; d: number }[] = [];
  for (const site of grid.get(key(cell(p.x), cell(p.z))) ?? []) {
    const d = metres(site, p);
    if (d <= stampRange) matches.push({ site, d });
  }
  return matches.sort(
    (a, b) =>
      a.d - b.d || Number(a.site.key.startsWith("osm-")) - Number(b.site.key.startsWith("osm-")),
  );
}
