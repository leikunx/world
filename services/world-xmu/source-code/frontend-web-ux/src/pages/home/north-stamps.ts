import { northHousing, secondPhase } from "./east-plan";
import { northMeeting } from "./north-meetings";

// Use the same door sightline as the meeting destination. The footprint
// itself covers the back windows and both sides of the shared drives.
const fronts = northHousing.map(([, , yaw], index) => ({
  key: "north-" + index,
  ...northMeeting(index)!,
  sin: Math.sin(yaw),
  cos: Math.cos(yaw),
}));
const byKey = new Map(fronts.map((front) => [front.key, front]));
// The original district tour and the third individual stamp share a door.
byKey.set("haiyun-housing", fronts[2]!);

export function isNorthStamp(key: string) {
  return byKey.has(key);
}

function atFront(front: (typeof fronts)[number], x: number, z: number) {
  const dx = x - front.lookX;
  const dz = z - front.lookZ;
  const outside = dx * front.sin + dz * front.cos;
  const across = dx * front.cos - dz * front.sin;
  return outside >= 0.15 && outside <= 10 && Math.abs(across) <= 4;
}

export function northStampApproach(key: string, x: number, z: number) {
  const front = byKey.get(key);
  return !!front && atFront(front, x, z);
}

export function northStampAt(x: number, z: number, view: number) {
  const facingX = Math.sin(view);
  const facingZ = -Math.cos(view);
  let best: string | undefined;
  let alignment = Math.cos(Math.PI / 3);
  for (const front of fronts) {
    if (!atFront(front, x, z)) continue;
    const dx = front.lookX - x;
    const dz = front.lookZ - z;
    const score = (dx * facingX + dz * facingZ) / Math.hypot(dx, dz);
    if (score > alignment) {
      best = front.key;
      alignment = score;
    }
  }
  return best;
}

// The passport address is also used when sharing a location. Existing
// bookings and saves use keys, independent of these display labels.
export function northStampAddress(key: string) {
  const front = byKey.get(key);
  if (!front || key === "haiyun-housing") return;
  const index = Number(key.slice(6));
  const area = secondPhase(index) ? "海韵教工住宅二期" : "海韵北区教工住宅";
  return {
    name: area + " · 游戏楼号 " + (index + 1),
    walkX: front.x,
    walkZ: front.z,
  };
}
