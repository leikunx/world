import { allowed, type State } from "./navigation";
import { extent, onSite, setStreets, streetMap } from "./district/extent";

export function readTarget(params: URLSearchParams) {
  const fly = params.has("fly");
  if (fly && params.has("land")) return;
  const raw = params.get(fly ? "fly" : "land");
  if (!raw || raw.length > 90) return;
  const fields = raw.split(",");
  if (fields.length !== 3 || fields.some((f) => !f.trim() || !Number.isFinite(+f))) return;
  const [x, z, yaw] = fields.map(Number) as [number, number, number];
  if (
    x < extent.left ||
    x > extent.right ||
    z < extent.top ||
    z > extent.bottom ||
    Math.abs(yaw) > 2 * Math.PI
  )
    return;
  return { x, z, yaw, fly };
}
type Target = NonNullable<ReturnType<typeof readTarget>>;
export type Landing = Pick<State, "x" | "z" | "yaw" | "pitch" | "altitude" | "rise" | "flying">;
function open(x: number, z: number) {
  if (!allowed(x, z)) return false;
  // A roof pick should lead outside. Sample the same vertical corridor used
  // to take off. Avoid isolated gaps between two pieces of street furniture.
  for (let h = 0.5; h <= 16; h += 0.5) if (!allowed(x, z, h)) return false;
  return (
    allowed(x + 0.34, z) || allowed(x - 0.34, z) || allowed(x, z + 0.34) || allowed(x, z - 0.34)
  );
}
export async function resolveTarget({ x, z, yaw, fly }: Target): Promise<Landing | undefined> {
  if (!onSite(x, z) && !streetMap()) setStreets((await import("./district/plan")).streetMap);
  if (fly) {
    const a = Math.min(extent.right - 5, Math.max(extent.left + 5, x));
    const b = Math.min(extent.bottom - 5, Math.max(extent.top + 5, z));
    for (let altitude = 18; altitude <= 126; altitude += 3) {
      if (allowed(a, b, altitude) && allowed(a, b, altitude - 2))
        return { x: a, z: b, altitude, yaw, pitch: -0.56, flying: true, rise: 0 };
    }
    return;
  }
  if (open(x, z)) return { x, z, yaw, pitch: 0, flying: false, rise: 0, altitude: 0 };
  // Keep a projected destination on its original side of the campus fence.
  // Look back at the chosen landmark from the nearest clear perimeter point.
  const campus = onSite(x, z);
  for (let distance = 0.5; distance <= 84; distance += distance < 10 ? 0.5 : 1) {
    const spokes = Math.min(96, Math.max(12, Math.ceil(distance * 4)));
    for (let i = 0; i < spokes; i++) {
      const angle = yaw + (Math.PI * 2 * i) / spokes;
      const a = x - Math.sin(angle) * distance,
        b = z + Math.cos(angle) * distance;
      if (onSite(a, b) === campus && open(a, b)) {
        return {
          x: a,
          z: b,
          yaw: Math.atan2(x - a, b - z),
          pitch: 0.12,
          flying: false,
          rise: 0,
          altitude: 0,
        };
      }
    }
  }
}
