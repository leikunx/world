// Local coordinates of the existing double-arch model, with +Z facing out.
export const luFrame = [-1115.85, -444.75, 3.1392] as const;
export const luKey = "b382392";
export const luName = "卢嘉锡楼";
const [east, south, axis] = luFrame;
const s = Math.sin(axis);
const c = Math.cos(axis);

export function luPoint(u: number, v: number) {
  return { x: east + u * c + v * s, z: south - u * s + v * c };
}

function luLocal(x: number, z: number) {
  const dx = x - east;
  const dz = z - south;
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

export const luDoor = luPoint(0, 2.71);
export const luStart = { ...luPoint(0, 13.4), yaw: -axis, pitch: -0.18 };
const visit = {
  walk: [luStart.x, luStart.z],
  look: [luDoor.x, luDoor.z],
  pitch: luStart.pitch,
  access: { label: "楼外 · 短阶", hint: "短阶与外平台可步行，玻璃门关闭。" },
};

export function luVisit(key: string) {
  return key === luKey ? visit : undefined;
}

export function luApproach(x: number, z: number) {
  const { u, v } = luLocal(x, z);
  const width = v < 6.4 ? 9.39 : 10.65;
  return v >= 2.8 && v <= 19 && Math.abs(u) <= width ? luKey : undefined;
}

export function luDepartureAt(x: number, z: number) {
  const { u, v } = luLocal(x, z);
  return Math.abs(u) <= 14 && v > 19 && v <= 28;
}
