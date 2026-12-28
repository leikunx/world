import { inStampPorch } from "../../../../backend-service/landmarks";
import { northHousing, secondPhase } from "./east-plan";
import { northMeeting } from "./north-meetings";

// Use the same door sightline as the meeting destination. The footprint
// itself covers the back windows and both sides of the shared drives.
const fronts = northHousing.map(([, , yaw], index) => {
  const meeting = northMeeting(index)!;
  return {
    key: "north-" + index,
    ...meeting,
    porch: {
      x: meeting.lookX,
      z: meeting.lookZ,
      sin: Math.sin(yaw),
      cos: Math.cos(yaw),
      start: 0.15,
      end: 10,
      halfWidth: 4,
    },
  };
});
const byKey = new Map(fronts.map((front) => [front.key, front]));
// The original district tour and the third individual stamp share a door.
byKey.set("haiyun-housing", fronts[2]!);

export function isNorthStamp(key: string) {
  return byKey.has(key);
}

export function northStampPorch(key: string) {
  return byKey.get(key)?.porch;
}

export function northStampApproach(key: string, x: number, z: number) {
  const front = byKey.get(key);
  return !!front && inStampPorch(front.porch, x, z);
}

export function northStampAt(x: number, z: number, view: number) {
  const facingX = Math.sin(view);
  const facingZ = -Math.cos(view);
  let best: string | undefined;
  let alignment = Math.cos(Math.PI / 3);
  for (const front of fronts) {
    if (!inStampPorch(front.porch, x, z)) continue;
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
