import type { GetManualChunk } from "rollup";

// Packing the Three.js source tree by directory creates cross-file cycles.
// Class declarations such as "extends Object3D" then run too early. Traverse
// the static graph once, keeping strongly connected components together and
// putting each dependency before its consumers. Dynamic routes stay separate.
export function engineChunks(): GetManualChunk {
  const assigned = new Map<string, string>();
  let initialized = false;
  return (id, { getModuleInfo, getModuleIds }) => {
    // The two foyer assemblies share the activation boundary of campus.
    // Keep them separate from both the common planner and the white model.
    if (/\/frontend-web-ux\/src\/(arts-square|hall-art)\.ts$/.test(id)) return "arts-hall";
    // Keep the gate, its four painted tablets and the clock in one
    // cacheable module, out of the white massing and route planner.
    if (/\/frontend-web-ux\/src\/(gate|east-inscription)\.ts$/.test(id)) return "east-entrance";
    // Court features share the campus activation boundary. Leave the street
    // plan, walking collisions and on-demand sports detail in their own bundles.
    if (/\/frontend-web-ux\/src\/(covered-walk|court-art|west-court)\.ts$/.test(id))
      return "court-frontage";
    if (!initialized) {
      initialized = true;
      const ids = [...getModuleIds()]
        .filter((key) => key.includes("/node_modules/three/src/") && getModuleInfo(key)?.isIncluded)
        .sort();
      const vendor = new Set(ids);
      const index = new Map<string, number>(),
        low = new Map<string, number>();
      const stack: string[] = [];
      const active = new Set<string>();
      const parts: string[][] = [];
      function visit(key: string) {
        const rank = index.size;
        index.set(key, rank);
        low.set(key, rank);
        stack.push(key);
        active.add(key);
        for (const dep of getModuleInfo(key)!.importedIds) {
          if (!vendor.has(dep)) continue;
          if (!index.has(dep)) {
            visit(dep);
            low.set(key, Math.min(low.get(key)!, low.get(dep)!));
          } else if (active.has(dep)) low.set(key, Math.min(low.get(key)!, index.get(dep)!));
        }
        if (low.get(key) !== rank) return;
        const group: string[] = [];
        let next;
        do {
          next = stack.pop()!;
          active.delete(next);
          group.push(next);
        } while (next !== key);
        parts.push(group);
      }
      for (const key of ids) if (!index.has(key)) visit(key);
      const estimate = new Bun.Transpiler({ loader: "js", minifyWhitespace: true });
      let weight = 0,
        n = 1;
      for (const group of parts) {
        const cost = group.reduce(
          (sum, key) =>
            sum + Buffer.byteLength(estimate.transformSync(getModuleInfo(key)?.code ?? "")) + 65,
          0,
        );
        if (weight > 0 && weight + cost > 81500) {
          weight = 0;
          n++;
        }
        for (const key of group) assigned.set(key, "three-" + n);
        weight += cost;
      }
    }
    // Let Rollup keep skinning with the player, tubes with the bicycle,
    // and tire geometry with the two vehicles. None are needed in the atlas.
    const part = id.split("/node_modules/three/src/")[1];
    if (
      part &&
      (part.startsWith("animation/") ||
        part.startsWith("math/interpolants/") ||
        part === "math/Interpolant.js" ||
        /^objects\/(Bone|Skeleton|SkinnedMesh)\.js$/.test(part) ||
        part.startsWith("extras/curves/") ||
        part === "extras/core/Curve.js" ||
        /^geometries\/(Tube|Torus)Geometry\.js$/.test(part))
    )
      return;
    // Both the walk and the coloured model draw the raised portico. Keep
    // it independently cacheable, leaving the exhibition in the interior load.
    if (/\/frontend-web-ux\/src\/shuren-(shell|finish)\.ts$/.test(id)) return "portico";
    if (id.endsWith("/data/survey/urban-height.json")) return "urban-height";
    return assigned.get(id);
  };
}
