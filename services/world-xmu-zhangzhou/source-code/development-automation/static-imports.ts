import type { Plugin } from "vite";

// A module graph can be acyclic while its manually grouped output is not.
// A back-edge can read a not-yet-initialized constant only on a cold entry.
export function checkStaticImports(graph: Map<string, readonly string[]>) {
  const done = new Set<string>(),
    path: string[] = [];
  function visit(file: string) {
    if (done.has(file) || !graph.has(file)) return;
    const at = path.indexOf(file);
    if (at >= 0) throw new Error("Static chunk cycle: " + [...path.slice(at), file].join(" -> "));
    path.push(file);
    for (const dependency of graph.get(file)!) visit(dependency);
    path.pop();
    done.add(file);
  }
  for (const file of graph.keys()) visit(file);
}

export function verifyImportOrder(): Plugin {
  return {
    name: "zhangzhou-static-import-order",
    apply: "build",
    generateBundle(_, bundle) {
      const graph = new Map<string, string[]>();
      for (const file of Object.values(bundle)) {
        if (file.type === "chunk") graph.set(file.fileName, file.imports);
      }
      checkStaticImports(graph);
    },
  };
}
