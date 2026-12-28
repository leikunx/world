import { prepareModules } from "./shared/warm";
import { canonicalPath, viewingModel } from "./shared/site";
import { nearbyCar } from "./pages/home/cars";
import { warmModels } from "./pages/home/model-transfer";

if (viewingModel()) {
  void import("./pages/ironman/showroom").catch((error) => {
    console.error(error);
    document.body.textContent = "暂时无法打开角色展厅，请检查网络和浏览器的 WebGL 支持后重试。";
  });
} else if (canonicalPath(location.pathname)) {
  const root = document.getElementById("root")!;
  const { record, character, armor, tour, staged, groups } = window.simingStartup!.plan;
  warmModels(armor, character, staged);
  for (const group of groups) prepareModules(group, "auto");
  if (groups.includes("desktop")) void import("./pages/home/desktop").catch(() => {});
  void import("./App")
    .then(({ start }) => start(root, record))
    .catch((error) => {
      window.simingStartup?.fail();
      console.error(error);
    });
  // Queue the selected scene first. Fetch the other visible features while
  // the player types, without waiting for their code or styles to enter.
  const car = !tour && nearbyCar(record.state);
  if (car) prepareModules(car, "low");
  prepareModules("extras", "low");
} else {
  // Vite's development fallback can serve index.html for unknown routes.
  location.replace("/404.html");
}
