export const pageElement = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

export function createCityPage(
  current: () => { toggle(): void; aerial(): boolean } | undefined,
  labels: { failed: string; retry: string; aerial: string; ground: string },
) {
  let timer = 0;
  function notice(message: string) {
    const target = pageElement("notice");
    target.textContent = message;
    target.hidden = false;
    clearTimeout(timer);
    timer = window.setTimeout(() => (target.hidden = true), 3200);
  }

  function failure(error: unknown) {
    console.error(error);
    const target = pageElement("waiting");
    target.hidden = false;
    target.textContent = labels.failed;
    const retry = document.createElement("button");
    retry.textContent = labels.retry;
    retry.onclick = () => location.reload();
    target.append(retry);
  }

  function fly() {
    const game = current();
    if (!game) return;
    game.toggle();
    const flag = game.aerial();
    document.documentElement.dataset.aerial = String(flag);
    const btn = pageElement("aerial");
    btn.setAttribute("aria-pressed", String(flag));
    const text = flag ? labels.ground : labels.aerial;
    btn.setAttribute("aria-label", text);
    btn.title = text + " (V)";
  }

  return { notice, failure, fly };
}

export function cityContext(
  canvas: HTMLCanvasElement,
  loading: Promise<unknown>,
  unavailable: string,
) {
  try {
    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw Error(unavailable);
    return gl;
  } catch (error) {
    // The caller cannot reach its await if context creation fails first.
    void loading.catch(() => {});
    throw error;
  }
}

export function atlasRequests(atlas: Pick<HTMLDialogElement, "open">, blocked: () => boolean) {
  let latest = 0;
  return (swap = false) => {
    if (atlas.open !== swap || blocked()) return;
    const ticket = ++latest;
    return {
      canDraw: () => ticket === latest && atlas.open === swap && !blocked(),
      // Opening the dialog does not invalidate an error from its own draw.
      // Dismissing a dialog does invalidate a pending swap inside it.
      canReport: () => ticket === latest && (!swap || atlas.open),
    };
  };
}
