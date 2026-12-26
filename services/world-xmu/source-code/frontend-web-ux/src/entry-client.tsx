import { prepareModules } from "./shared/warm";
import { detectTier } from "./shared/quality";
import { canonicalPath } from "./shared/site";
import { characterForSave, wearsArmor } from "./pages/home/outfits";
import { nearbyCar } from "./pages/home/cars";
import { stageGate } from "./pages/home/opening-route";
import { localSave } from "./pages/home/persistence";
import { warmModels, directView } from "./pages/home/model-transfer";

if (canonicalPath(location.pathname)) {
  const root = document.getElementById("root")!;
  // Use one validated snapshot for both the request and the game. A save
  // from another tab during startup must not trigger a second outfit load.
  const record = localSave();
  const character = characterForSave(record.state);
  const tour = directView();
  warmModels(wearsArmor(record.state?.outfit), character, stageGate(record.state, tour));
  // Start the selected rig with its model. Legacy saves still load only Lanyu.
  if (character === "changfeng") prepareModules("changfeng", "auto");
  if (tour) {
    prepareModules("district", "auto");
    prepareModules("guide", "auto");
    if (new URLSearchParams(location.search).get("place") === "思明鸟瞰")
      prepareModules("bird", "auto");
  }
  if (detectTier() === "high") {
    prepareModules("desktop", "auto");
    void import("./pages/home/desktop").catch(() => {});
  }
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
