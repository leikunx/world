import { deepStrictEqual, ok, strictEqual } from "node:assert";

// Check the exported GLB independently of the assembly traversal. A missing hall
// would otherwise disappear from both the model and its generated manifest.
export const roomGroups = [
  "gymInterior",
  "westGallery",
  "eastGallery",
  "reading",
  "sizhen",
  "northHall",
  "middleHall",
  "southHall",
  "staffHall",
] as const;

export function verifyRooms(
  data: { instances: number; layers: Record<string, number>; maxTransformError: number },
  nodes: string[],
) {
  strictEqual(data.instances, nodes.length);
  ok(data.maxTransformError >= 0 && data.maxTransformError < 1e-4);
  const counts: Record<string, number> = {};
  for (const name of nodes) {
    const group = roomGroups.find((room) => name.startsWith(room + "_"));
    ok(group, "Unassigned indoor component: " + name);
    counts[group] = (counts[group] ?? 0) + 1;
  }
  deepStrictEqual(Object.keys(counts).sort(), [...roomGroups].sort());
  deepStrictEqual(counts, data.layers);
}
