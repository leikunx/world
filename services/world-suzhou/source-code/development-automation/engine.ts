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
    // Keep the large checked roof separate from the lazy Gate of the Orient entry.
    if (id.endsWith("/data/survey/landmarks/wing.json")) return "suzhou-centre-wing";
    if (id.endsWith("/data/survey/landmarks/plaza.json")) return "suzhou-centre";
    if (id.endsWith("/GLTFLoader.js") || id.endsWith("/BufferGeometryUtils.js"))
      return "geometry-reader";
    // Both playable districts need bridges and foliage. Keep those out of
    // the atlas and the white preview, and keep street houses out of the garden.
    if (id.endsWith("/city-runtime/src/foliage.ts") || id.endsWith("/city-runtime/src/workshop.ts"))
      return "foliage";
    const local = id.split("/frontend-web-ux/src/")[1];
    if (local && /^(bridges|foliage|workshop|walking)\.ts$/.test(local)) return "foliage";
    if (local && /^(courts|townhouses|roofs)\.ts$/.test(local)) return "townhouses";
    if (local === "museum-shell.ts" || id.endsWith("/data/survey/museum-parts.json"))
      return "museum-shell";
    return chunk;
  };
}
