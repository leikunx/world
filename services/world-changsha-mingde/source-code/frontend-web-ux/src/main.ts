import { studyKeys } from "./study-keys";
import { startTelemetry } from "@libraries/telemetry";
// The walk and aerial URLs share an HTML shell in local dev, the Bun server and Nginx.
// Choose the route before importing any renderer, controls or game saves.
const boot = document.getElementById("boot")!;
const viewer = /^\/(?:sky[-_]view|campus(?:\.html)?)$/.test(location.pathname);
const study = new URLSearchParams(location.search).get("study");
const start =
  !viewer && study && studyKeys.includes(study)
    ? import("./photo-walk").then((m) => m.openPhoto(study))
    : viewer
      ? import("./atlas/main").then((m) => m.openCampus())
      : import("./game").then((m) => m.run());
start.then(
  () => startTelemetry("world-changsha-mingde", ["/", "/campus", "/sky-view", "/sky_view"]),
  (error) => {
    console.error(error);
    boot.innerHTML =
      '<p>校园加载失败，请检查网络和 WebGL 支持。</p><button id="reload">重新加载</button>';
    document.getElementById("reload")!.onclick = () => location.reload();
  },
);
