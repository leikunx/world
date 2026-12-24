import { startTelemetry } from "@libraries/telemetry";
import { loadPlaces } from "./places";
import { setMoving } from "./resources";
import { scheduler } from "./schedule";
import { makeRenderer, overview, tier, canvas } from "./renderer";
import { landscape } from "./landscape";
import { toast } from "./ui";
async function start() {
  const loop = scheduler();
  const route = overview ? import("./atlas") : import("./walk");
  const cities = loadPlaces();
  const view = makeRenderer(loop.wake);
  const data = landscape(view, toast);
  document.body.dataset.tier = tier;
  await cities;
  const controller = await (await route).start(view, data, loop);
  let started = false;
  function frame(dt: number, moving: boolean) {
    const again = controller.draw(dt, moving);
    setMoving(moving || again);
    if (!started) {
      started = true;
      document.getElementById("opening")!.remove();
      document.body.dataset.ready = "1";
      performance.mark(overview ? "campus-interactive" : "sjtu-playable");
      requestAnimationFrame(() => {
        controller.refine();
        startTelemetry("world-sjtu", ["/", "/sky-view", "/campus", "/sky_view"]);
      });
    }
    return again;
  }
  loop.bind(frame);
  // Read-only diagnostics for reproducible tests. Never read private save data here.
  if (new URLSearchParams(location.search).has("inspect")) {
    Object.defineProperty(window, "sjtuStats", {
      value: () => ({
        ...data.status(),
        ...controller.status(),
        draw: view.renderer.info.render.calls,
        triangles: view.renderer.info.render.triangles,
        pixels: [canvas.width, canvas.height],
        scale: view.scale,
        geometries: view.renderer.info.memory.geometries,
      }),
    });
  }
}
start().catch((e) => {
  console.error(e);
  const msg = document.getElementById("message");
  if (msg)
    msg.textContent = String(e).includes("WebGL")
      ? "需要支持 WebGL 2 的浏览器，请打开硬件加速"
      : "校园未能完整打开，请检查网络后重试";
  document.getElementById("retry")!.hidden = false;
});
