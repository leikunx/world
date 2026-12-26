import { createSurface } from "./surface";

declare const engineFiles: string[];

async function get(name: string) {
  const response = await fetch("/assets/" + name, { priority: "high" });
  if (!response.ok) throw Error(name);
  return response;
}
async function expand(names: string[]) {
  const parts = await Promise.all(names.map(async name => (await get(name)).arrayBuffer()));
  const stream = new Blob(parts).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function engine() {
  const code = await expand(engineFiles);
  const url = URL.createObjectURL(new Blob([code], {type:"text/javascript"}));
  try { return await import(url) }
  finally { URL.revokeObjectURL(url) }
}

type Place = [string, string, number, number, number, number, number, number, number, number, string];

async function walkSurface(places: Place[], files: string[]) {
  const land = createSurface(files, expand);
  const params = new URLSearchParams(location.search);
  const gate = params.get("gate");
  const target = places.find(p => p[0] === params.get("place")) ??
    places.find(p => p[0] === (gate === "east" ? "005" : gate === "south" ? "003" : "")) ?? places[2];
  let saved;
  if (!params.has("place") && !params.has("gate")) {
    try { saved = JSON.parse(localStorage.getItem("world-ujs.walk.v1") ?? "null") }
    catch { /* Local storage is optional. */ }
  }
  if (saved && [saved.x, saved.y, saved.yaw, saved.pitch].every(Number.isFinite)
      && Math.round(saved.x) >= -900 && Math.round(saved.x) < 900
      && Math.round(saved.y) >= -850 && Math.round(saved.y) < 950) {
    await land.prepare(saved.y);
  } else {
    saved = null;
    await land.prepare(target[0] === "003" && params.get("view") !== "first" ? -563 : target[9]);
  }
  return {land, saved, target};
}

async function layers() {
  const walk = location.pathname === "/";
  const config = await (await get(document.querySelector<HTMLElement>("[data-config]")!.dataset.config!)).json();
  const data = await Promise.all([
    expand(config.overview), walk ? walkSurface(config.places, config.surface) : null,
    expand(config.terrain), walk ? expand(config.water) : null
  ]);
  return [config, ...data];
}

Promise.all([engine(), layers()]).then(([app, assets]) => app.main(...assets)).catch(error => {
  document.getElementById("notice")!.textContent = "加载失败，请刷新重试";
  console.error(error);
});
