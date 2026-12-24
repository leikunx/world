import type { Plugin } from "vite";
import { entryProfile, mobileQuery } from "../frontend-web-ux/src/entry-profile";
import type { RecordOfAsset } from "./parts";

// Follow only static imports. A third-person avatar, a particular building or
// a time of day is not a universal dependency of entering the walking scene.
export function dependencies(
  graph: Map<string, readonly string[]>,
  entry: string,
  seen: Set<string>,
) {
  const names: string[] = [];
  function add(name: string) {
    if (seen.has(name)) return;
    const imports = graph.get(name);
    if (!imports) throw new Error("Missing walk dependency " + name);
    seen.add(name);
    names.push(name);
    imports.forEach(add);
  }
  add(entry);
  return names;
}

export function walkPreload(inventory: RecordOfAsset[]): Plugin["transformIndexHtml"] {
  return {
    order: "post",
    handler(_, { bundle }) {
      if (!bundle) return;
      const graph = new Map<string, readonly string[]>();
      const seen = new Set<string>();
      const chunks = Object.values(bundle).filter((item) => item.type === "chunk");
      for (const item of chunks) graph.set(item.fileName, item.imports);
      for (const item of chunks) if (item.isEntry) dependencies(graph, item.fileName, seen);
      function scene(name: string) {
        const entry = chunks.find((item) => item.facadeModuleId?.endsWith("/src/" + name + ".ts"));
        if (!entry) throw new Error("Missing scene module " + name);
        return dependencies(graph, entry.fileName, seen);
      }
      // Get geometry started before decodes; issue the longer texture reads first.
      const walk = [
        ...inventory.filter((i) => i.source === "relief.bin").flatMap((i) => i.parts),
        ...scene("walk"),
      ];
      const full = scene("contact");
      const surfaces = inventory
        .filter((i) => i.preview === "first")
        .sort((a, b) => b.bytes - a.bytes || a.source.localeCompare(b.source))
        .flatMap((i) => i.parts);
      if (![...walk, ...full, ...surfaces].every((url) => /^assets\/[\w.-]+$/.test(url)))
        throw new Error("Unexpected entry asset name");
      const children = `{
const view=(${entryProfile.toString()})(location.pathname,new URLSearchParams(location.search),matchMedia(${JSON.stringify(mobileQuery)}).matches);
if(!view.directMap){
const assets=${JSON.stringify(walk)}.concat(view.small?[]:${JSON.stringify(full)},${JSON.stringify(surfaces)});
for(const url of assets){
const link=document.createElement("link");
if(url.endsWith(".js"))link.rel="modulepreload";
else{link.rel="preload";link.as="fetch"}
link.crossOrigin="anonymous";link.href="/"+url;document.head.append(link);
}
}
}`;
      return [{ tag: "script", children, injectTo: "head" }];
    },
  };
}
