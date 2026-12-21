import { prepareModules } from "./shared/warm";
import { detectTier } from "./shared/quality";
import { canonicalPath } from "./shared/site";
import { warmModels, directView } from "./pages/home/model-transfer";

if (canonicalPath(location.pathname)) {
  const root = document.getElementById("root")!;
  warmModels();
  if (directView()) {
    prepareModules("guide", "auto");
    if (new URLSearchParams(location.search).get("place") === "思明鸟瞰")
      prepareModules("bird", "auto");
  }
  if (detectTier() === "high") void import("./pages/home/desktop").catch(() => {});
  void import("./App")
    .then(({ start }) => start(root))
    .catch((error) => {
      const refresh = document.createElement("button");
      refresh.type = "button";
      refresh.textContent = "刷新";
      refresh.onclick = () => location.reload();
      (document.getElementById("startup") ?? root).replaceChildren("校园加载失败 ", refresh);
      console.error(error);
    });
} else {
  // Vite's development fallback can serve index.html for unknown routes.
  location.replace("/404.html");
}
