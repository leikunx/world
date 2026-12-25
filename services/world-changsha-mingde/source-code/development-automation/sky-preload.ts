import { eastWallSpot, studyKeys } from "../frontend-web-ux/src/study-keys";
import type { OutputBundle } from "rollup";
import type { Asset } from "./parts";

// Follow static imports per layer. The walk, drawings and school-only
// links share this HTML. Only the arrival and district views need streets.
export function skyPreload(bundle: OutputBundle, assets: Asset[]) {
  function dependencies(...modules: string[]) {
    const names = new Set<string>();
    function add(name: string) {
      if (names.has(name)) return;
      const file = bundle[name];
      if (file?.type !== "chunk") throw Error("Missing module " + name);
      names.add(name);
      for (const css of file.viteMetadata?.importedCss ?? []) names.add(css);
      file.imports.forEach(add);
    }
    for (const source of modules) {
      const chunk = Object.values(bundle).find(
        (item) =>
          item.type === "chunk" &&
          item.moduleIds.some((id) => id.endsWith("/src/" + source + ".ts")),
      );
      if (!chunk) throw Error("Missing entry " + source);
      add(chunk.fileName);
    }
    return names;
  }
  const entry = dependencies("main");
  const shared = dependencies("atlas/main");
  const modelFiles = (model: string) => {
    const asset = assets.find((item) => item.source === model + ".glb");
    if (!asset) throw Error("Missing model " + model);
    return asset.files;
  };
  const assetsFor = (base: Set<string>, modules: string[], models: string[] = []) => [
    ...[...dependencies(...modules)].filter((name) => !base.has(name) && !entry.has(name)),
    ...models.flatMap(modelFiles),
  ];
  const layer = (modules: string[], models: string[]) => assetsFor(shared, modules, models);
  const game = dependencies("game");
  const scene = dependencies("game", "scene");
  const walking = {
    game: [...game].filter((name) => !entry.has(name)),
    scene: assetsFor(game, ["scene"], ["architecture"]),
    person: assetsFor(scene, ["load-actor"]),
    changfeng: assetsFor(scene, ["load-changfeng"], ["changfeng"]),
    egret: modelFiles("egret-lite"),
    lanyu: modelFiles("lanyu-lite"),
    hall: assetsFor(scene, ["hall-directory"]),
    dining: assetsFor(scene, ["dining-places"]),
    field: assetsFor(scene, ["field-plan"]),
  };
  // Photo studies share the campus and its lighting, but have no actor,
  // walk controls, saved outfit or HUD. Load only the area known at entry.
  // A raised camera may add the far side of campus through site.required.
  const photo = dependencies("photo-walk");
  const studies = {
    base: assetsFor(entry, ["photo-walk"], ["architecture"]),
    field: assetsFor(photo, ["sports", "south-door-model"], ["sports"]),
    lake: assetsFor(photo, ["lake", "bronze"], ["lakeside"]),
    foyer: assetsFor(photo, ["hall-plaza", "sizhen"]),
    cast: assetsFor(photo, ["shuren-cast"], ["gallery-cast"]),
  };
  const plan = {
    shared: [...shared].filter((name) => !entry.has(name)),
    entry: layer(["atlas/entry"], []),
    streets: layer(["district/streets"], []),
    white: layer(["atlas/massing-layer"], ["mingde"]),
    // The overview always shows the real track and gate. Walking loads them by proximity.
    sandbox: layer(
      ["atlas/sandbox-layer", "sports", "south-door-model"],
      ["architecture", "sports"],
    ),
  };
  // Track the source modules as well as filenames. A renderer chunk that
  // accidentally includes the skeleton would otherwise escape the route tests.
  for (const item of Object.values(bundle)) {
    if (item.type !== "chunk") continue;
    if (item.moduleIds.some((id) => /\/(GLTFLoader|AnimationMixer|SkinnedMesh)\.js$/.test(id))) {
      if (
        !walking.person.includes(item.fileName) ||
        !walking.changfeng.includes(item.fileName) ||
        Object.values(plan).flat().includes(item.fileName) ||
        Object.values(studies).flat().includes(item.fileName)
      )
        throw Error("Character code on a static route: " + item.fileName);
    }
  }
  // A legacy topic/gate can select a model through the catalogue. In that
  // case defer the decision to the app instead of guessing which kit to fetch.
  return `(() => {
    const path = location.pathname === "/sky_view" ? "/sky-view" : location.pathname;
    function load(files) {
      // Pass binary requests directly to Downloads. A link preload can
      // make a second trip to the server in WebKit's ephemeral sessions.
      for (const name of new Set(files)) {
        const url = "/" + name;
        if (name.endsWith(".glb") || name.endsWith(".bin")) {
          const opening = window.mingdeOpening ??= new Map();
          const job = fetch(url, { priority: "high", signal: AbortSignal.timeout(18000) })
            .then(response => {
              if (!response.ok) throw Error("资源读取失败 " + response.status);
              return response.arrayBuffer();
            });
          opening.set(url, job);
          job.catch(() => opening.delete(url));
          continue;
        }
        const link = document.createElement("link");
        link.rel = name.endsWith(".js") ? "modulepreload" : "preload";
        if (link.rel === "preload") link.as = "style";
        link.crossOrigin = "anonymous";
        link.href = url;
        document.head.append(link);
      }
    }
    const query = new URLSearchParams(location.search);
    if (path === "/" || path === "/index.html") {
      const subject = query.get("study");
      if (${JSON.stringify(studyKeys)}.includes(subject)) {
        const photos = ${JSON.stringify(studies)};
        const files = photos.base.slice();
        if (subject === "shuren") {
          files.push(...photos.foyer);
          if (query.get("edition") !== "plan") files.push(...photos.cast);
        } else if (subject === "grove") {
          if (query.get("spot") !== ${JSON.stringify(eastWallSpot)}) files.push(...photos.lake);
        } else if (subject === "lake") files.push(...photos.lake);
        else files.push(...photos.field);
        load(files);
        return;
      }
      const walk = ${JSON.stringify(walking)};
      const files = walk.game.slice();
      if (!query.has("sheet")) {
        files.push(...walk.scene);
        const key = query.get("gate") || query.get("place") || "";
        if (key.startsWith("hall-")) files.push(...walk.hall);
        if (key === "student-dining" || key === "staff-dining") files.push(...walk.dining);
        if (key === "terrace" || (key === "basketball" && !query.has("angle"))) files.push(...walk.field);
        const view = query.get("view");
        if (view !== "first" && view !== "bird") {
          let saved;
          try { saved = JSON.parse(localStorage.getItem("world-changsha-mingde.traveler.v1")); } catch {}
          if (view === "third" || saved?.view !== "first") {
            if (saved?.suit === "egret" || saved?.suit === "lanyu")
              files.push(...walk.person, ...walk[saved.suit]);
            else files.push(...walk.changfeng);
          }
        }
      }
      load(files);
      return;
    }
    if (path !== "/sky-view" && path !== "/campus" && path !== "/campus.html") return;
    const plan = ${JSON.stringify(plan)};
    const legacy = path !== "/sky-view" && !query.has("mode") && (query.has("topic") || query.has("gate"));
    const layer = legacy ? [] : ["sandbox", "sandsandbox"].includes(query.get("mode")) ? plan.sandbox : plan.white;
    const view = query.get("view");
    const arrival = query.get("district") !== "1" && (view === "arrival" || (!view && !query.has("pose"))) &&
      !["gate", "place", "scene", "sheet", "topic"].some(key => query.has(key));
    const east = !query.has("topic") && (query.get("gate") === "east" || query.get("place") === "gate");
    const approach = path === "/sky-view" && (arrival || east);
    const streets = approach || view === "district" || query.get("district") === "1" ? plan.streets : [];
    const entry = approach ? plan.entry : [];
    load([...plan.shared, ...layer, ...streets, ...entry]);
  })();`;
}
