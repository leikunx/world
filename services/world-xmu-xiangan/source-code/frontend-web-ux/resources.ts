import type {landmarkFiles} from "./landmark-files";
import { Texture } from "three";
import { decodeDetail } from "./texture-retry";
import { sceneAssets } from "./scene-texture";
const assets = sceneAssets();

export async function modelBytes(
  name: "campus.glb" | "bench.glb" | "egret.glb" | "lanyu.glb" | "jiageng.glb" | "music-petal.glb" | "petal-v2.glb" | "Dewang-v4-white.glb" | "Kunluan-white.glb" | (typeof landmarkFiles)[keyof typeof landmarkFiles][number],
) {
  const parts = await Promise.all(
    assets[name].map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw Error("Cannot load " + url);
      return response.arrayBuffer();
    }),
  );
  if (name === "bench.glb") return parts[0];
  return new Response(
    new Blob(parts).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}

type Connection = EventTarget & { saveData?: boolean; effectiveType?: string; downlink?: number };
const connection = (navigator as Navigator & { connection?: Connection }).connection;
const disabled = new URLSearchParams(location.search).get("prefetch") === "0";
function canPrefetch() {
  return (
    !disabled &&
    !document.hidden &&
    navigator.onLine &&
    !connection?.saveData &&
    !["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "") &&
    (connection?.downlink ?? 10) >= 1.5
  );
}

function image(url: string, priority: "low" | "high") {
  const img = new Image();
  img.decoding = "async";
  img.fetchPriority = priority;
  img.src = url;
  return img;
}

// Keep the tiny overview textures live until a player approaches the ground.
// The prefetch and the explicit action share each in-flight image and decode.
export function campusTextures(compact: boolean) {
  const maps = new Map<string, Texture>();
  const pending = new Map<string, { img: HTMLImageElement; decoded: Promise<HTMLImageElement> }>();
  const ready = new Set<string>();
  const neutral = document.createElement("canvas");
  neutral.width = neutral.height = 1;
  const context = neutral.getContext("2d")!;
  context.fillStyle = "#8080ff";
  context.fillRect(0, 0, 1, 1);
  const previews = new Map<string, HTMLImageElement>();
  function previewsForColor() {
    // Only colored scenes use the eight tiny day textures. Start them with
    // the terrain parse and keep the image itself for loadAsync to decode.
    for (const [key, urls] of Object.entries(assets)) {
      if (key.startsWith("preview/") && !key.includes("wood_table_001")) previews.set(key.slice(8), image(urls[0], "high"));
    }
  }
  const loader = {
    async loadAsync(path: string) {
      const name = path.slice("/materials/".length).replace("_1k.jpg", ".webp");
      const normal = name.endsWith("_nor_gl.webp");
      if (normal && compact) return null;
      const source = normal
        ? neutral
        : (previews.get(name) ?? image(assets["preview/" + name][0], "high"));
      previews.delete(name);
      if (source instanceof HTMLImageElement) await source.decode();
      const texture = new Texture(source);
      texture.needsUpdate = true;
      maps.set(name, texture);
      return texture;
    },
  };
  function request(name: string, priority: "low" | "high") {
    const active = pending.get(name);
    if (active) {
      if (priority === "high") active.img.fetchPriority = "high";
      return active.decoded;
    }
    const img = image(assets[name][0], priority);
    const decoded = img
      .decode()
      .then(() => img)
      .catch((error) => {
        pending.delete(name);
        throw error;
      });
    pending.set(name, { img, decoded });
    return decoded;
  }
  let explicit = false;
  let stopWarming: (() => void) | undefined;
  function prefetch() {
    if (disabled || explicit || stopWarming) return;
    // Only warm the two most likely south-gate materials. Pause between loads.
    const queue = ["granite_tile_diff.webp", "leafy_grass_diff.webp"].filter(
      (n) => maps.has(n) && !pending.has(n) && !ready.has(n),
    );
    if (!queue.length) return;
    let busy = false;
    // A map can switch layers while an idle callback or a download is pending.
    // Keep decoded images available, but detach observers and drop the queue.
    const stop = () => {
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
      connection?.removeEventListener("change", resume);
      if (stopWarming === stop) stopWarming = undefined;
    };
    const resume = async () => {
      if (busy || stopWarming !== stop || !canPrefetch()) return;
      busy = true;
      while (stopWarming === stop && !explicit && queue.length && canPrefetch()) {
        const name = queue.shift()!;
        try {
          await request(name, "low");
        } catch {
          stop();
          break;
        }
      }
      busy = false;
      if (!queue.length || explicit) stop();
    };
    stopWarming = stop;
    window.addEventListener("online", resume);
    connection?.addEventListener("change", resume);
    document.addEventListener("visibilitychange", resume);
    if (window.requestIdleCallback) window.requestIdleCallback(resume);
    else setTimeout(resume, 250);
  }
  let work: Promise<void> | undefined;
  let generation = 0;
  function pause() {
    stopWarming?.();
    generation++;
    work = undefined;
    explicit = false;
    window.removeEventListener("online", resumeDetails);
    document.removeEventListener("visibilitychange", resumeDetails);
  }
  const available = () => !document.hidden && navigator.onLine;
  function resumeDetails() {
    if (!available()) return;
    window.removeEventListener("online", resumeDetails);
    document.removeEventListener("visibilitychange", resumeDetails);
    work = undefined;
    void detail(redraw);
  }
  let redraw: () => void;
  function detail(draw: () => void) {
    redraw = draw;
    if (work) return work;
    explicit = true;
    stopWarming?.();
    if (ready.size === maps.size) return;
    const current = generation;
    const queue = [...maps.keys()]
      .filter((n) => !ready.has(n))
      .sort((a, b) => Number(a.endsWith("_nor_gl.webp")) - Number(b.endsWith("_nor_gl.webp")));
    if (!queue.length) return;
    // A tab can become visible again while another worker is still decoding.
    // Remember interrupted items independently of the final browser state.
    let interrupted = false;
    function canContinue() {
      if (current !== generation) return false;
      if (available()) return true;
      interrupted = true;
      return false;
    }
    async function next() {
      while (queue.length && canContinue()) {
        const name = queue.shift()!;
        try {
          const img = await decodeDetail(
            () => request(name, "high"),
            canContinue,
          );
          // A newer layer can reuse the pending decode without uploading twice.
          if (current !== generation) return;
          const texture = maps.get(name)!;
          // A WebGL texture allocated for the preview cannot grow in place.
          // Free its immutable storage before uploading the full image.
          texture.dispose();
          texture.image = img;
          texture.needsUpdate = true;
          pending.delete(name);
          ready.add(name);
        } catch {
          // A failed optional request leaves the working overview in place.
        }
      }
    }
    work = Promise.all(Array.from({ length: 4 }, next)).then(() => {
      if (current !== generation) return;
      document.body.dataset.detail = ready.size === maps.size ? "ready" : "partial";
      if (ready.size < maps.size && (interrupted || !available())) {
        window.addEventListener("online", resumeDetails);
        document.addEventListener("visibilitychange", resumeDetails);
        if (available()) {
          resumeDetails();
          return work;
        }
      }
      draw();
    });
    return work;
  }
  return { loader, previewsForColor, prefetch, detail, pause };
}
