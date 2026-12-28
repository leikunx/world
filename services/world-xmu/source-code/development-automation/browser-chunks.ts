import { packOutlines } from "./map-outlines";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { packGround } from "./ground";

const strip = "\0xmu-terrain-";

// Keep the full grid behind its existing dynamic import. Static imports
// within that module let Vite preload every strip in the same request wave.
export function browserChunks(): Plugin {
  const parts = new Map<string, string>();
  return {
    name: "browser-chunks",
    apply: "build",
    enforce: "post",
    config() {
      // Use the package's ES modules so Rollup can split the renderer and
      // share one instance with GLTFLoader, the game and the campus viewer.
      return { resolve: { alias: [{ find: /^three$/, replacement: "three/src/Three.js" }] } };
    },
    resolveId(id) {
      if (parts.has(id)) return id;
    },
    load(id) {
      if (id.endsWith("/pages/home/map-survey.ts"))
        return (
          'import {expandOutlines} from "./outline-transfer";' +
          "export default expandOutlines(JSON.parse(" +
          JSON.stringify(packOutlines()) +
          "))"
        );
      if (parts.has(id)) return "export default " + JSON.stringify(parts.get(id));
    },
    transform(source, id) {
      if (id.includes("/node_modules/three/src/renderers/shaders/") && id.endsWith(".glsl.js")) {
        // Restrict this to plain GLSL literals. Keep line breaks for preprocessor
        // directives and leave all tokens, include markers and pragmas intact.
        return source.replace(/\/\* glsl \*\/`([^`]+)`/g, (literal, code: string) => {
          if (code.includes("\\") || code.includes("${")) return literal;
          const compact = code
            .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, " ")
            .replace(/^[ \t]+|[ \t]+$/gm, "")
            .replace(/\n\n+/g, "\n");
          return "`" + compact + "`";
        });
      }
      // This hook runs after Vite's JSON plugin. Pack the original file
      // and replace its JS export, keeping the same default import shape.
      if (!id.endsWith("/data/survey/terrain/ground.json")) return;
      const { cm, ...grid } = packGround(JSON.parse(readFileSync(id, "utf8")));
      const metadata = JSON.stringify(grid);
      // The packed grid is printable ASCII. Leave headroom for escapes,
      // imports and the module wrapper in the 100,000-byte budget.
      const width = 98_000;
      const first = Math.max(0, width - metadata.length);
      const imports: string[] = [];
      const terms = [JSON.stringify(cm.slice(0, first))];
      for (let i = first; i < cm.length; i += width) {
        const name = "p" + terms.length;
        const key = strip + terms.length;
        parts.set(key, cm.slice(i, i + width));
        imports.push("import " + name + " from " + JSON.stringify(key));
        terms.push(name);
      }
      return imports.join(";") + ";export default {..." + metadata + ",cm:" + terms.join("+") + "}";
    },
  };
}

// Keep dependencies below their consumers. In particular, the GLSL strings
// do not import the shader registry or the renderer that consumes them.
function threeChunk(file: string) {
  if (
    file.startsWith("renderers/shaders/ShaderChunk/") &&
    /\/(lights|shadow|envmap|transmission|tonemapping|uv_)/.test(file)
  )
    return "lighting";
  if (file.startsWith("renderers/shaders/")) return "shaders";
  if (file.startsWith("renderers/webgl/")) {
    if (
      /WebGL(Textures|State|Uniforms|BindingStates|Capabilities|Extensions|Utils)\.js$/.test(file)
    )
      return "gpu";
    return "programs";
  }
  if (/^renderers\/webxr\/WebXR(Controller|DepthSensing)/.test(file)) return "objects";
  if (/^renderers\/(WebGLRenderer|webxr\/)/.test(file)) return "three";
  if (/^(math\/|constants\.js|utils\.js)/.test(file)) return "math";
  if (
    /^(core\/|textures\/|extras\/(ImageUtils|TextureUtils)|renderers\/WebGLRenderTarget)/.test(file)
  )
    return "core";
  if (/^(objects|scenes|lights|cameras|materials)\//.test(file)) return "objects";
  if (/^(extras\/PMREMGenerator|renderers\/WebGLCubeRenderTarget)/.test(file)) return "programs";
  // Only playable characters and their separate studio need these. Bundling
  // them with the simulation or gate mesh pulls campus data into the studio.
  if (
    /^animation\/(AnimationAction|AnimationMixer|PropertyMixer)\.js$/.test(file) ||
    /^geometries\/(Ring|Octahedron|Cylinder)Geometry\.js$/.test(file)
  )
    return "rigging";
  if (file === "geometries/TubeGeometry.js") return "east";
  // Let the viewer own its selection outlines and orbit controls, and
  // keep the cone used by the valley with the district that displays it.
  if (/^(geometries\/(Edges|Cone)Geometry|extras\/Controls)\.js$/.test(file)) return;
  if (
    /^(extras\/(core\/|curves\/|lib\/earcut|Earcut|ShapeUtils)|geometries\/)/.test(file) &&
    !/^geometries\/(Box|Plane|Polyhedron|Icosahedron)Geometry\.js$/.test(file)
  )
    return "gates";
  // The GLTF loader always needs these shapes and animation tracks alongside
  // BufferGeometry. Both entry points share this ~80 KB core chunk.
  if (/^(animation|loaders|geometries|extras)\//.test(file)) return "core";
}

// Only group modules used together. Let Rollup place optional features
// such as the desktop compositor, orbit controls, guide and map on demand.
export function moduleGroup(id: string) {
  if (/\/xmu-campus-switch\/src\/(index\.ts|button\.css|destinations\.ts)$/.test(id))
    return "switcher";
  // The opening land, water and air travel factories have no runtime imports.
  if (/\/world-actors\/(boat|canopy|drive)\.ts$/.test(id)) return "streets";
  // Large, immutable campus coordinates can be cached across UI changes.
  if (id.endsWith("/backend-service/social-table.ts")) return "stamp-locations";
  if (id.endsWith("/world-actors/trials.ts")) return "trials";
  if (id.includes("/world-actors/")) return "actors";
  if (id.startsWith(strip)) return "terrain" + id.slice(strip.length);
  const three = id.split("/node_modules/three/")[1];
  if (three?.startsWith("src/")) return threeChunk(three.slice(4));
  if (three?.endsWith("/loaders/GLTFLoader.js") || three?.includes("/jsm/utils/")) return "three";
  // Let the small entry read the outfit without importing the renderer.
  // Save validation and landmark bounds are also used by the game.
  // The lake entry pose is read by both save recovery and the camera.
  // Keep it in this game-only chunk so ground saves need no extra request.
  if (
    /\/backend-service\/(save|landmarks)\.ts$/.test(id) ||
    /\/pages\/home\/(persistence|lake-flight|outfits|cars|arts-plan)\.ts$/.test(id)
  )
    return "save";
  if (id.endsWith("/geometries/RoundedBoxGeometry.js")) return "actors";
  if (id.endsWith("/shared/game-quality.ts")) return "streets";
  // Vite also adds its modulepreload polyfill to the issue board.
  // Leave that module shared so it cannot pull in the game decoder.
  if (
    /\/shared\/(site|quality|telemetry|warm|parts|read-model|expand-model|download|geometry-transfer)\.ts$/.test(
      id,
    ) ||
    id.endsWith("/world-performance/quality.ts") ||
    id.startsWith("\0vite/preload-") ||
    id.includes("/node_modules/fzstd/")
  )
    return "launch";
  // The launcher validates the selected character on every saved visit.
  // Avoid a separate tiny request now that both entry points share the rig.
  if (id.endsWith("/backend-service/characters.ts")) return "launch";
  if (id.endsWith("/shared/background-model.ts")) return "mooring";
  // The HUD renders JSX on every game visit. The board and studio use DOM.
  if (id.endsWith("/shared/dom/jsx-runtime.ts")) return "opening-controls";
  if (id.endsWith("/data/survey/east-neighbors/footprints.json")) return "east";

  // Only the opening streets include the arch lettering. Other inscriptions
  // arrive with the district and stay off the critical path to the first frame.
  if (id.endsWith("/data/survey/inscriptions/Danan.json")) return "streets";
  if (id.includes("/data/survey/inscriptions/") && id.endsWith(".json"))
    return "district-inscriptions";

  if (id.endsWith("/sea-horizon.json")) return "seafront";
  const file = id.split("/pages/home/")[1];
  if (!file) return;
  if (file === "ironman-motion.ts") return "rigging";
  // The viewer and guided cameras share the site survey. Neither needs
  // to import the playable interiors, finishes or seating controls.
  // These modules are reached together from the same static imports.
  // Keep them in their existing loading phases and leave activities lazy.
  if (/^(haiyun-(indoor-)?location|district-fronts)\.ts$/.test(file)) return "district-fronts";
  if (/^(chemistry-(hall-finishes|palm)|ziqin-paving|campus-roofs|hall-walk)\.ts$/.test(file))
    return "chemistry-site";
  if (/^(physics-desk|bank-campus-guide)\.ts$/.test(file)) return "interiors";
  if (/^(tunnel-interior|tunnel-east-landscape|west-portal-finish)\.ts$/.test(file))
    return "tunnels";
  if (/^(law-courts-plan)\.ts$/.test(file)) return "college-entrances";
  if (/^(furong-joinery|furong-houses|furong-roofs|sail-profile)\.ts$/.test(file))
    return "furong-houses";
  if (/^(yanwu|baicheng)-ramps\.ts$/.test(file)) return "coastal-ramps";
  if (
    /^(sports-front|west-mail-services|college-scenes|chow-institute|economics-front|chemistry-tour)\.ts$/.test(
      file,
    )
  )
    return "college-scenes";
  // The large district meshes stay off the opening frame. The HUD has
  // separate controls shared by keyboard and touch.
  if (/^(software-park|entrances)\.ts$/.test(file)) return "building-access";
  // The entry HUD always uses the atlas and campus lookup tables. Keep
  // these together with their consumers even when resuming inside a district.
  if (/^(public-places|nanguang-window)\.ts$/.test(file)) return "actors";
  if (
    /^(hud|touch-actions|standby|atlas|haiyun-student-stop|mailbox-approach|nanguang-trail|walking-area|walking-location|nanputuo-stop)\.ts$/.test(
      file,
    )
  )
    return "opening-controls";
  if (file === "arts-passage.ts" || file === "sea-front.ts") return "arts";
  if (/^arts\/(axes|terrace-plan|grounds)\.ts$/.test(file)) return "arts-plan";
  if (file === "arts/arc-stone.ts") return "arts-stone";
  if (file === "arts/tour.ts") return "arts-tour";
  if (/^arts\/(academy|cafe|concert|studio|pianos)\.ts$/.test(file)) return "arts-rooms";
  if (/^arts\/(auditorium|seats|finish|cheeks|frame)\.ts$/.test(file)) return "arts-rooms";
  if (/^arts\/(recital|orchestra)\.ts$/.test(file)) return "recital";
  if (file === "arts/chair-plan.ts" || file === "arts/chair-cushion.ts") return "arts-chairs";
  if (file.startsWith("arts/") && file.endsWith(".ts")) return "arts";
  // Both the orbit viewer and the streamed district register reduced
  // meshes. Do not pull the entire playable gateway into the wall layer.
  if (
    [
      "east-plan.ts",
      "haiyun-gate-location.ts",
      "teaching-passage.ts",
      "xili-plan.ts",
      "tunnel-facilities.ts",
      "hillside-lots.ts",
      "zengcuoan-plan.ts",
      "gates.ts",
      "mooring.json",
      "detail-shapes.ts",
      "furong-plan.ts",
    ].includes(file)
  )
    return "mooring";
  if (/^(model|siming|hero|changfeng)-transfer\.ts$/.test(file)) return "launch";
  if (file === "opening-route.ts") return "launch";
  // Both camera and chassis motion run with the streets loaded from the first frame.
  // The first radar and proximity prompts also read the building approaches.
  if (
    /^(ziqin-frame|chen-plaza|furong-court|haibin-lots|building-approach|museum-approach|classroom-lectern|science-plan|science-programme)\.ts$/.test(
      file,
    )
  )
    return "streets";
  // The HUD uses these locations for nearby exterior visits and trail cues.
  if (
    /^(lab-approach|materials-approach|police-approach|residence-front|outdoor-visit|wulao-guide|furong-east-gate|furong-facilities)\.ts$/.test(
      file,
    )
  )
    return "streets";
  if (/^(map-survey|outline-transfer|chase-motion|entrance-camera|drive-motion)\.ts$/.test(file))
    return "streets";
  // Board motion and plaza coordinates are read by the opening game and HUD.
  if (/^(board-flight-motion|sanjia-plaza(-location)?)\.ts$/.test(file)) return "streets";
  // Keep the first street view's instanced building detail and roof contacts together.
  if (/^(static-batches|roof-surfaces|window-detail|chemistry-hall-lot)\.ts$/.test(file))
    return "streets";
  // The opening view shares frame sizing and its draw pass. Desktop effects
  // and district shaders load when their respective views need them.
  if (
    file === "quality.ts" ||
    file === "draw-scene.ts" ||
    file === "physics-visit.ts" ||
    file === "haiyun-visit.ts"
  )
    return "streets";
  if (
    /^(gate-clearance|road-markings|gate-gardens|danan-gate|qunxian-gate|danan-details|danan-planting|foundation|building-grades|relief|siming-range|kindergarten-bank|kindergarten-ground|terrain|grades|noise|beach-profile|swans|atmosphere|campus|plants|gate-stone|signs)\.ts$/.test(
      file,
    )
  )
    return "gates";
  // Game recovery and the camera share the link plan below both consumers.
  if (/^chemistry-(plan|link-plan|link-status)\.ts$/.test(file)) return "gates";
  // Small, immediately usable hull and parachute. The detailed models
  // and effects are still independent, on-demand downloads.
  if (file === "travel-gear.ts") return "gates";
  // Frame scheduling and the coastal path are also used without a crowd.
  // Keep both out of the optional pedestrian import (including remote saves).
  if (["hulishan-line.ts", "car-preview.ts"].includes(file)) return "actors";
  // A local square and the full district share one fitted step reader.
  if (/^(walk-surfaces|vicinity|area-frame|opening-area|chemistry-link-signs)\.ts$/.test(file))
    return "vicinity";
  // The opening crowd and the district both use these small position tables.
  if (/^(haibin-rows|nanguang-stations)\.ts$/.test(file)) return "haibin-rows";
  if (
    /^(pedestrians|pedestrian-(shapes|gait)|crowd(-contact)?|walking-routes|mural-viewers|still-framing|sanjia-students)\.ts$/.test(
      file,
    )
  )
    return "pedestrians";
  // The motorcycle chassis has to be available before the district arrives.
  // Keep the simulation in actors. The frame loop and sound are used
  // only by the game entry and can be packed with that consumer.
  if (file === "bike-chassis.ts") return "actors";
  // The opening buses reuse the rounded vehicle geometry.
  if (file === "danan-bus.ts") return "actors";
  // Proximity scheduling uses the opening collision and transfer state.
  if (file === "nearby.ts") return "actors";
  // The movement controller checks the room floor before starting a vehicle.
  // The room boundary reads game landmarks. Keep it out of the mooring
  // geometry shared with the standalone viewer, which needs no game save.
  if (file === "haiyun-rooms.ts" || file === "haiyun-room-plan.ts") return "actors";
  // Movement checks use the tunnel coordinates without loading its scenery.
  if (/^(mural-space|tunnel-(progress|bench-plan))\.ts$/.test(file)) return "actors";
  // Character visuals share the opening rig chunk. The leg solver reads
  // ground contact from the game, so keep the game and chassis below it.
  if (
    /^(actors|hero|hero-(gait|balance|legs|leg-ik)|greeting|rig-cache|rig-mesh|roster-paint|mech-colors)\.ts$/.test(
      file,
    )
  )
    return "roster-paint";
  // Chase and seated cameras share the opening rig, slope checks and leg IK.
  // Keep the arrival framing and its lot coordinates in the same request.
  if (
    /^((follow|slope|chemistry|taiwan|yanwu|qinye|furong|tunnel|north|teaching)-camera|chemistry-plinth|(lu|huaqiao)-approach|dining-(action|sit)-pose|furong-plaza|qinye-front|lot-kit)\.ts$/.test(
      file,
    )
  )
    return "roster-paint";
  // Opening model adjustments and chemistry framing share the game renderer.
  if (
    /^(opening|blender-buildings|lingyun-(pass|gates)|chemistry-(directory|foliage))\.ts$/.test(
      file,
    )
  )
    return "roster-paint";
  // Each car imports the shared hardware. A tour or distant save needs neither.
  if (/^sport-(panels|plate|wheels)\.ts$/.test(file)) return "car-parts";
  if (file === "gt3.ts" || file === "gt3-body.ts") return "gt3";
  if (file === "vehicle.ts" || file === "sport-trim.ts") return "electric-coupe";
  // The opening minimap uses the shoreline path. Walking and driving also
  // need the stair profiles before the district meshes arrive.
  // Shore boarding shares the movement collision checks. Sports cameras
  // read the full grid on first use.
  if (
    /^(game|stair-profile|obstacle-grid|college-steps|nanguang-plan|hillside-steps|fengyu-plan|kindergarten-steps|library-steps|reservoir-path|reservoir-loop|shore-boarding|details)\.ts$/.test(
      file,
    )
  )
    return "actors";
  if (
    /^(net-courts|haiyun-sports|football-goal|districts|living|living-kit|luxun|academic|library-forecourt|dining|furong-walks)\.ts$/.test(
      file,
    )
  )
    return "gardens";
  // Load the field adjustments as one request with the full height grid.
  // The science square also locates the opening stairways.
  if (/^(field-grades|furong-grade|haiyun-sports-grade|golf-grade|lingyun-apron)\.ts$/.test(file))
    return "field-grades";
  // The district builds the shore as a unit. Its boughs and reeds both
  // use the garden geometry helpers, so keep the dependency one-way.
  if (/^reservoir-(garden|shore|grove|court)\.ts$/.test(file)) return "seafront";
  if (
    /^(furong-shops|furong-arcades|interior-finish|shop-interiors|classroom|teaching-halls)\.ts$/.test(
      file,
    )
  )
    return "interiors";
  // Only the streamed district constructs the waterfront. Keep the short
  // path used by early pedestrians and the shared tower shells independent.
  if (
    /^(bridge-illumination|bridge-walkways|huandao-verge|hulishan|hulishan-bank|road-surfaces|sea-horizon|seaside-sections)\.ts$/.test(
      file,
    )
  )
    return "seafront";
  // Collision and portal geometry travel with the district. The lining
  // shader and the mural gallery stay behind separate proximity imports.
  if (file === "passages.ts" || file === "lingyun-bore.ts" || file === "furong-portal.ts")
    return "tunnels";
  // Only the assembled district builds entrances and dining interiors.
  // Haiyun's relocated dining halls share the support index with the other
  // dining rooms. Keep these together and leave room in the east chunk.
  // Keep the Qinye palette and Lianxing arrival coordinates with their stairs.
  if (
    /^(campus-approaches|science-stone|science-portico|science-roof|landmark-stairs|qinye-landing|living-palette|housing-steps|stairwell|lianxing-(approach|stairs)|porch-plan|haiyun-neighbors|haiyun-life|teaching-signs|haiyun-wing-details|dining-rooms|(furong|nanguang)-(counter|dining))\.ts$/.test(
      file,
    )
  )
    return "building-access";
  // These residential lanes share paving and shade trees with the east
  // terraces. They are only needed with the assembled district.
  if (
    /^(east-.+|danan-lanes|fengting-court|lingyun-court|xili-street|faculties|faculty-annexes|haibin-dining|law-approach|baicheng-bridge|baicheng-walk)\.ts$/.test(
      file,
    )
  )
    return "east";
  if (/^(dusk|postcard|nature)-/.test(file) && !file.endsWith("-scenes.ts")) return "gardens";
  // The chemistry rebuild and other district buildings share entrance geometry.
  // Keep the helpers upstream of both to avoid a cycle through the paving.
  if (/^(college-kit|frontage)\.ts$/.test(file)) return "college-entrances";
  if (/^chemistry-(site|annex|hall|stairs|link)\.ts$/.test(file)) return "chemistry-site";
  // The campus buildings and sports grounds are drawn together. Share
  // one existing district chunk and keep room for new scenery.
  if (
    /^(athletic-grounds|yanwu-basket|sports-halls|golf|field-exercise|running-tracks)\.ts$/.test(
      file,
    )
  )
    return "colleges";
  if (
    /^(college-.+|architecture|fengyu|historic|songen|jiannan|ziqin)\.ts$/.test(file) &&
    file !== "college-scenes.ts"
  )
    return "colleges";
}
