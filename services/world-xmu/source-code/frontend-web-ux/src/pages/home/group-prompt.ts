// Independent of Analytics. Count only the intervals in which the game runs.
export function playDelay(
  fire: () => void,
  timers = {
    now: () => performance.now(),
    set: (fn: () => void, ms: number) => window.setTimeout(fn, ms),
    clear: (id: number) => window.clearTimeout(id),
  },
) {
  let left = 20001,
    since = 0,
    timer: number | undefined;
  return (running: boolean) => {
    if (left === 0 || running === (timer !== undefined)) return;
    if (!running) {
      timers.clear(timer!);
      timer = undefined;
      left = Math.max(1, left - (timers.now() - since));
      return;
    }
    since = timers.now();
    timer = timers.set(() => {
      left = 0;
      timer = undefined;
      fire();
    }, Math.ceil(left));
  };
}

const seen = "world-xmu:group-prompt:v1";
function alreadySeen() {
  try {
    return sessionStorage.getItem(seen) === "1";
  } catch {
    return false;
  }
}

export function groupPrompt(pauseInput: () => void, notify: (message: string) => void) {
  const el = (id: string) => document.getElementById(id)!;
  const menu = el("menu") as HTMLDialogElement,
    entry = el("playerGroupOpen");
  const prompt = el("groupPrompt"),
    hud = el("hud");
  let shown = alreadySeen(),
    ready = false,
    running = false,
    inMenu = false,
    checking = false;
  let expires = 0,
    expiryTimer: number | undefined,
    autoClose: number | undefined;
  function dismiss() {
    prompt.hidden = true;
    clearTimeout(autoClose);
  }
  async function open(fromMenu: boolean) {
    dismiss();
    try {
      const { openPlayerGroup } = await import("./feedback");
      if (document.hidden || (fromMenu ? !menu.open : !!document.querySelector("dialog[open]")))
        return;
      pauseInput();
      openPlayerGroup();
    } catch {
      notify("暂时无法打开玩家共创群，请稍后重试");
    }
  }
  entry.onclick = () => void open(true);
  el("groupJoin").onclick = () => void open(false);
  el("groupDismiss").onclick = dismiss;
  function render() {
    const available = expires > Date.now();
    entry.hidden = !menu.open || !available;
    if (!available || !running || hud.hidden || document.querySelector("dialog[open]")) {
      dismiss();
      return;
    }
    if (!ready || shown) return;
    shown = true;
    try {
      sessionStorage.setItem(seen, "1");
    } catch {
      /* Still only once on this page. */
    }
    prompt.hidden = false;
    autoClose = window.setTimeout(dismiss, 14000);
  }
  // An availability check must not download an image or the feedback editor.
  async function check() {
    if (checking) return;
    checking = true;
    const start = Date.now();
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    try {
      const reply = await fetch("/api/player-group", {
        method: "HEAD",
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal,
      });
      const ttl = Number(reply.headers.get("X-Group-TTL"));
      expires = reply.status === 200 && ttl > 0 && ttl <= 7 * 86400000 ? start + ttl : 0;
    } catch {
      expires = 0;
    } finally {
      checking = false;
      clearTimeout(timeout);
      clearTimeout(expiryTimer);
      if (expires > Date.now()) expiryTimer = window.setTimeout(render, expires - Date.now());
      render();
    }
  }
  const syncTimer = playDelay(() => {
    ready = true;
    void check();
  });
  function sync() {
    const active = running && !hud.hidden && !document.querySelector("dialog[open]");
    if (!shown) syncTimer(active);
    // An absent or expired code must not generate requests on every HUD update.
    if (menu.open && !inMenu) void check();
    inMenu = menu.open;
    render();
  }
  new MutationObserver(sync).observe(hud, { attributes: true, attributeFilter: ["hidden"] });
  return (playing: boolean) => {
    running = playing;
    sync();
  };
}
