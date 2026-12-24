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
    // All routes read the same geometry kit. Its tiny block list and
    // the loader's skeleton helper would otherwise each take a request.
    if (
      id.endsWith("/GLTFLoader.js") ||
      id.endsWith("/BufferGeometryUtils.js") ||
      id.endsWith("/SkeletonUtils.js") ||
      (id.startsWith("\0zz-parts:") && id.endsWith("/architecture.glb?url&chunks"))
    )
      return "geometry-reader";
    // The model transforms are data-only leaves. Keeping all their consumers
    // in the same chunk as the values they read at module initialization
    // prevents campus -> tennis -> campus and navigation -> moon -> navigation.
    // The stands remain lazy with the sports scene.
    if (/\/data\/survey\/(canteen|foothills|qunxian|jingxian-gazebo)\.json$/.test(id))
      return "campus";
    if (
      /\/data\/survey\/(range|summit|tennis-hall|cui-gazebo|north-entrance|entrances|residence-profiles)\.json$/.test(
        id,
      )
    )
      return "exterior";
    if (/frontend-web-ux\/src\/(hills|sport-model|tennis)\.ts$/.test(id)) return "campus";
    if (/frontend-web-ux\/src\/(moon|yulan|cui|north-quarter)\.ts$/.test(id)) return "navigation";
    if (
      id.match(
        /frontend-web-ux\/src\/(foothill-sites|library|architecture|court-facades|residential-sites|residential-fronts|beds|colleges|music|landmarks|gym|reading-room|north-hall|threshold|residences|kit|profile-geometry|survey|districts|resources|runs|finishes)\.ts$/,
      )
    )
      return "campus";
    if (
      /frontend-web-ux\/src\/(tunnel|crossings|site-plan|land|navigation|places|journey|plantings|sports-sites|lake-trail|perspective)\.ts$/.test(
        id,
      )
    )
      return "navigation";
    return assigned.get(id);
  };
}
