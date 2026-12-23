import type { OutputBundle } from "rollup";
import { spawn, saveKey } from "../frontend-web-ux/places";
import { arrivalModels, walkTile, navFile, walkFile } from "../frontend-web-ux/regions";

// Only follow static imports of the opening scene. Leave tours, vehicles,
// sound, directions and other on-demand modules out of the initial requests.
function dependencies(bundle: OutputBundle, html: string, entry: string) {
  const root = Object.values(bundle).find(
    (c) =>
      c.type === "chunk" &&
      c.isDynamicEntry &&
      c.moduleIds.some((id) => id.endsWith("/" + entry + ".ts")),
  );
  if (!root) throw Error("Missing entry module " + entry);
  const names = new Set<string>();
  function add(file: string) {
    const part = bundle[file];
    if (part?.type !== "chunk" || names.has(file) || html.includes('"/' + file + '"')) return;
    names.add(file);
    for (const dep of part.imports) add(dep);
  }
  add(root.fileName);
  return [...names].map((name) => "/" + name);
}

export function arrivalHints(html: string, bundle: OutputBundle, urls: Record<string, string[]>) {
  const modules = (entry: string) => JSON.stringify(dependencies(bundle, html, entry));
  const tile = walkTile(spawn.x, spawn.z);
  const common = [...urls["silhouette.bin"], ...urls["land.bin"]];
  const opening = [walkFile(tile), navFile(tile), ...arrivalModels(spawn)].flatMap(
    (key) => urls[key] ?? [],
  );
  const directory = Object.values(bundle).find(
    (chunk) =>
      chunk.type === "chunk" &&
      chunk.isEntry &&
      chunk.name === "directory" &&
      chunk.exports.includes("arrival"),
  );
  if (!directory) throw Error("Missing campus directory");
  // Run before the module graph and stylesheet. For a saved position or
  // shared destination import the same directory the scene already uses.
  // A blocked storage read must never prevent the normal loader from running.
  // Share promises, not preload hints, for binary parts. Some browsers do
  // not reuse a link preload for fetch when their disk cache is unavailable.
  return `<script>{
    const map=location.pathname!=="/";
    const scripts=map?${modules("atlas")}:${modules("game")};
    const parts=${JSON.stringify(common)};
    if(map)parts.push(...${JSON.stringify(urls["campus.bin"])});
    const player=${modules("player")};
    let lookup=false;
    if(!map)try{
      const params=new URLSearchParams(location.search);
      lookup=!!(localStorage.getItem(${JSON.stringify(saveKey)}) || localStorage.getItem("nju-suzhou:view") || localStorage.getItem("nju-suzhou:suit") || ["place","site","building"].some(k=>params.has(k)));
      if(!lookup){
        parts.push(...${JSON.stringify(opening)});
        if(params.get("view")!=="first"){
          scripts.push(...player);
          parts.push(...${JSON.stringify(urls["egret.glb"])});
        }
      }
    }catch{}
    function hint(href){
      const link=document.createElement("link");
      link.rel="modulepreload";
      link.crossOrigin="anonymous";link.href=href;document.head.append(link);
    }
    scripts.forEach(hint);
    const initial=window.njuOpening=new Map();
    for(const url of new Set(parts)){
      const job=fetch(url,{priority:"high"}).then(response=>{
        if(!response.ok)throw Error("Opening resource unavailable");
        return response.arrayBuffer();
      });
      initial.set(url,job);
      job.catch(()=>initial.delete(url));
    }
    if(lookup)import("/${directory.fileName}").then(({arrival})=>{
      if(arrival())player.forEach(hint);
    }).catch(()=>{});
  }</script>`;
}
