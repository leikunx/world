const car = { length: 2.07, width: 0.94 };
const bike = { length: 1.02, width: 0.38 };
export function halfExtents(mode: string) {
  return mode === "car" ? car : bike;
}

// Scale the ellipse to a unit circle and test closest points on all four edges.
export function touchesStage(x: number, z: number, yaw: number, mode: string) {
  if (mode !== "car" && mode !== "bike") return false;
  x -= 151;
  z += 173;
  if (Math.abs(x) > 27 || Math.abs(z) > 22) return false;
  x /= 24;
  z /= 19.5;
  if (x * x + z * z <= 1) return true;
  const { length, width } = halfExtents(mode);
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const u = s * length / 24, v = -c * length / 19.5;
  const a = c * width / 24, b = s * width / 19.5;
  return edge(x + u, z + v, a, b) || edge(x - u, z - v, a, b) ||
    edge(x + a, z + b, u, v) || edge(x - a, z - b, u, v);
}

function edge(x: number, z: number, a: number, b: number) {
  const t = Math.max(-1, Math.min(1, -(x * a + z * b) / (a * a + b * b)));
  return (x + t * a) ** 2 + (z + t * b) ** 2 <= 1 + 1e-12;
}
