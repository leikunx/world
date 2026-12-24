// The road alignment is from the map. The two marking extents are estimates.
export const gateZ = -34,
  zebraZ = -21.7;

// Mark each carriageway separately when the two surveyed lanes replace
// the initial, straight avenue. Coordinates use X across the road and Z
// along it. Clip the diagonals before rotating into the campus frame.
type Mark = (
  x: number,
  bottom: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  yaw: number,
  color: number,
) => void;

export function boxJunction(
  mark: Mark,
  x: number,
  z: number,
  yaw: number,
  halfWidth: number,
  halfLength: number,
  white = false,
) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const rim = white ? 0xf5f4ee : 0xddb35c;
  function line(u: number, v: number, w: number, d: number, angle = 0) {
    const ink = angle !== 0 && !white ? 0xdfb35b : rim;
    mark(x + c * u + s * v, 0.087, z - s * u + c * v, w, 0.006, d, yaw + angle, ink);
  }
  const pitch = 2.06;
  const count = Math.floor((halfWidth + halfLength) / pitch);
  for (const side of [-1, 1]) {
    line(0, side * halfLength, 2 * halfWidth, 0.145);
    line(side * halfWidth, 0, 0.145, 2 * halfLength + 0.145);
    for (let i = -count; i <= count; i++) {
      const intercept = pitch * i;
      const left = Math.max(-halfWidth, intercept - halfLength),
        right = Math.min(halfWidth, intercept + halfLength);
      if (right - left < 0.2) continue;
      const u = (left + right) / 2;
      line(u, side * (u - intercept), (right - left) * Math.SQRT2, 0.111, (-side * Math.PI) / 4);
    }
  }
}
