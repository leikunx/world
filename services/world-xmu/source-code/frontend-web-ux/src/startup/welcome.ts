import { viewingModel } from "../shared/site";
import { openingResources } from "./resources";
import { cleanName } from "@libraries/xmu-multiplayer/protocol";
import { chooseNickname, savedNickname } from "./nickname";
import { guestOuting, loginMarker } from "../pages/home/account-state";

declare global {
  interface Window {
    simingStartup?: ReturnType<typeof welcome>;
  }
}

// This file is bundled into the HTML independently of the game. Keep all
// imports small and free of scene, renderer and multiplayer side effects.
function welcome(notice?: string) {
  const el = (id: string) => document.getElementById(id)!;
  const panel = el("welcome");
  const input = el("nickname") as HTMLInputElement;
  const error = el("nameError");
  const edit = el("editNickname");
  const message = el("loadMessage");
  const count = el("resourceCount");
  const progress = el("resourceProgress") as HTMLProgressElement;
  const retry = el("retryStartup");
  const login = el("welcomeLogin");
  login.hidden = !!window.simingAccount || guestOuting();
  if (notice) {
    error.hidden = false;
    error.textContent = notice;
  }
  const listeners = new AbortController();
  const { signal } = listeners;
  let failed = false;
  let name = savedNickname();
  let enter: ((name: string) => void) | undefined;
  let composing = false;
  const draft = "siming.startup.draft";

  const entry = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src]:not([src^="/@vite/"])',
  )!;
  const plan = openingResources(entry);
  const pending = plan.urls;
  const total = pending.size;
  function showProgress() {
    if (failed) return;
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
  function loaded(url: string) {
    if (pending.delete(url)) showProgress();
  }
  showProgress();
  // Resource Timing and DOM events can finish in either order, including
  // cache hits. Neither is allowed to discover more work. The binary reader
  // alone marks a model complete, after length validation and any retries.
  function received(url: string) {
    if (!/\.(bin|glb|part)$/.test(url)) loaded(url);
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
    if (!enter || !name || failed || login.dataset.open) return;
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
  login.onclick = () => {
    login.dataset.open = "true";
    window.dispatchEvent(new Event("siming-login"));
  };
  window.addEventListener(
    "siming-login-close",
    () => {
      delete login.dataset.open;
      finish();
    },
    { signal },
  );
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
    plan,
    get choosingName() {
      return !name;
    },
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

// A direct visit to the character studio must never open a save, join
// the live room, or start the campus and default pilot downloads.
if (viewingModel()) {
  document.title = "钢铁侠 · 厦园角色展厅";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.textContent = "正在打开角色展厅…";
  document.body.replaceChildren(status);
} else {
  const hints = document.querySelector<HTMLTemplateElement>("#game-entry-hints");
  if (hints) {
    document.head.append(hints.content);
    hints.remove();
  }
  if (!guestOuting() && loginMarker()) {
    const form = document.getElementById("nicknameForm")!;
    form.hidden = true;
    document.getElementById("loadMessage")!.textContent = "正在读取账号进度…";
    window.resumeSiming = (notice) => {
      delete window.resumeSiming;
      form.hidden = false;
      window.simingStartup = welcome(notice);
    };
  } else window.simingStartup = welcome();
}
