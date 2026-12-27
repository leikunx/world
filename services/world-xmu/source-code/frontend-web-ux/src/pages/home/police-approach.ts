export const policeKey = "b389867";
export const policeName = "大学路派出所";

// Roadside retaining wall below the marked footprint. Its front faces the
// street, and the stop leaves the wall and the uphill building behind it.
const west = [-542.8, -697.43] as const;
const east = [-524.3, -689.1] as const;
export const policeFront = {
  x: west[0] + (east[0] - west[0]) * 0.25,
  z: west[1] + (east[1] - west[1]) * 0.25,
  yaw: Math.atan2(west[1] - east[1], east[0] - west[0]),
  face: 0.382,
  setback: 2.45,
};

const { x, z, yaw, face, setback } = policeFront;
const sin = Math.sin(yaw),
  cos = Math.cos(yaw);
const street = (depth: number) => [x + sin * depth, z + cos * depth] as const;
const walk = street(setback);
const look = street(face);

export function policeWalk(key: string) {
  if (key !== policeKey) return;
  return {
    walk: [...walk],
    look: [...look],
    pitch: 0.1,
    access: { label: "仅外观", hint: "可在临街挡墙旁查看位置标识，游戏内不开放。" },
    aliases: ["派出所"],
  };
}

export function policeApproach(px: number, pz: number): string | undefined {
  const dx = px - x,
    dz = pz - z;
  const depth = dx * sin + dz * cos;
  if (depth >= 0.7 && depth <= 5.5 && Math.abs(dx * cos - dz * sin) <= 4.3) return policeKey;
}

export function policeChaseTilt(px: number, pz: number, view: number) {
  const gap = Math.hypot(px - walk[0], pz - walk[1]);
  if (gap >= 1.3 || Math.cos(view + yaw) < 0.91) return 0;
  const blend = Math.min(1, (1.3 - gap) / 0.65);
  return 0.7 * blend * blend * (3 - 2 * blend);
}
