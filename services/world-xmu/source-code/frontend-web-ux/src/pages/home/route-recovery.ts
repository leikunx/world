export const routeUnavailableLabel = "无法给出可走路线";

type WalkState = "planning" | "ready" | "direct";

export function walkRouteUnavailable(state: WalkState | undefined, requestFailed = false) {
  return requestFailed || state === "direct";
}

export type RouteRecoveryChoice = "exit" | "return" | "restart";

type RouteRecoveryOptions = {
  destination: string;
  canReturn: boolean;
  canRestart: boolean;
  canExit?: boolean;
};

export function closeRouteRecovery() {
  const dialog = document.querySelector<HTMLDialogElement>("#routeRecovery[open]");
  dialog?.close();
}

export function openRouteRecovery({
  destination,
  canReturn,
  canRestart,
  canExit = false,
}: RouteRecoveryOptions) {
  // The caller supplies verified actions and rechecks the current request before applying one.
  // A native close event is queued. A second G press can arrive after the
  // dialog hides and before its old event removes the element.
  const existing = document.getElementById("routeRecovery") as HTMLDialogElement | null;
  if (existing?.open) return Promise.resolve(undefined);
  existing?.remove();
  const dialog = document.createElement("dialog");
  dialog.id = "routeRecovery";
  dialog.setAttribute("aria-labelledby", "routeRecoveryTitle");
  dialog.setAttribute("aria-describedby", "routeRecoveryDestination");
  dialog.innerHTML = `
    <h2 id="routeRecoveryTitle">${routeUnavailableLabel}</h2>
    <p id="routeRecoveryDestination"></p>
    <div class="route-recovery-options">
      <button type="button" data-choice="exit">经球场开口步行到场外</button>
      <button type="button" data-choice="return">返回上次可导航位置</button>
      <button type="button" data-choice="restart">在目的地楼外开始</button>
    </div>
    <div class="route-recovery-confirmation" hidden>
      <p role="status"></p>
      <button type="button" data-confirm></button>
      <button type="button" data-back>返回选项</button>
    </div>
    <button type="button" data-cancel autofocus>留在原地</button>`;
  const target = dialog.querySelector<HTMLParagraphElement>("#routeRecoveryDestination")!;
  const options = dialog.querySelector<HTMLDivElement>(".route-recovery-options")!;
  const confirmation = dialog.querySelector<HTMLDivElement>(".route-recovery-confirmation")!;
  const summary = confirmation.querySelector<HTMLParagraphElement>("p")!;
  const confirm = dialog.querySelector<HTMLButtonElement>("[data-confirm]")!;
  const back = dialog.querySelector<HTMLButtonElement>("[data-back]")!;
  const cancel = dialog.querySelector<HTMLButtonElement>("[data-cancel]")!;
  const actions = {
    exit: {
      available: canExit,
      summary: `从当前位置步行。按住前进键或向前推摇杆，经球场开口走向篮球场。通往「${destination}」的步行路线仍未找到。`,
      confirm: "确认步行出场",
    },
    return: {
      available: canReturn,
      summary: "将离开当前位置，返回上次可导航的位置。",
      confirm: "确认返回",
    },
    restart: {
      available: canRestart,
      summary: `将离开当前位置，从「${destination}」楼外开始。`,
      confirm: "确认在楼外开始",
    },
  } satisfies Record<RouteRecoveryChoice, { available: boolean; summary: string; confirm: string }>;
  target.textContent = destination;
  options.hidden = !canReturn && !canRestart && !canExit;
  let selected: RouteRecoveryChoice | undefined;
  let confirmed: RouteRecoveryChoice | undefined;

  for (const choice of ["exit", "return", "restart"] as const) {
    const button = dialog.querySelector<HTMLButtonElement>(`[data-choice="${choice}"]`)!;
    const action = actions[choice];
    button.hidden = !action.available;
    button.onclick = () => {
      if (!dialog.open || selected || !action.available) return;
      selected = choice;
      summary.textContent = action.summary;
      confirm.textContent = action.confirm;
      options.hidden = true;
      confirmation.hidden = false;
      back.onclick = () => {
        selected = undefined;
        confirmation.hidden = true;
        options.hidden = false;
        button.focus();
      };
      back.focus();
    };
  }
  cancel.onclick = () => dialog.close();
  confirm.onclick = () => {
    if (!dialog.open || !selected) return;
    confirmed = selected;
    dialog.close();
  };
  // Leave Escape to the native dialog, while preventing global game shortcuts.
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  dialog.addEventListener("keyup", (event) => event.stopPropagation());
  return new Promise<RouteRecoveryChoice | undefined>((resolve) => {
    dialog.addEventListener(
      "close",
      () => {
        dialog.remove();
        resolve(confirmed);
      },
      { once: true },
    );
    document.body.append(dialog);
    dialog.showModal();
  });
}
