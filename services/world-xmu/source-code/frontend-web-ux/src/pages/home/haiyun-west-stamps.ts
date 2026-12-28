import { inStampPorch, type StampPorch } from "../../../../backend-service/landmarks";
import type { Game } from "./game";
import { haiyunPhasePorches, haiyunPhaseStops } from "./haiyun-phase-stops";
import { haiyunWestStops } from "./haiyun-west-stops";
import { terrainHeight } from "./relief";

type Approach = { porches: StampPorch[]; ceiling?: number };

// Leave clearance from the stone cheeks and recessed door frames.
const phaseWidths: Record<string, number> = {
  "seaside-N04": 2.6,
  "seaside-N05": 2.35,
  "seaside-N06": 7.9,
};
const approaches = new Map<string, Approach>(
  [...haiyunPhaseStops, ...haiyunWestStops].map(({ key }) => [key, { porches: [] }]),
);
// Preserve the old passport key. Its footprint is part of Haibin East 25.
approaches.set("seaside-W01", { porches: [] });

for (const {
  key,
  door: { x, z },
  walk,
  yaw,
  width,
  top,
} of [...haiyunPhasePorches, ...haiyunWestStops]) {
  const approach = approaches.get(key)!;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  approach.porches.push({
    x,
    z,
    sin,
    cos,
    start: key === "seaside-N02" ? (cos < 0 ? 0.206 : 0.331) : 0.34,
    end: (walk.x - x) * sin + (walk.z - z) * cos + 0.4,
    halfWidth: phaseWidths[key] ?? width / 2 - 0.15,
  });
  approach.ceiling = Math.max(approach.ceiling ?? -Infinity, top + 0.35);
}

// These are exterior viewpoints rather than doorsteps. Keep the earlier
// north-side cinema stamp available with the same site key.
for (const { id, key, walk } of haiyunPhaseStops) {
  if (id !== "N01" && id !== "N03") continue;
  const approach = approaches.get(key)!;
  const viewpoints = [{ ...walk, halfWidth: 1.6 }];
  if (id === "N03") viewpoints.push({ x: 932, z: 189, halfWidth: 2 });
  for (const { x, z, halfWidth } of viewpoints) {
    approach.porches.push({ x, z, sin: 0, cos: 1, start: -halfWidth, end: halfWidth, halfWidth });
    approach.ceiling = Math.max(approach.ceiling ?? -Infinity, terrainHeight(x, z) + 0.35);
  }
}

export function isHaiyunWestStamp(key: string) {
  return approaches.has(key);
}

export function haiyunWestStampPorches(key: string): readonly StampPorch[] | undefined {
  return approaches.get(key)?.porches;
}

export function haiyunWestStampCeiling(key: string) {
  return approaches.get(key)?.ceiling;
}

export function haiyunWestStampAt(
  game: Pick<Game, "subject" | "footSupport" | "walkingOnGround" | "underground">,
) {
  if (!game.walkingOnGround || game.underground || game.footSupport?.floor) return;
  const { x, z } = game.subject;
  for (const [key, { porches }] of approaches) {
    if (porches.some((porch) => inStampPorch(porch, x, z))) return key;
  }
}
