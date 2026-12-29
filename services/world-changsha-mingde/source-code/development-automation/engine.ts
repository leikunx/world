import { threeChunks } from "@libraries/development-automation/three-chunks";
import type { GetManualChunk } from "rollup";

function featureChunk(id: string) {
  const part = id.split("/node_modules/three/src/")[1];
  if (!part) return;
  // The player decodes GLTF; the atlas and walk scenery read Sculta solids.
  if (
    /^loaders\/(Cache|FileLoader|ImageBitmapLoader|ImageLoader|Loader|LoaderUtils|LoadingManager|TextureLoader)\.js$/.test(
      part,
    ) ||
    part === "materials/MeshPhysicalMaterial.js"
  )
    return "three-loaders";
  // Paths and tubes share the curve constructors. Keep their interpolations
  // together so the renderer buckets cannot pull them back through Curves.
  if (part.startsWith("extras/curves/") || /^extras\/core\/(Curve|Interpolations)\.js$/.test(part))
    return "three-curves";
  // Street polygons also need triangulation. Their white view can use it
  // without importing the curves, paths, and portico's extrusion code.
  if (/^extras\/(ShapeUtils|Earcut|lib\/earcut)\.js$/.test(part)) return "three-triangulation";
  // The portico uses the extruder. The white atlas reads prebuilt solids.
  if (
    /^extras\/core\/(CurvePath|Path|Shape)\.js$/.test(part) ||
    /^geometries\/(Extrude|Shape)Geometry\.js$/.test(part)
  )
    return "shuren-vault";
}

export function engineChunks(): GetManualChunk {
  const engine = threeChunks({
    prefix: "three-",
    targetBytes: 81_500,
    moduleOverhead: 65,
    cacheEmpty: true,
    exclude: (id) => !!featureChunk(id),
  });
  return (id, graph) => {
    // These features load together in the coloured campus. The white
    // model and the route planner use separate geometry and collision data.
    if (
      /\/frontend-web-ux\/src\/(arts-square|hall-art|hall-doors|gate|east-inscription|east-lions)\.ts$/.test(
        id,
      ) ||
      /\/frontend-web-ux\/src\/(covered-walk|court-art|west-court|landmark-signs)\.ts$/.test(id) ||
      /\/frontend-web-ux\/src\/(courts|grove|forecourt-garden|inscribed-stones)\.ts$/.test(id) ||
      /\/frontend-web-ux\/src\/(clock-gallery|clock-exhibit|clock-paving)\.ts$/.test(id)
    )
      return "campus-frontage";
    if (id.endsWith("/frontend-web-ux/src/shuren-vault.ts")) return "shuren-vault";
    const feature = featureChunk(id);
    if (feature) return feature;
    const chunk = engine(id, graph);
    // Let Rollup keep skinning with the player, tubes with the bicycle,
    // and tire geometry with the two vehicles. None are needed in the atlas.
    const part = id.split("/node_modules/three/src/")[1];
    if (
      part &&
      (part.startsWith("animation/") ||
        part.startsWith("math/interpolants/") ||
        part === "math/Interpolant.js" ||
        /^objects\/(Bone|Skeleton|SkinnedMesh)\.js$/.test(part) ||
        /^geometries\/(Tube|Torus)Geometry\.js$/.test(part))
    )
      return;
    // Both the walk and the coloured model draw the raised portico. Keep
    // it independently cacheable, leaving the exhibition in the interior load.
    if (/\/frontend-web-ux\/src\/(shuren-(shell|finish)|north-lobby)\.ts$/.test(id))
      return "portico";
    if (id.endsWith("/data/survey/urban-height.json")) return "urban-height";
    return chunk;
  };
}
