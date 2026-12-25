import { prepareModules } from "./shared/warm";
import { detectTier } from "./shared/quality";
import { canonicalPath } from "./shared/site";
import { characterForSave, wearsArmor } from "./pages/home/outfits";
import { nearbyCar } from "./pages/home/cars";
import { localSave } from "./pages/home/persistence";
import { warmModels, directView } from "./pages/home/model-transfer";

if (canonicalPath(location.pathname)) {
  const root = document.getElementById("root")!;
  // Use one validated snapshot for both the request and the game. A save
  // from another tab during startup must not trigger a second outfit load.
  const record = localSave();
  const character = characterForSave(record.state);
  warmModels(wearsArmor(record.state?.outfit), character);
  // Start the selected rig with its model. Legacy saves still load only Lanyu.
  if (character === "changfeng") prepareModules("changfeng", "auto");
  if (directView()) {
    prepareModules("district", "auto");
    prepareModules("guide", "auto");
    if (new URLSearchParams(location.search).get("place") === "思明鸟瞰")
      prepareModules("bird", "auto");
  } else {
    const selection = nearbyCar(record.state);
    if (selection) prepareModules(selection, "auto");
  }
  if (detectTier() === "high") void import("./pages/home/desktop").catch(() => {});
  void import("./App")
    .then(({ start }) => start(root, record))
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
