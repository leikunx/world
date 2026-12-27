import { onWarmChange, pauseWarm, prepareModules } from "../../shared/warm";
import { hasModel, heroFile, MissingTransfer, modelBytes } from "./model-transfer";
import { wearsArmor, type Wardrobe } from "./outfits";

type Studio = ReturnType<typeof import("./wardrobe-preview").createPreview>;
type Quality = "lite" | "full";
type Status =
  | { state: "loading" | "error"; message: string }
  | { state: "ready"; quality: Quality; message?: string; retry?: boolean };

// A selected preview is foreground work, even on a slow connection. Only
// the optional upgrade waits for a settled choice and respects Data Saver.
export function fitting(canvas: HTMLCanvasElement, notify: (status: Status) => void) {
  const lifetime = new AbortController();
  pauseWarm(lifetime.signal);
  prepareModules("wardrobe", "high");
  let studio: Studio | undefined;
  let current: Wardrobe;
  let full = "";
  let lite = "";
  let shown = "";
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  let request: { controller: AbortController; automatic: boolean } | undefined;
  let upgrade: ReturnType<typeof setTimeout> | undefined;

  function cancel() {
    clearTimeout(upgrade);
    upgrade = undefined;
    request?.controller.abort();
    request = undefined;
  }

  function improve() {
    if (document.hidden || navigator.onLine === false || connection?.saveData) {
      cancel();
      notify({ state: "ready", quality: "lite", message: "轻量预览", retry: true });
      return;
    }
    if (upgrade !== undefined) return;
    notify({ state: "ready", quality: "lite", message: "正在加载高清…" });
    upgrade = setTimeout(() => void load(full, true), 500);
  }

  async function load(file: string, automatic = false) {
    cancel();
    const job = new AbortController();
    request = { controller: job, automatic };
    const { signal } = job;
    const upgrading = !!shown;
    const look = current;
    try {
      // Fetch the chosen model in the same round trip as the renderer.
      const [module, bytes] = await Promise.all([
        import("./wardrobe-preview"),
        modelBytes(file, automatic, { signal, concurrency: upgrading ? 2 : undefined }),
      ]);
      if (signal.aborted) return;
      studio ??= module.createPreview(canvas);
      await studio.install(file, bytes, look, signal);
      if (signal.aborted) return;
      shown = file;
      if (file === full) notify({ state: "ready", quality: "full" });
      else improve();
    } catch (error) {
      if (signal.aborted) return;
      job.abort();
      if (file !== full && error instanceof MissingTransfer) {
        // A missing derivative must not strand a valid original.
        return void load(full);
      }
      console.warn("Wardrobe preview unavailable", error);
      const retired = error instanceof MissingTransfer;
      if (upgrading)
        notify({
          state: "ready",
          quality: "lite",
          message: retired ? "刷新后可加载高清" : "轻量预览",
          retry: !retired,
        });
      else
        notify({
          state: "error",
          message: retired ? "角色资源已更新，请刷新页面" : "预览加载失败，请重试",
        });
    } finally {
      if (request?.controller === job) request = undefined;
    }
  }

  function show(look: Wardrobe) {
    const armor = look.character === "lanyu" && wearsArmor(look.outfit);
    const file = heroFile(armor, look.character);
    current = look;
    if (full === file) {
      // Swatches update the draft in place. Even a pending parse will
      // use its latest colours without restarting the transfer or timer.
      if (shown) studio?.select(shown, look);
      return;
    }
    cancel();
    full = file;
    lite = heroFile(armor, look.character, "preview");
    if (studio?.select(full, look)) {
      shown = full;
      notify({ state: "ready", quality: "full" });
    } else if (studio?.select(lite, look)) {
      shown = lite;
      improve();
    } else {
      studio?.detach();
      shown = "";
      notify({ state: "loading", message: "正在试穿…" });
      void load(hasModel(full) ? full : lite);
    }
  }

  function resume() {
    if (!full || shown === full) return;
    if (document.hidden) return cancel();
    if (request) {
      // Data Saver can be enabled while the automatic upgrade is in
      // flight. Preserve a manual request and the interactive preview.
      if (request.automatic && connection?.saveData) improve();
      return;
    }
    if (shown) improve();
    else if (navigator.onLine !== false) {
      notify({ state: "loading", message: "正在试穿…" });
      void load(hasModel(full) ? full : lite);
    }
  }
  onWarmChange(resume, lifetime.signal);
  window.addEventListener(
    "offline",
    () => {
      if (shown && shown !== full) {
        improve();
      }
    },
    { signal: lifetime.signal },
  );

  return {
    show,
    retry() {
      if (!shown) notify({ state: "loading", message: "正在试穿…" });
      else notify({ state: "ready", quality: "lite", message: "正在加载高清…" });
      void load(shown ? full : lite);
    },
    spin: () => studio?.spin(),
    resetView: (view: "face" | "full") => studio?.resetView(view),
    setFlying: (enabled: boolean) => studio?.setFlying(enabled),
    dispose() {
      lifetime.abort();
      cancel();
      studio?.dispose();
    },
  };
}
