import { readArea, type AreaIndex } from "../pages/home/opening-area";
import { localSave } from "../pages/home/persistence";
import { characterForSave, outfitForSave, wearsArmor } from "../pages/home/outfits";
import {
  directView,
  dockModel,
  heroModel,
  needsDockModel,
  nearGate,
  openingPoint,
  subjectOf,
} from "../pages/home/opening-route";
import { simingTransfer, districtTransfer } from "../pages/home/siming-transfer";
import { needsDeck } from "../pages/home/training-dock";
import { selectedQuality } from "../shared/game-quality";
import type { prepareModules } from "../shared/warm";

// Read once, before the first counter paint. Both the launcher and renderer
// consume this exact record even if another tab saves during the download.
export function openingResources(entry: HTMLScriptElement) {
  const record = localSave();
  const state = record.state;
  const character = characterForSave(state);
  const armor = wearsArmor(outfitForSave(state));
  const tour = directView();
  const groups: Parameters<typeof prepareModules>[0][] = [];
  const meta = (key: string) =>
    document.querySelector<HTMLMetaElement>('meta[name="xmu-' + key + '"]');
  const point = import.meta.env.PROD && openingPoint(state, tour);
  const gate = !!point && nearGate(point);
  // Only parse the geographic index when a ground save is outside the
  // entrance. No additional round trip is needed to decide the total.
  const area =
    point && !gate ? readArea(JSON.parse(meta("areas")!.content) as AreaIndex, point) : undefined;
  const staged = gate || !!area;
  const urls = new Set([entry.src]);
  for (const link of document.querySelectorAll<HTMLLinkElement>(
    'link[rel="modulepreload"],link[rel="preload"]',
  ))
    urls.add(link.href);
  function add(paths?: string) {
    if (paths)
      for (const path of paths.split(" ")) if (path) urls.add(new URL(path, location.href).href);
  }
  // Safari may download a fetch preload again when the game consumes it.
  // Hand the original response and its abort controller to the normal
  // length, digest and retry checks. Only the first attempt can claim it.
  const early = new Map<string, { response: Promise<Response>; controller: AbortController }>();
  function begin(file: string, priority: RequestPriority) {
    // WebKit may refetch immutable binaries on reload. Only reuse content-addressed
    // files here. The normal reader still checks the digest and reloads on retry.
    if (!/-[a-f0-9]{16}\.(bin|part)$/.test(file) || early.has(file)) return;
    const controller = new AbortController();
    const response = fetch(file, { priority, signal: controller.signal, cache: "force-cache" });
    // The module that reads the response may still be downloading.
    void response.catch(() => {});
    early.set(file, { response, controller });
  }
  function claim(file: string) {
    const item = early.get(file);
    early.delete(file);
    return item;
  }
  function model(name: string) {
    if (!import.meta.env.PROD) {
      add("/assets/" + name + ".glb");
      return;
    }
    const paths = meta("model-" + name)!.content;
    add(paths);
    return paths.split(" ");
  }
  const hero = model(heroModel(armor, character, import.meta.env.PROD));
  for (const file of hero ?? []) begin(file, "high");
  if (character === "changfeng") groups.push("changfeng");
  if (!import.meta.env.PROD) model("siming");
  else if (!staged) {
    model(simingTransfer.slice(0, -4));
    model(districtTransfer.slice(0, -4));
    groups.push("district");
  }
  const landing = state && (state.approachPoint ?? subjectOf(state));
  if (
    needsDockModel() ||
    (landing && (!tour || state.rooftop) && needsDeck(landing.x, landing.z, 5))
  )
    model(dockModel);
  if (area) {
    groups.push("vicinity");
    for (const path of area.parts.files) {
      add(path);
      begin(path, "high");
    }
  }
  if (import.meta.env.PROD)
    for (const file of meta("model-siming-gate")!.content.split(" "))
      begin(file, staged ? "low" : "high");
  if (tour) {
    groups.push("guide");
    if (new URLSearchParams(location.search).get("place") === "思明鸟瞰") groups.push("bird");
  }
  if (selectedQuality() === "high") groups.push("desktop");
  for (const group of groups) add(meta(group)?.content);
  return { record, character, armor, tour, staged, area, groups, urls, claim };
}
