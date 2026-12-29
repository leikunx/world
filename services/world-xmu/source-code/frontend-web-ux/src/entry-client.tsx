import { canWarm, prepareModules } from "./shared/warm";
import { canonicalPath, viewingModel } from "./shared/site";
import { nearbyCar } from "./pages/home/cars";
import { warmModels } from "./pages/home/model-transfer";

if (viewingModel()) {
  void import("./pages/ironman/showroom").catch((error) => {
    console.error(error);
    document.body.textContent = "暂时无法打开角色展厅，请检查网络和浏览器的 WebGL 支持后重试。";
  });
} else if (canonicalPath(location.pathname)) {
  if (window.resumeSiming) {
    void import("./pages/home/cloud-saves")
      .then(({ resume }) => resume())
      .then((ready) => {
        if (ready) play();
      })
      .catch(() => {
        document.getElementById("loadMessage")!.textContent = "无法读取账号进度";
        const retry = document.getElementById("retryStartup")!;
        retry.hidden = false;
        retry.onclick = () => location.reload();
      });
  } else play();
} else {
  // Vite's development fallback can serve index.html for unknown routes.
  location.replace("/404.html");
}

function play() {
  const login = document.getElementById("welcomeLogin");
  if (login && !login.hidden) {
    const open = () => {
      const close = () => window.dispatchEvent(new Event("siming-login-close"));
      void import("./pages/home/account-panel")
        .then(({ signIn }) => signIn(undefined, close))
        .catch(() => {
          const error = document.getElementById("nameError");
          if (error) {
            error.hidden = false;
            error.textContent = "账号面板载入失败，请联网重试。";
          }
          close();
        });
    };
    window.addEventListener("siming-login", open);
    if (login.dataset.open) open();
  }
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
  // The two original cars have startup hints. A returning garage driver
  // sees the selected preview until entering the game.
  const car = !tour && nearbyCar(record.state);
  if (car === "gt3" || car === "electric") prepareModules(car, "low");
  if (window.simingStartup!.choosingName && canWarm()) prepareModules("extras", "low");
}
