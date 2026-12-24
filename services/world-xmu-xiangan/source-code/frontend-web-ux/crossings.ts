import { elevation } from "./elevation";
export type Crossing = {
  id: string;
  from: number[];
  to: number[];
  width: number;
  rise: number;
  spans: number;
  start: number;
  end: number;
  road: number;
};
export const crossings: Crossing[] = [
  {
    id: "Furong",
    from: [50, -150],
    to: [50, -13],
    width: 12,
    rise: 3.85,
    spans: 1,
    start: 27,
    end: 87,
    road: 0.56,
  },
  {
    id: "Plaza",
    from: [140, -301.5],
    to: [350, -301.5],
    width: 14,
    rise: 1.85,
    spans: 3,
    start: 43,
    end: 106,
    road: 0.56,
  },
  {
    id: "Qunxian",
    from: [140, -495],
    to: [228, -505],
    width: 15,
    rise: 1.6,
    spans: 3,
    start: 3,
    end: 84,
    road: 0.22,
  },
  {
    id: "North",
    from: [112, -652],
    to: [170, -666],
    width: 14,
    rise: 0.48,
    spans: 1,
    start: 15,
    end: 48,
    road: 0.22,
  },
];

// The survey gives bank elevations. Across a span the walking datum is
// the arched deck, even where the water is several metres below it.
export function profile(b: Crossing) {
  const [x, z] = b.from,
    [u, v] = b.to;
  const length = Math.hypot(u - x, v - z),
    dx = (u - x) / length,
    dz = (v - z) / length;
  const low = Math.max(0, b.start - 15),
    high = Math.min(length, b.end + 15);
  const h0 = elevation(x, z) + b.road,
    h1 = elevation(u, v) + b.road;
  function height(t: number) {
    const phase = Math.max(0, Math.min(1, (t - low) / (high - low)));
    const base =
      b.id === "Plaza" && t > b.end + 15
        ? elevation(x + dx * t, z + dz * t) + b.road
        : h0 + ((h1 - h0) * t) / length;
    return base + b.rise * Math.sin(Math.PI * phase) ** (b.id === "Furong" ? 1.55 : 2);
  }
  return { x, z, dx, dz, length, height, half: b.width / 2 };
}
const spans = crossings.map(profile);
export function walkingDatum(x: number, z: number, base = elevation) {
  for (const b of spans) {
    const u = x - b.x,
      v = z - b.z,
      t = u * b.dx + v * b.dz;
    if (t >= 0 && t <= b.length && Math.abs(u * b.dz - v * b.dx) < b.half) return b.height(t);
  }
  return base(x, z);
}
