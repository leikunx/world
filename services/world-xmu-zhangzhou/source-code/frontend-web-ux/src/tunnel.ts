// 088. The signed longitudinal coordinate goes towards the teaching area.
// The lower deck and the wooded surface share XZ but have separate support.
import site from "../../../data/survey/foothills.json";
export const bore = site.bore;
const c = Math.cos(bore.yaw),
  s = Math.sin(bore.yaw);
export const length = 150,
  clear = 7,
  halfRoad = 3.3,
  inner = 4.64,
  base = 0.036;
export function tunnelPoint(t: number, r = 0) {
  return { x: bore.x - t * s + r * c, z: bore.z - t * c - r * s };
}
// Lamp, low plinth and two banners are outside the shoulder.
export const portalLights = [
  [-83.7, -4.93],
  [84.2, 4.87],
  [103, -4.7],
  [102, 5.67],
].map(([t, r]) => ({ ...tunnelPoint(t!, r!), sign: Math.sign(r!) }));
export function localToBore(x: number, z: number) {
  const dx = x - bore.x,
    dz = z - bore.z;
  return { t: -dx * s - dz * c, r: dx * c - dz * s };
}
export function section(x: number, z: number) {
  const dx = x - bore.x,
    dz = z - bore.z;
  if (Math.abs(dx) > 81 || Math.abs(dz) > 71) return;
  const { t, r } = localToBore(x, z);
  if (Math.abs(t) > length / 2 + 0.26 || Math.abs(r) > 24) return;
  return { t, r };
}

export function ceiling(r: number) {
  return base + clear - 4.65 + Math.sqrt(Math.max(0, 4.65 ** 2 - r * r));
}

export const acrossCap = 32,
  alongCap = 100;
const stepR = 48 / acrossCap,
  stepT = length / alongCap;
export function capVertex(i: number, j: number) {
  const r = i * stepR - 24,
    t = j * stepT - 75;
  // Exposed stone at either mouth, with increasing cover towards the ridge.
  // Only length and clear height are dimensioned in the completion notice.
  const cover = Math.min(1, Math.max(0, (75 - Math.abs(t)) / 43));
  const high = 9.35 + cover * (11.4 + 0.038 * t - 0.13 * r + 1.13 * Math.sin(0.147 * t + 0.16 * r));
  const side = Math.min(1, Math.max(0, (Math.abs(r) - 5.5) / 18.5));
  return high * (1 - side ** 1.38) - 0.13 * side;
}

// Use the same two triangles on every cap cell for rendering and support.
export function capLevel(t: number, r: number) {
  const u = (r + 24) / stepR,
    v = Math.min(length, Math.max(0, t + 75)) / stepT;
  const i = Math.min(acrossCap - 1, Math.floor(u)),
    j = Math.min(alongCap - 1, Math.floor(v));
  const a = u - i,
    b = v - j;
  return a + b <= 1
    ? (1 - a - b) * capVertex(i, j) + a * capVertex(i + 1, j) + b * capVertex(i, j + 1)
    : (a + b - 1) * capVertex(i + 1, j + 1) +
        (1 - b) * capVertex(i + 1, j) +
        (1 - a) * capVertex(i, j + 1);
}

export function tunnelFloor(
  p: { t: number; r: number },
  ground: number,
  feet: number,
  pad: number,
) {
  const { t, r } = p;
  const lateral = Math.abs(r);
  if (lateral + pad < inner && feet < ceiling(lateral + pad)) {
    if (Math.abs(t) > length / 2) return ground;
    return lateral >= halfRoad ? 0.196 : base;
  }
  return Math.max(ground, capLevel(t, r));
}
export function tunnelSpace(x: number, y: number, z: number, pad: number, height: number) {
  const p = section(x, z);
  if (!p) return true;
  if (y >= capLevel(p.t, p.r) + pad * 0.25) return true;
  const r = Math.abs(p.r) + pad;
  return r < inner && y + height < ceiling(r) - 0.04 && y >= (r > halfRoad ? 0.196 : base) - 0.011;
}

export function nearTunnel(p: { x: number; z: number }) {
  return Math.hypot(p.x - bore.x, p.z - bore.z) < 440;
}
