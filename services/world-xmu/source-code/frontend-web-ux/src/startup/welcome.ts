import { cleanName } from "@libraries/xmu-multiplayer/protocol";
import { chooseNickname, savedNickname } from "./nickname";

declare global {
  interface Window {
    simingStartup?: ReturnType<typeof welcome>;
  }
}

// This file is bundled into the HTML independently of the game. Keep all
// imports small and free of scene, renderer and multiplayer side effects.
function welcome() {
  const el = (id: string) => document.getElementById(id)!;
  const panel = el("welcome");
  const input = el("nickname") as HTMLInputElement;
  const error = el("nameError");
  const edit = el("editNickname");
  const message = el("loadMessage");
  const count = el("resourceCount");
  const progress = el("resourceProgress") as HTMLProgressElement;
  const retry = el("retryStartup");
  const listeners = new AbortController();
  const { signal } = listeners;
  let failed = false;
  let name = savedNickname();
  let enter: ((name: string) => void) | undefined;
  let composing = false;
  const draft = "siming.startup.draft";

  // Count only the opening module graph, its styles and selected model parts.
  // A preload and the import/fetch which consumes it are a single resource.
  const pending = new Set<string>();
  const files = new Set<string>();
  const background = new Set<string>();
  function showProgress() {
    if (failed) return;
    const total = files.size;
    const loaded = total - pending.size;
    count.textContent = "(" + loaded + "/" + total + ")";
    progress.max = total;
    progress.value = loaded;
    const text = enter
      ? "校园已就绪，请确认昵称"
      : pending.size
        ? "正在加载校园资源"
        : "正在准备场景";
    if (message.textContent !== text) message.textContent = text;
  }
  function include(urls: string[], optional = false) {
    if (enter || failed) return;
    const before = files.size;
    for (const url of urls) {
      if (optional) {
        background.add(url);
        continue;
      }
      if (!files.has(url)) {
        files.add(url);
        pending.add(url);
      }
    }
    if (before !== files.size) showProgress();
  }
  function loaded(url: string) {
    if (pending.delete(url)) showProgress();
  }
  const entry = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src]:not([src^="/@vite/"])',
  )!;
  include([
    entry.src,
    ...Array.from(
      document.querySelectorAll<HTMLLinkElement>(
        'link[rel="modulepreload"],link[rel="preload"]:not([fetchpriority="low"])',
      ),
      (link) => link.href,
    ),
  ]);
  // Some direct links and saved positions require a worker or extra imports
  // which are not in the initial preload list. Resource Timing also covers
  // cached responses that finished before this inline script ran. Model parts
  // count only after the reader validates them, including retries.
  function received(url: string) {
    if (enter || failed || /\.(bin|glb)$/.test(url)) return;
    if (pending.has(url)) loaded(url);
    else if (
      !files.has(url) &&
      !background.has(url) &&
      url.startsWith(location.origin + "/assets/") &&
      /\.(js|css)$/.test(url)
    ) {
      files.add(url);
      showProgress();
    }
  }
  document.addEventListener(
    "load",
    (e) => {
      if (e.target instanceof HTMLLinkElement) received(e.target.href);
      if (e.target === entry) loaded(entry.src);
    },
    { capture: true, signal },
  );
  function accountForImports(entries: PerformanceEntryList) {
    for (const item of entries as PerformanceResourceTiming[]) {
      if (item.decodedBodySize && (!item.responseStatus || item.responseStatus < 400))
        received(item.name);
    }
  }
  const observer =
    typeof PerformanceObserver !== "undefined"
      ? new PerformanceObserver((list) => accountForImports(list.getEntries()))
      : undefined;
  observer?.observe({ entryTypes: ["resource"] });
  accountForImports(performance.getEntriesByType("resource"));

  function finish() {
    if (!enter || !name || failed) return;
    listeners.abort();
    panel.remove();
    el("root").inert = false;
    delete window.simingStartup;
    enter(name);
  }
  function displayName() {
    input.readOnly = !!name;
    input.tabIndex = name ? -1 : 0;
    edit.hidden = el("confirmedName").hidden = !name;
    el("confirmNickname").hidden = !!name;
    if (name) input.value = name;
    finish();
  }
  function startEditing() {
    if (!name) return;
    name = undefined;
    displayName();
    input.focus();
    input.select();
  }
  edit.onclick = startEditing;
  input.onclick = startEditing;
  input.oninput = () => {
    error.hidden = true;
    input.removeAttribute("aria-invalid");
  };
  input.addEventListener("compositionstart", () => (composing = true));
  input.addEventListener("compositionend", () => (composing = false));
  el("nicknameForm").onsubmit = (e) => {
    e.preventDefault();
    if (composing || name) return;
    name = cleanName(input.value);
    if (!name) {
      input.setAttribute("aria-invalid", "true");
      error.textContent = "请输入 1–14 个汉字、字母或数字，可加空格、·、_、-";
      error.hidden = false;
      input.focus();
      return;
    }
    chooseNickname(name);
    input.blur();
    displayName();
  };
  try {
    const value = sessionStorage.getItem(draft);
    if (value !== null) {
      sessionStorage.removeItem(draft);
      name = undefined;
      input.value = value;
    }
  } catch {
    // A retry can still use the in-memory field until navigation.
  }
  displayName();

  // Game keyboard shortcuts are on window. Leave native editing, Tab and
  // IME composition alone while preventing any movement behind the form.
  for (const type of ["keydown", "keyup"])
    window.addEventListener(type, (e) => e.stopImmediatePropagation(), { signal });
  const viewport = window.visualViewport;
  function resize() {
    if (!viewport) return;
    panel.style.setProperty("--visible", viewport.height + "px");
    panel.style.top = viewport.offsetTop + "px";
    panel.classList.toggle(
      "small",
      viewport.height < 540 && (viewport.width <= 550 || viewport.height < 340),
    );
  }
  viewport?.addEventListener("resize", resize, { signal });
  viewport?.addEventListener("scroll", resize, { signal });
  resize();

  function fail(reason = "校园加载失败，请重试") {
    observer?.disconnect();
    failed = true;
    message.textContent = reason;
    retry.hidden = false;
    retry.onclick = () => {
      try {
        if (!name) sessionStorage.setItem(draft, input.value);
      } catch {
        // Refresh works even without storage.
      }
      location.reload();
    };
  }
  entry.addEventListener("error", () => fail(), { signal });
  return {
    include,
    loaded,
    fail,
    ready(start: (name: string) => void) {
      // The game has drawn the requested scene, including cached imports
      // on browsers which don't fire modulepreload events.
      observer?.disconnect();
      accountForImports(performance.getEntriesByType("resource"));
      pending.clear();
      enter = start;
      showProgress();
      finish();
    },
  };
}

window.simingStartup = welcome();
