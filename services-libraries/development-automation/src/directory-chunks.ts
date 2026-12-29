import { threeChunks } from "./three-chunks";

export function directoryChunks(catalog: string): ReturnType<typeof threeChunks> {
  const engine = threeChunks();
  return (id, graph) => {
    const chunk = engine(id, graph);
    if (id.endsWith("/GLTFLoader.js")) return "gltf";
    if (
      id.endsWith("/" + catalog) ||
      id.endsWith("/world-resources/src/part-policy.ts") ||
      id.endsWith("/world-resources/src/network-events.ts") ||
      /\/(places|resources|regions|preferences|arrival)\.ts$/.test(id)
    )
      return "directory";
    return chunk;
  };
}
