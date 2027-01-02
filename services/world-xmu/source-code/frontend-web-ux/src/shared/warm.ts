type Connection = Partial<EventTarget> & { saveData?: boolean; effectiveType?: string };

// Explicit foreground work can park speculative transfers without
// impersonating an offline/hidden tab or blocking a real destination.
const demand = new EventTarget();
let holds = 0;
let interrupted = new AbortController();
export const warmSignal = () => interrupted.signal;

export function pauseWarm(until: AbortSignal) {
  if (until.aborted) return;
  if (++holds === 1) {
    interrupted.abort();
    demand.dispatchEvent(new Event("change"));
  }
  until.addEventListener(
    "abort",
    () => {
      if (--holds) return;
      interrupted = new AbortController();
      demand.dispatchEvent(new Event("change"));
    },
    { once: true },
  );
}

// User-initiated travel always works. Speculation is for visible, online
// pages with enough bandwidth to spare.
export function canWarm() {
  return canRead("low");
}

function canRead(priority: RequestPriority) {
  return !holds && allowsDetail(priority);
}

// A foreground selection can request its own detail on 3G while it
// holds back speculation. Neither should upgrade automatically on 2G.
export function allowsDetail(priority: RequestPriority) {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  return (
    !document.hidden &&
    navigator.onLine !== false &&
    !connection?.saveData &&
    !["slow-2g", "2g"].includes(connection?.effectiveType ?? "") &&
    (priority !== "low" || connection?.effectiveType !== "3g")
  );
}

export function onWarmChange(check: (event: Event) => void, signal: AbortSignal) {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  demand.addEventListener("change", check, { signal });
  document.addEventListener("visibilitychange", check, { signal });
  window.addEventListener("online", check, { signal });
  connection?.addEventListener?.("change", check, { signal });
}

// Defer optional work until this tab has both attention and bandwidth.
// A connection can improve without firing an online or visibility event.
export function whenWarm(start: () => void, priority: RequestPriority = "low") {
  if (canRead(priority)) {
    start();
    return;
  }
  const controller = new AbortController();
  onWarmChange(() => {
    if (!canRead(priority)) return;
    controller.abort();
    start();
  }, controller.signal);
  return () => controller.abort();
}

// Two optional requests across all approaches. Let responses from the
// previous approach finish before giving their slots to the new one.
let inFlight = 0;
const queued = new Set<() => void>();

export function warmPause() {
  let waiting: Promise<void> | undefined;
  let resume: (() => void) | undefined;
  let selected = true;
  let retired = false;
  let priority: RequestPriority | undefined;
  function reserve() {
    if (selected && canWarm() && inFlight < 2) {
      inFlight++;
      return;
    }
    // All blocked readers share one wake-up. Recheck the selection and
    // available slots after every wake, before taking the next slice.
    return (waiting ??= new Promise<void>((resolve) => {
      let controller: AbortController | undefined;
      function wake() {
        queued.delete(wake);
        controller?.abort();
        waiting = resume = undefined;
        resolve();
      }
      resume = wake;
      if (!selected) return;
      if (canWarm()) queued.add(wake);
      else {
        controller = new AbortController();
        onWarmChange(wake, controller.signal);
      }
    }));
  }
  return {
    reserve,
    canRetry() {
      return !retired && (priority !== undefined || (selected && canWarm()));
    },
    release() {
      inFlight--;
      for (const wake of queued) wake();
    },
    select(value: boolean) {
      if (selected === value) return;
      selected = value;
      resume?.();
    },
    get priority() {
      return priority;
    },
    claim(value: RequestPriority) {
      priority = value;
      resume?.();
    },
    get retired() {
      return retired;
    },
    retire() {
      retired = true;
      resume?.();
    },
  };
}

// The build lists only the next screen's extra imports. Preloading parses
// the code without running it. In particular, slope calculations must not
// run against the provisional height grid.
export function prepareModules(
  group:
    | "wardrobe"
    | "vicinity"
    | "extras"
    | "district"
    | "guide"
    | "slopes"
    | "transit"
    | "monuments"
    | "bird"
    | "desktop"
    | "changfeng"
    | "gt3"
    | "electric"
    | "garage-car"
    | "moto"
    | "flight"
    | "surf"
    | "images",
  priority: RequestPriority,
) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="xmu-' + group + '"]');
  if (!meta) return;
  meta.remove();
  for (const url of meta.content.split(" ")) {
    if (!url) continue;
    preload(url, priority);
  }
}

function preload(url: string, priority: RequestPriority) {
  const previous = document.querySelector<HTMLLinkElement>('link[href="' + url + '"]');
  if (previous) {
    // A direct visit can claim something that was initially a low-priority hint.
    if (priority !== "low" && previous.fetchPriority === "low") {
      previous.fetchPriority = priority;
    }
    return;
  }
  const link = document.createElement("link");
  const style = url.endsWith(".css");
  link.rel = style ? "preload" : "modulepreload";
  if (style) link.as = "style";
  link.crossOrigin = "";
  link.fetchPriority = priority;
  link.href = url;
  document.head.append(link);
  return link;
}

// A gate visit can discover dozens of scenery modules. Keep spare
// connections for a fitting, vehicle or other input. An actual trip wakes
// both readers and immediately claims the remaining list in assemble().
export async function stageDistrict(travel: AbortSignal, wait: () => void | Promise<void>) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="xmu-district"]');
  if (!meta || !document.createElement("link").relList.supports?.("modulepreload")) return;
  const urls = meta.content.split(" ");
  async function read() {
    while (urls.length && !travel.aborted) {
      await wait();
      const url = urls.shift();
      if (!url || travel.aborted) return;
      const link = preload(url, "low");
      if (!link) continue;
      await new Promise<void>((resolve) => {
        const done = () => {
          link.onload = link.onerror = null;
          travel.removeEventListener("abort", done);
          resolve();
        };
        link.onload = link.onerror = done;
        travel.addEventListener("abort", done, { once: true });
      });
    }
  }
  await Promise.all([read(), read()]);
}

export function prepareTravel(menu: HTMLDialogElement) {
  if (!canWarm()) return;
  const start = () => {
    if (!menu.open || !canWarm()) return;
    // Do not strand this small interactive import at the back of a
    // district-wide queue of low-priority modulepreloads.
    if (document.querySelector("#world[data-buildings=ready]") === null) return;
    prepareModules("wardrobe", "low");
    prepareModules("guide", "low");
    prepareModules("slopes", "low");
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(start, { timeout: 500 });
  else setTimeout(start, 50);
}
