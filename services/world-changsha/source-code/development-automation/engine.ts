import { threeChunks } from "@libraries/development-automation/three-chunks";
import type { GetManualChunk } from "rollup";

export function engineChunks(): GetManualChunk {
  const engine = threeChunks({
    prefix: "three-",
    targetBytes: 97_500,
    moduleOverhead: 65,
    cacheEmpty: true,
  });
  return (id, graph) => {
    const chunk = engine(id, graph);
    if (id.endsWith("/GLTFLoader.js") || id.endsWith("/BufferGeometryUtils.js"))
      return "geometry-reader";
    // Batch the small modules always needed together. Keep the atlas, white
    // model, renderer and each district independently reachable. On a cold
    // connection each extra wave of six modules costs another round trip.
    if (
      id.endsWith("/city-runtime/src/mesh.ts") ||
      id.endsWith("/city-runtime/src/grain.ts") ||
      id.endsWith("/city-runtime/src/finishes.ts")
    )
      return "terrain";
    if (id.endsWith("/city-runtime/src/foliage.ts") || id.endsWith("/city-runtime/src/workshop.ts"))
      return "workshop";
    const local = id.split("/frontend-web-ux/src/")[1];
    if (local === "park-paths.ts" || id.endsWith("/data/survey/park.json")) return "park";
    if (local) {
      if (/^(site|mesh|blocks|finishes|crossings|bridge-plan|planting|terrain)\.ts$/.test(local))
        return "terrain";
      if (/^(workshop|foliage)\.ts$/.test(local)) return "workshop";
      if (/^(eaves|park|podium|south-hall|jiangge)\.ts$/.test(local)) return "jiangge";
      if (/^(island|island-plan)\.ts$/.test(local)) return "island";
    }
    return chunk;
  };
}
