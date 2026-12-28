type Approach = {
  walk: [number, number];
  look: [number, number];
  pitch: number;
};

// Exterior stops for the modeled blocks. Their directory outlines still
// identify the buildings. The look points frame facades from the ground.
const approaches = new Map<string, Approach>([
  // The central lane reaches the north side of the wing. The former west
  // pin sat in the adjoining building.
  ["east-1", { walk: [906, 465], look: [906, 475.8], pitch: -0.16 }],
  ["east-3", { walk: [818.22, 473.01], look: [824.4, 473], pitch: -0.135 }],
  // The east lane connects to the north facade by the physics building.
  ["east-5", { walk: [775.04, 377.15], look: [778.3, 383.5], pitch: -0.18 }],
  // The interior road runs west of Research Building 2 and then down to the
  // north face of the Haiyun neighborhood survey's N11 slab.
  ["seaside-N11", { walk: [722.3, 485.6], look: [721.74, 490.6], pitch: -0.12 }],
]);

export function haiyunBlockWalk(key: string) {
  return approaches.get(key);
}
