export const farPlane = 4800;
export const nearPlane = (height: number) => Math.max(0.4, height / 30);
export const overviewScale = (aspect: number) => (aspect < 1 ? Math.min(2.7, 1.24 / aspect) : 1);

// Keep the existing damping while moving. At rest, finish the last 10 cm
// with a quadratic ease-out. Its initial speed matches the exponential at
// the join (2 * 0.1 / 0.4 = 5 * 0.1 m/s) and reaches zero in finite time.
export function followHeight(eye: number, target: number, dt: number, resting: boolean) {
  const gap = eye - target;
  if (!gap || !dt) return eye;
  const tail = 0.1;
  if (resting && Math.abs(gap) <= tail) {
    const remaining = Math.max(0, Math.sqrt(Math.abs(gap) / tail) - dt / 0.4);
    return target + Math.sign(gap) * tail * remaining * remaining;
  }
  const next = gap * Math.exp(-dt * 5);
  return Math.abs(next) < 0.001 ? target : target + next;
}
