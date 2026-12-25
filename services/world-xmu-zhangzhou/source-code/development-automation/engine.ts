import type { GetManualChunk } from "rollup";

// Packing the Three.js source tree by directory creates cross-file cycles.
// Class declarations such as "extends Object3D" then run too early. Traverse
// the static graph once, keeping strongly connected components together and
// putting each dependency before its consumers. Dynamic routes stay separate.
export function engineChunks(): GetManualChunk {
  const assigned = new Map<string, string>();
  let initialized = false;
  return (id, { getModuleInfo, getModuleIds }) => {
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
        // This estimate precedes Rollup's export pruning and minification.
        // The strict emitted-byte check runs for every client file in parts.ts.
        if (weight > 0 && weight + cost > 100_000) {
          weight = 0;
          n++;
        }
        for (const key of group) assigned.set(key, "three-" + n);
        weight += cost;
      }
    }
    // Keep the static kit independent of the animated avatar loader.
    // All routes need the former, only third person needs the latter.
    if (id.endsWith("/GLTFLoader.js") || id.endsWith("/SkeletonUtils.js")) return "geometry-reader";
    // The monument also uses mergeGeometries. Leave that small helper
    // separate so it cannot pull in GLTFLoader on the first walk.
    if (
      /\/three\/src\/(animation\/|math\/(?:Interpolant\.js|interpolants\/)|loaders\/|objects\/(?:SkinnedMesh|Skeleton|Bone)\.js|materials\/MeshPhysicalMaterial\.js)/.test(
        id,
      )
    )
      return "actor-runtime";
    // The model transforms are data-only leaves. Keeping all their consumers
    // in the same chunk as the values they read at module initialization
    // prevents campus -> tennis -> campus and navigation -> moon -> navigation.
    // The stands remain lazy with the sports scene.
    if (id.endsWith("/data/survey/nanqiang-square.json")) return "navigation";
    if (
      id.endsWith("/data/survey/swim-gallery.json") ||
      id.endsWith("/data/survey/sports-hall.json") ||
      id.endsWith("/data/survey/range.json") ||
      id.endsWith("/data/survey/north-return.json") ||
      id.endsWith("/src/market.ts") ||
      id.endsWith("/data/survey/north-market.json")
    )
      return "commercial";
    if (
      id.endsWith("/data/survey/south-refectory.json") ||
      id.endsWith("/data/survey/lab-annex.json") ||
      id.endsWith("/data/survey/gallery-links.json") ||
      id.endsWith("/src/gallery-links.ts") ||
      id.endsWith("/src/finish-kind.ts") ||
      id.endsWith("/data/survey/south-stairs.json") ||
      id.endsWith("/src/library-approach.ts") ||
      id.endsWith("/src/approach-geometry.ts") ||
      id.endsWith("/data/survey/library-approach.json") ||
      id.endsWith("/src/court-profile.ts") ||
      id.endsWith("/data/survey/teaching-courts.json") ||
      id.endsWith("/data/survey/stage-landings.json") ||
      id.endsWith("/data/survey/qixia-islet.json")
    )
      return "lake-courts";
    if (/\/data\/survey\/(amphitheatre|canteen)\.json$/.test(id)) return "campus";
    if (
      /\/data\/survey\/(summit|tennis-hall|cui-gazebo|north-entrance|entrances|residence-profiles|fengting-plates|qinye-bay|nanguang-bank|foothills|qunxian|jingxian-gazebo)\.json$/.test(
        id,
      )
    )
      return "exterior";
    if (/frontend-web-ux\/src\/(hills|sport-model|tennis)\.ts$/.test(id)) return "campus";
    if (/frontend-web-ux\/src\/(teaching-courts|moon|yulan|cui|islet|north-quarter)\.ts$/.test(id))
      return "navigation";
    if (
      id.match(
        /frontend-web-ux\/src\/(college-massing|south-refectory|theatre|foothill-sites|library|architecture|court-facades|residential-sites|residential-fronts|beds|colleges|music|landmarks|gym|reading-room|north-hall|threshold|residences|kit|profile-geometry|survey|districts|resources|runs|finishes)\.ts$/,
      )
    )
      return "campus";
    if (
      /frontend-web-ux\/src\/(terrain-rows|avenues|tunnel|crossings|site-plan|land|navigation|places|journey|plantings|sports-sites|lake-trail|perspective)\.ts$/.test(
        id,
      )
    )
      return "navigation";
    // Keep the walk-only helpers separate from the direct campus view.
    // All three are necessary on both walk tiers. Avatar and bicycle
    // use mergeGeometries after the walk is already available.
    if (
      id.endsWith("/src/plants.ts") ||
      id.endsWith("/BufferGeometryUtils.js") ||
      id.endsWith("/Reflector.js")
    )
      return "landscape";
    if (id.endsWith("/src/kit-meshes.ts") || id.endsWith("/architecture.glb?url&chunks"))
      return "campus";
    if (id.endsWith("/src/ground-geometry.ts")) return "navigation";
    if (
      id.endsWith("/avenues.json") ||
      id.endsWith("/residential-streets.json") ||
      id.endsWith("vite/preload-helper.js")
    )
      return "exterior";
    const chunk = assigned.get(id);
    // After actor code is split out, four pairs of engine chunks fit
    // together. The 9/10 group has no dependency on 8. Rollup output
    // is checked for cycles and the 100 kB limit on every build.
    if (chunk === "three-1") return "three-2";
    if (chunk === "three-7") return "three-6";
    if (chunk === "three-10") return "three-9";
    if (chunk === "three-8") return "three-11";
    return chunk;
  };
}
