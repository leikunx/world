import type { GetManualChunk } from "rollup";

function featureChunk(id: string) {
  const part = id.split("/node_modules/three/src/")[1];
  if (!part) return;
  // The player decodes GLTF; the atlas and walk scenery read Sculta solids.
  if (
    /^loaders\/(Cache|FileLoader|ImageBitmapLoader|ImageLoader|Loader|LoaderUtils|LoadingManager|TextureLoader)\.js$/.test(
      part,
    ) ||
    part === "materials/MeshPhysicalMaterial.js"
  )
    return "three-loaders";
  // Paths and tubes share the curve constructors. Keep their interpolations
  // together so the renderer buckets cannot pull them back through Curves.
  if (part.startsWith("extras/curves/") || /^extras\/core\/(Curve|Interpolations)\.js$/.test(part))
    return "three-curves";
  // Street polygons also need triangulation. Their white view can use it
  // without importing the curves, paths, and portico's extrusion code.
  if (/^extras\/(ShapeUtils|Earcut|lib\/earcut)\.js$/.test(part)) return "three-triangulation";
  // The portico uses the extruder. The white atlas reads prebuilt solids.
  if (
    /^extras\/core\/(CurvePath|Path|Shape)\.js$/.test(part) ||
    /^geometries\/(Extrude|Shape)Geometry\.js$/.test(part)
  )
    return "shuren-vault";
}

// Packing the Three.js source tree by directory creates cross-file cycles.
// Class declarations such as "extends Object3D" then run too early. Traverse
// the static graph once, keeping strongly connected components together and
// putting each dependency before its consumers. Dynamic routes stay separate.
export function engineChunks(): GetManualChunk {
  const assigned = new Map<string, string>();
  let initialized = false;
  return (id, { getModuleInfo, getModuleIds }) => {
    // These features load together in the coloured campus. The white
    // model and the route planner use separate geometry and collision data.
    if (
      /\/frontend-web-ux\/src\/(arts-square|hall-art|hall-doors|gate|east-inscription|east-lions)\.ts$/.test(
        id,
      ) ||
      /\/frontend-web-ux\/src\/(covered-walk|court-art|west-court|landmark-signs)\.ts$/.test(id) ||
      /\/frontend-web-ux\/src\/(courts|grove|forecourt-garden|inscribed-stones)\.ts$/.test(id) ||
      /\/frontend-web-ux\/src\/(clock-gallery|clock-exhibit|clock-paving)\.ts$/.test(id)
    )
      return "campus-frontage";
    if (id.endsWith("/frontend-web-ux/src/shuren-vault.ts")) return "shuren-vault";
    const feature = featureChunk(id);
    if (feature) return feature;
    if (!initialized) {
      initialized = true;
      const ids = [...getModuleIds()]
        .filter(
          (key) =>
            key.includes("/node_modules/three/src/") &&
            !featureChunk(key) &&
            getModuleInfo(key)?.isIncluded,
        )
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
        /^geometries\/(Tube|Torus)Geometry\.js$/.test(part))
    )
      return;
    // Both the walk and the coloured model draw the raised portico. Keep
    // it independently cacheable, leaving the exhibition in the interior load.
    if (/\/frontend-web-ux\/src\/(shuren-(shell|finish)|north-lobby)\.ts$/.test(id))
      return "portico";
    if (id.endsWith("/data/survey/urban-height.json")) return "urban-height";
    return assigned.get(id);
  };
}
