import { threeChunks } from "@libraries/development-automation/three-chunks";
import type { GetManualChunk } from "rollup";

export function chunks(): GetManualChunk {
  const engine = threeChunks();
  return (id, graph) => {
    const chunk = engine(id, graph);
    if (id.endsWith("/GLTFLoader.js")) return "gltf";
    if (id.endsWith("/world-resources/src/part-policy.ts")) return "directory";
    if (/\/(places\.json|(?:places|resources|regions|preferences|arrival)\.ts)$/.test(id))
      return "directory";
    return chunk;
  };
}
