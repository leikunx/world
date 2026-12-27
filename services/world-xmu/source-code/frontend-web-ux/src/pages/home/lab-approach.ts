// These frames are the centres of the authored game porches. The survey pins
// identify the buildings, while the model supplies the usable exterior stops.
export const labEntrances = [
  { key: "b389845", name: "科学楼", x: -684.75, z: -724.25, yaw: -0.4172304917, setback: 5.5 },
  {
    key: "b389848",
    name: "特种材料实验室",
    x: -638.85,
    z: -785.95,
    yaw: 2.6350943892,
    setback: 5.5,
  },
  {
    key: "b393349",
    name: "凌峰电镜楼",
    x: -721.89375,
    z: -678.35,
    yaw: 1.1410340477,
    setback: 5.5,
  },
] as const;

type LabEntrance = (typeof labEntrances)[number];

function along({ x, z, yaw }: LabEntrance, distance: number) {
  return [x + Math.sin(yaw) * distance, z + Math.cos(yaw) * distance];
}

export function labWalk(key: string) {
  const entry = labEntrances.find((candidate) => candidate.key === key);
  if (!entry) return;
  return {
    walk: along(entry, entry.setback),
    look: along(entry, 0.67),
    pitch: -0.13,
    access: { label: "仅外观", hint: "请到门前查看楼名，游戏内不开放。" },
  };
}

export function labApproach(x: number, z: number): string | undefined {
  return labEntrances.find((entry) => {
    const dx = x - entry.x,
      dz = z - entry.z;
    const sine = Math.sin(entry.yaw),
      cosine = Math.cos(entry.yaw);
    const depth = dx * sine + dz * cosine;
    return depth >= 0.68 && depth <= entry.setback + 1 && Math.abs(dx * cosine - dz * sine) < 2.65;
  })?.key;
}
