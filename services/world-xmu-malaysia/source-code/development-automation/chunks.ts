import { threeChunks } from "@libraries/development-automation/three-chunks";
import type { GetManualChunk } from "rollup";

export function chunks(): GetManualChunk {
  // Leave the curve and ring constructors with the bicycle. The lettering
  // and Sepang share their own lazy polygon triangulator.
  const cycleParts =
    /\/(?:extras\/(?:curves\/[^/]+|core\/(?:Curve|Interpolations))|geometries\/(?:Tube|Torus|Cylinder)Geometry)\.js$/;
  const engine = threeChunks({
    exclude: (id) =>
      cycleParts.test(id) || /\/extras\/(ShapeUtils|Earcut|lib\/earcut)\.js$/.test(id),
  });
  return (id, graph) => {
    const chunk = engine(id, graph);
    if (/\/(GLTFLoader|BufferGeometryUtils)\.js$/.test(id)) return "gltf";
    // Player movement depends only on the survey. Keep it out of the
    // entry chunk as UI integrations grow.
    if (id.endsWith("/frontend-web-ux/src/player.ts")) return "movement";
    // The link directory is part of the survey. Keep the ten actual meshes
    // and the drawing library out of this startup chunk.
    if (id.endsWith("/data/sepang/directory.json")) return "survey";
    // Collision bins use only the survey and are also needed by the
    // first walk. Keep them with the same terrain and gate dimensions.
    if (/\/frontend-web-ux\/src\/(navigation\.ts|gate-basin\.json)$/.test(id)) return "survey";
    // The pitch and hill evaluate poses at module load. Keep the complete
    // terrain dependency chain together even when a new lazy route shares it.
    if (
      /\/frontend-web-ux\/src\/(survey|athletics|grandstand|landform|sepang-grade|hill|districts|perimeter|forecourt)\.ts$/.test(
        id,
      )
    )
      return "survey";
    // Residences reuse the teaching halls' roof band. Keep that dependency
    // within the same module, then assemble the independent outdoor sites.
    if (
      /\/frontend-web-ux\/src\/(kit|academic|entry|gatehouses|lamps|residences|residence-fronts)\.ts$/.test(
        id,
      )
    )
      return "architecture";
    if (/\/frontend-web-ux\/src\/(west|sports|street|waterfront)\.ts$/.test(id))
      return "facilities";
    if (/\/frontend-web-ux\/src\/(paving|academic-walks|road-markings)\.ts$/.test(id))
      return "paving";
    if (
      /\/frontend-web-ux\/src\/(trees|botany|planting|beds|ground|light|cladding|lake)\.ts$/.test(
        id,
      )
    )
      return "landscape";
    // Every ground view uses the glazed façades, shelter and lake reflections.
    // Reuse this chunk for diagnostic layers and the foyer's planar projection.
    if (
      /\/frontend-web-ux\/src\/(planar|reflections|lake-reflection|glazing|walk-facades|plaza|evening|shelter)\.ts$/.test(
        id,
      )
    )
      return "reflections";
    return chunk;
  };
}
