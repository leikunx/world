import { threeChunks } from "@libraries/development-automation/three-chunks";
import type { GetManualChunk } from "rollup";

export function chunks(): GetManualChunk {
  const engine = threeChunks();
  return (id, graph) => {
    const chunk = engine(id, graph);
    if (/\/(GLTFLoader|BufferGeometryUtils)\.js$/.test(id)) return "gltf";
    if (/\/(elevation\.ts|sites\.json|copernicus\.json|roads\.json|bamin-layout\.ts)$/.test(id))
      return "survey";
    if (/\/(streets|crossings|hill)\.ts$/.test(id)) return "waterfront";
    if (
      /\/(bamin|land-cover|music-stage|phase-two)\.ts$/.test(id) ||
      /\/(jingfeng|phase-two)\.json$/.test(id)
    )
      return "gardens";
    if (/\/(south-axis|terrain|lakeside|waterways|dewang-square)\.ts$/.test(id)) return "landscape";
    if (id.endsWith("/models/landmarks.json")) return "studies";
    if (/\/(college|study-plaza|aiqiu|siyuan|natatorium|golf|library|entrance)\.ts$/.test(id))
      return "landmarks";
    if (/\/(extension|lin-jican|stadium|courts)\.ts$/.test(id)) return "districts";
    return chunk;
  };
}
