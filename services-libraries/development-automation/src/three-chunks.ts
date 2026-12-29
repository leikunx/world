// Rollup supplies this subset of its graph. Build tools using only compression
// do not need a dependency on Rollup or Three.js.
interface ModuleGraph {
  getModuleIds(): Iterable<string>;
  getModuleInfo(id: string): {
    isIncluded: boolean | null;
    importedIds: readonly string[];
    code: string | null;
  } | null;
}

interface ThreeChunkOptions {
  targetBytes?: number;
  moduleOverhead?: number;
  prefix?: string;
  // Some build adapters supply the final graph on the very first call.
  cacheEmpty?: boolean;
  // Keep optional modules out of both dependency traversal and size estimates.
  exclude?: (id: string) => boolean;
}

// Keep static dependencies before their consumers, and never split a cycle
// containing class initializers. Each Rollup build owns its own assignments.
export function threeChunks({
  targetBytes = 91_000,
  moduleOverhead = 90,
  prefix = "engine-",
  cacheEmpty = false,
  exclude,
}: ThreeChunkOptions = {}) {
  const groups = new Map<string, string>();
  let initialized = false;
  return (id: string, graph: ModuleGraph) => {
    if (!initialized) {
      const engine = new Set(
        [...graph.getModuleIds()]
          .filter(
            (k) =>
              k.includes("/node_modules/three/src/") &&
              !exclude?.(k) &&
              graph.getModuleInfo(k)?.isIncluded,
          )
          .sort(),
      );
      const size = new Bun.Transpiler({ loader: "js", minifyWhitespace: true });
      const path: string[] = [];
      const depth = new Map<string, number>();
      let bytes = 0,
        part = 1;
      function visit(key: string): number {
        if (!engine.has(key) || groups.has(key)) return Infinity;
        if (depth.has(key)) return depth.get(key)!;
        const at = path.length;
        path.push(key);
        depth.set(key, at);
        let root = at;
        for (const child of graph.getModuleInfo(key)!.importedIds) {
          root = Math.min(root, visit(child));
        }
        if (root === at) {
          const cluster = path.splice(at);
          const cost = cluster.reduce(
            (sum, name) =>
              sum +
              Buffer.byteLength(size.transformSync(graph.getModuleInfo(name)!.code ?? "")) +
              moduleOverhead,
            0,
          );
          if (bytes && bytes + cost > targetBytes) {
            part++;
            bytes = 0;
          }
          bytes += cost;
          for (const name of cluster) groups.set(name, prefix + part);
        }
        return root;
      }
      for (const key of engine) visit(key);
      initialized = cacheEmpty || groups.size > 0;
    }
    return groups.get(id);
  };
}
