import { threeChunks } from "@libraries/development-automation/three-chunks";
import type { GetManualChunk } from "rollup";

export function engineChunks(): GetManualChunk {
  const engine = threeChunks({
    prefix: "three-",
    targetBytes: 100_000,
    moduleOverhead: 65,
    cacheEmpty: true,
  });
  return (id, graph) => {
    const chunk = engine(id, graph);
    // Keep the static kit independent of the animated avatar loader.
    // All routes need the former, only third person needs the latter.
    if (id.endsWith("/GLTFLoader.js") || id.endsWith("/SkeletonUtils.js")) return "geometry-reader";
    // The monument also uses mergeGeometries. Leave that small helper
    // separate so it cannot pull in GLTFLoader on the first walk.
    if (
      /\/three\/src\/(animation\/|math\/(?:Interpolant\.js|interpolants\/)|loaders\/|objects\/(?:SkinnedMesh|Skeleton|Bone)\.js|materials\/MeshPhysicalMaterial\.js)/.test(
        id,
      )
    )
      return "actor-runtime";
    // The model transforms are data-only leaves. Keeping all their consumers
    // in the same chunk as the values they read at module initialization
    // prevents campus -> tennis -> campus and navigation -> moon -> navigation.
    // The stands remain lazy with the sports scene.
    if (id.endsWith("/data/survey/nanqiang-square.json")) return "navigation";
    if (
      id.endsWith("/data/survey/swim-gallery.json") ||
      id.endsWith("/data/survey/sports-hall.json") ||
      id.endsWith("/data/survey/range.json") ||
      id.endsWith("/data/survey/north-return.json") ||
      id.endsWith("/src/market.ts") ||
      id.endsWith("/data/survey/north-market.json")
    )
      return "commercial";
    if (
      id.endsWith("/data/survey/south-refectory.json") ||
      id.endsWith("/data/survey/lab-annex.json") ||
      id.endsWith("/data/survey/gallery-links.json") ||
      id.endsWith("/src/gallery-links.ts") ||
      id.endsWith("/src/finish-kind.ts") ||
      id.endsWith("/data/survey/south-stairs.json") ||
      id.endsWith("/src/library-approach.ts") ||
      id.endsWith("/src/approach-geometry.ts") ||
      id.endsWith("/data/survey/library-approach.json") ||
      id.endsWith("/src/court-profile.ts") ||
      id.endsWith("/data/survey/teaching-courts.json") ||
      id.endsWith("/data/survey/stage-landings.json") ||
      id.endsWith("/data/survey/qixia-islet.json")
    )
      return "lake-courts";
    if (/\/data\/survey\/(amphitheatre|canteen)\.json$/.test(id)) return "campus";
    if (
      /\/data\/survey\/(summit|tennis-hall|cui-gazebo|north-entrance|entrances|residence-profiles|fengting-plates|qinye-bay|nanguang-bank|foothills|qunxian|jingxian-gazebo)\.json$/.test(
        id,
      )
    )
      return "exterior";
    if (/frontend-web-ux\/src\/(hills|sport-model|tennis)\.ts$/.test(id)) return "campus";
    if (/frontend-web-ux\/src\/(teaching-courts|moon|yulan|cui|islet|north-quarter)\.ts$/.test(id))
      return "navigation";
    // Keep both helpers beside the loader to avoid extra first-visit requests.
    if (
      id.endsWith("/city-runtime/src/resource-parts.ts") ||
      id.endsWith("/world-resources/src/part-integrity.ts")
    )
      return "campus";
    if (
      id.match(
        /frontend-web-ux\/src\/(college-massing|south-refectory|theatre|foothill-sites|library|architecture|court-facades|residential-sites|residential-fronts|beds|colleges|music|landmarks|gym|reading-room|north-hall|threshold|residences|kit|profile-geometry|survey|districts|resources|runs|finishes)\.ts$/,
      )
    )
      return "campus";
    if (
      /frontend-web-ux\/src\/(terrain-rows|avenues|tunnel|crossings|site-plan|land|navigation|places|journey|plantings|sports-sites|lake-trail|perspective)\.ts$/.test(
        id,
      )
    )
      return "navigation";
    // Keep the walk-only helpers separate from the direct campus view.
    // All three are necessary on both walk tiers. Avatar and bicycle
    // use mergeGeometries after the walk is already available.
    if (
      id.endsWith("/src/plants.ts") ||
      id.endsWith("/BufferGeometryUtils.js") ||
      id.endsWith("/Reflector.js")
    )
      return "landscape";
    if (id.endsWith("/src/kit-meshes.ts") || id.endsWith("/architecture.glb?url&chunks"))
      return "campus";
    if (id.endsWith("/src/ground-geometry.ts")) return "navigation";
    if (
      id.endsWith("/avenues.json") ||
      id.endsWith("/residential-streets.json") ||
      id.endsWith("vite/preload-helper.js")
    )
      return "exterior";
    // After actor code is split out, four pairs of engine chunks fit
    // together. The 9/10 group has no dependency on 8. Rollup output
    // is checked for cycles and the 100 kB limit on every build.
    if (chunk === "three-1") return "three-2";
    if (chunk === "three-7") return "three-6";
    if (chunk === "three-10") return "three-9";
    if (chunk === "three-8") return "three-11";
    return chunk;
  };
}
