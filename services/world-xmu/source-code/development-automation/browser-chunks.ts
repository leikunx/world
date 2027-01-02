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
      /WebGL(Textures|State|Uniforms|UniformsGroups|BindingStates|Capabilities|Extensions|Utils|Output)\.js$/.test(
        file,
      )
    )
      return "gpu";
    return "programs";
  }
  if (/^renderers\/webxr\/WebXR(Controller|DepthSensing)/.test(file)) return "objects";
  if (file === "renderers/webxr/WebXRManager.js") return "programs";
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
  if (id.endsWith("/backend-service/social-table.ts")) return "stamp-locations";
  if (id.endsWith("/backend-service/social-sites.ts")) return "stamp-book";
  if (id.endsWith("/world-actors/trials.ts")) return "trials";
  if (id.includes("/world-actors/")) return "actors";
  if (id.startsWith(strip)) return "terrain" + id.slice(strip.length);
  const three = id.split("/node_modules/three/")[1];
  if (three?.startsWith("src/")) return threeChunk(three.slice(4));
  if (three && /\/jsm\/utils\/(BufferGeometryUtils|SkeletonUtils)\.js$/.test(three)) return "gpu";
  if (three?.endsWith("/loaders/GLTFLoader.js") || three?.includes("/jsm/utils/")) return "three";
  // Let the small entry read the outfit without importing the renderer.
  // Save validation and landmark bounds are also used by the game.
  // The lake entry pose is read by both save recovery and the camera.
  // Keep it in this game-only chunk so ground saves need no extra request.
  if (
    /\/backend-service\/(save|landmarks)\.ts$/.test(id) ||
    /\/pages\/home\/(persistence|account-state|lake-flight|outfits|cars|arts-plan)\.ts$/.test(id)
  )
    return "save";
  if (id.endsWith("/geometries/RoundedBoxGeometry.js")) return "actors";
  if (id.endsWith("/shared/game-quality.ts")) return "streets";
  // Vite also adds its modulepreload polyfill to the issue board.
  // Leave that module shared so it cannot pull in the game decoder.
  if (
    /\/shared\/(site|quality|telemetry|warm|parts|read-model|expand-model|download|geometry-transfer|pilot-transfer)\.ts$/.test(
      id,
    ) ||
    id.endsWith("/backend-service/characters.ts") ||
    id.endsWith("/world-performance/quality.ts") ||
    id.startsWith("\0vite/preload-") ||
    id.includes("/node_modules/fzstd/")
  )
    return "launch";
  if (id.endsWith("/shared/background-model.ts")) return "three";
  // The HUD renders JSX on every game visit. The board and studio use DOM.
  if (id.endsWith("/shared/dom/jsx-runtime.ts")) return "opening-controls";
  if (id.endsWith("/data/survey/east-neighbors/footprints.json")) return "east";
  if (id.endsWith("/data/survey/xmu-map/roofs.json")) return "chemistry-site";
  if (id.endsWith("/data/osm/recreation.json")) return "geography";
  if (id.endsWith("/data/survey/landmark-shells/sails.json")) return "evening";

  // Only the opening streets include the arch lettering. Other inscriptions
  // arrive with the district and stay off the critical path to the first frame.
  if (id.endsWith("/data/survey/inscriptions/Danan.json")) return "streets";
  if (
    (id.includes("/data/survey/inscriptions/") && id.endsWith(".json")) ||
    id.endsWith("/data/survey/haiyun-neighbors/footprints.json")
  )
    return "district-inscriptions";

  if (id.endsWith("/sea-horizon.json")) return "seafront";
  if (/\/frontend-web-ux\/src\/(App\.tsx|styles\.css)$/.test(id)) return "App";
  const file = id.split("/pages/home/")[1];
  if (!file) return;
  // Keep the pause menu usable offline. Only opening the fitting room
  // requests its renderer, portraits and the selected model.
  if (/^(wardrobe(-flow|-loading)?|fox-clues)\.ts$/.test(file) || file === "wardrobe.css")
    return "App";
  // Both dining poses use the opening rig. Keep the arm and leg solvers
  // together so the stair controller fits in the character bundle.
  if (
    /^(ironman-motion|hero-gait|hero-balance|hero-leg-ik|rig-mesh|dining-(sit|action)-pose|greeting)\.ts$/.test(
      file,
    )
  )
    return "rigging";
  if (
    /^(trial-(courses|run|gates|art|timing|story)|trials)\.ts$/.test(file) ||
    file === "trials.css"
  )
    return "trials";
  // The opening terrain and its nearby visit prompts load in the same phase.
  if (
    /^(geography|initial-survey|ground-transfer|heightmap|training-dock|sports-coordinates|shangxian|haibin-plan|baicheng-coast|shoreline|science-programme|physics-visit|haiyun-visit)\.ts$/.test(
      file,
    )
  )
    return "geography";
  // The district scenery imports the college shells and their front surveys together.
  if (/^(haiyun-(indoor-)?location|district-fronts)\.ts$/.test(file)) return "colleges";
  if (/^(chemistry-(hall-finishes|palm)|ziqin-paving|campus-roofs|hall-walk)\.ts$/.test(file))
    return "chemistry-site";
  // These exterior approaches and roof profiles share the district scenery imports.
  if (
    /^(xili-(approach|landing)|porch-sign|old-halls-front|(fengting|lingyun|jingxian|taiwan|lane|lingfeng)-front|furong-(homes|one)|nanguang-homes|fengyu-arrivals|dongyuan-fronts|(yifu|keli|kindergarten)-approach)\.ts$/.test(
      file,
    )
  )
    return "chemistry-site";
  // Keep the shared walking plans with their existing consumers. The western
  // arcade and the southern stairs both load with the district geometry.
  if (file === "software-arcade.ts" || file === "software-arcade-details.ts")
    return "district-inscriptions";
  if (
    file === "haiyun-sports-south.ts" ||
    file === "haiyun-film-courts.ts" ||
    file === "dewang-entrance.ts"
  )
    return "chemistry-site";
  if (
    /^(north-meetings|haiyun-(wing-stamps|block-(presentation|approaches)|sports-south-frame|phase-stops|west-(stops|stamps)|east-descriptions))\.ts$/.test(
      file,
    )
  )
    return "haiyun-wing-stamps";
  // The directory displays numbered buildings and their exterior descriptions together.
  if (
    /^(haiyun-(west-descriptions|edge-stops)|numbered-building-(name|presentation))\.ts$/.test(file)
  )
    return "numbered-building-presentation";
  // The court UI and its partner always open together on demand.
  if (/^dongyuan-(pair|tennis|rally|tennis-view)\.ts$/.test(file)) return "dongyuan-tennis";
  if (file === "stamp-book.ts") return "stamp-book";
  if (/^(perimeter-lines|residence-lines)\.ts$/.test(file)) return "perimeter-lines";
  if (/^haiyun-east-(doors|stops)\.ts$/.test(file)) return "building-access";
  if (
    /^(evening|place-instances|sports-edge|track-approach|bank-surface|law-bank|haibin-bank|daylight|light-study|transit-lots|gate-paving|paving)\.ts$/.test(
      file,
    )
  )
    return "evening";
  if (/^(qunxian-(passage|shrubs)|gate-courts)\.ts$/.test(file)) return "district-inscriptions";
  if (
    /^(physics-desk|bank-campus-guide|tunnel-interior|tunnel-east-landscape|west-portal-finish|furong-(tunnel-gate|storefront-plan|storefronts)|qinye-gallery|temple-landscape)\.ts$/.test(
      file,
    )
  )
    return "interiors";
  if (/^(law-courts-plan|golf-plan|living-kit)\.ts$/.test(file)) return "interiors";
  if (/^(courtyard-gates|residence-arrivals|lingyun-porches)\.ts$/.test(file))
    return "residence-arrivals";
  if (/^(furong-joinery|furong-houses|furong-roofs|sail-profile)\.ts$/.test(file))
    return "furong-houses";
  if (/^(yanwu|baicheng)-ramps\.ts$/.test(file)) return "coastal-ramps";
  if (
    /^(sports-front|sports-halls|west-mail-services|college-scenes|chow-institute|economics-front|chemistry-tour|haiyun-academic-address)\.ts$/.test(
      file,
    )
  )
    return "chemistry-site";
  // The large district meshes stay off the opening frame. The HUD has
  // separate controls shared by keyboard and touch.
  // Load the west-wing GLB adjustment with its district, before the model is decoded.
  if (/^(software-park(-model)?|entrances)\.ts$/.test(file)) return "building-access";
  // The entry HUD always uses the atlas and campus lookup tables. Keep
  // these together with their consumers even when resuming inside a district.
  if (/^(public-places|nanguang-window|teaching-aliases|exterior-discovery)\.ts$/.test(file))
    return "actors";
  if (
    /^(hud|touch-actions|standby|route-recovery|atlas|haiyun-student-stop|mailbox-approach|nanguang-trail|walking-area|walking-location|nanputuo-stop)\.ts$/.test(
      file,
    )
  )
    return "opening-controls";
  if (
    /^(stream-campus|main|sound|frame-loop|group-prompt)\.ts$/.test(file) ||
    file === "index.tsx" ||
    file === "route-recovery.css"
  )
    return "App";
  if (
    /^(arts-passage|sea-front|reservoir-paving|coastal-verges|north-footways|apartment-walk|north-planters)\.ts$/.test(
      file,
    )
  )
    return "arts";
  if (/^arts\/(axes|terrace-plan|grounds)\.ts$/.test(file)) return "arts-plan";
  if (file === "arts/arc-stone.ts") return "arts-stone";
  if (file === "arts/tour.ts") return "chemistry-site";
  if (/^arts\/(academy|cafe|concert|studio|pianos)\.ts$/.test(file)) return "arts-rooms";
  if (/^arts\/(auditorium|seats|finish|cheeks|frame)\.ts$/.test(file)) return "arts-rooms";
  if (/^arts\/(recital|orchestra)\.ts$/.test(file)) return "recital";
  if (file === "arts/chair-plan.ts" || file === "arts/chair-cushion.ts") return "arts-chairs";
  if (file.startsWith("arts/") && file.endsWith(".ts")) return "arts";
  // These static surveys share the renderer phase in the game and the viewer.
  // The leaf plans fit with the geometry utilities and have no renderer imports.
  if (/^(xili-plan|zengcuoan-plan|haiyun-dining-plan)\.ts$/.test(file)) return "gpu";
  if (
    [
      "east-plan.ts",
      "haiyun-gate-location.ts",
      "teaching-passage.ts",
      "tunnel-facilities.ts",
      "hillside-lots.ts",
      "gates.ts",
      "mooring.json",
      "detail-shapes.ts",
      "furong-plan.ts",
    ].includes(file)
  )
    return "three";
  if (/^(model|siming|hero|changfeng)-transfer\.ts$/.test(file)) return "launch";
  // The launcher must choose the library survey before loading any scenery.
  if (file === "opening-route.ts" || file === "library-frame.ts") return "launch";
  // Both camera and chassis motion run with the streets loaded from the first frame.
  // The first radar and proximity prompts also read the building approaches.
  if (
    /^(ziqin-frame|chen-plaza|furong-court|haibin-lots|building-approach|museum-approach|classroom-lectern|science-plan)\.ts$/.test(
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
  if (file === "quality.ts" || file === "draw-scene.ts") return "streets";
  if (
    /^(gate-clearance|road-markings|gate-gardens|danan-gate|qunxian-gate|danan-details|danan-planting|foundation|building-grades|relief|siming-range|kindergarten-bank|kindergarten-ground|terrain|grades|noise|beach-profile|swans|atmosphere|campus|plants|gate-stone|signs)\.ts$/.test(
      file,
    )
  )
    return "gates";
  // The building transforms are also used on regional save restores.
  if (file === "library-facade.ts") return "gates";
  // Game recovery and the camera share the link plan below both consumers.
  if (/^chemistry-(plan|link-plan|link-status)\.ts$/.test(file)) return "gates";
  // Both opening model adjustments and balconies already load the gate heights.
  // Keep the small lintel fit with those heights on regional save restores.
  if (file === "haiyun-six.ts") return "gates";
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
    /^(pedestrians|pedestrian-(shapes|gait)|crowd(-contact)?|walking-routes|street-walkers|mural-viewers|still-framing|sanjia-students)\.ts$/.test(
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
  // The opening rig and wardrobe share the model cache and suit colours.
  if (file === "rig-cache.ts" || file === "mech-colors.ts") return "actors";
  // Keep character visuals and the ground contact controller in the rig chunk.
  if (/^(actors|hero|hero-legs|roster-paint|watercraft)\.ts$/.test(file)) return "roster-paint";
  // Chase and seated cameras share the opening rig and slope checks.
  // Keep the arrival framing and its lot coordinates in the same request.
  if (
    /^((follow|slope|chemistry|taiwan|yanwu|qinye|furong|tunnel|north|teaching)-camera|chemistry-plinth|(lu|huaqiao)-approach|furong-plaza|qinye-front|lot-kit)\.ts$/.test(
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
    /^(net-courts|haiyun-sports|haiyun-approach|football-goal|districts|living|luxun|academic|library-forecourt|dining|furong-walks)\.ts$/.test(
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
    /^(bridge-illumination|bridge-walkways|west-village-bridge|huandao-verge|hulishan|hulishan-bank|road-surfaces|sea-horizon|seaside-sections)\.ts$/.test(
      file,
    )
  )
    return "seafront";
  // Collision and portal geometry travel with the district. The lining
  // shader and the mural gallery stay behind separate proximity imports.
  if (/^(passages|lingyun-bore|furong-portal)\.ts$/.test(file)) return "interiors";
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
  if (/^(college-kit|frontage)\.ts$/.test(file)) return "interiors";
  if (/^chemistry-(site|annex|hall|stairs|link)\.ts$/.test(file)) return "chemistry-site";
  // The campus buildings and sports grounds are drawn together. Share
  // one existing district chunk and keep room for new scenery.
  if (/^(athletic-grounds|yanwu-basket|golf|field-exercise|running-tracks)\.ts$/.test(file))
    return "colleges";
  if (
    /^(college-.+|architecture|fengyu|historic|songen|jiannan|ziqin)\.ts$/.test(file) &&
    file !== "college-scenes.ts"
  )
    return "colleges";
}
