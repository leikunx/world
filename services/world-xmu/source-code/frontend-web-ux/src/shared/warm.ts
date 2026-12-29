type Connection = Partial<EventTarget> & { saveData?: boolean; effectiveType?: string };

// User-initiated travel always works. Speculation is for visible, online
// pages with enough bandwidth to spare.
export function canWarm() {
  return canRead("low");
}

// Keep speculation on fast networks. A visible scene can request a single
// selected image on 3G, respecting Data Saver and background tabs.
function canRead(priority: RequestPriority) {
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
    const previous = document.querySelector<HTMLLinkElement>('link[href="' + url + '"]');
    if (previous) {
      // A direct visit can claim something that was initially a low-priority hint.
      if (priority !== "low" && previous.fetchPriority === "low") {
        previous.fetchPriority = priority;
      }
      continue;
    }
    const link = document.createElement("link");
    const style = url.endsWith(".css");
    link.rel = style ? "preload" : "modulepreload";
    if (style) link.as = "style";
    link.crossOrigin = "";
    link.fetchPriority = priority;
    link.href = url;
    document.head.append(link);
  }
}

export function prepareTravel(menu: HTMLDialogElement) {
  if (!canWarm()) return;
  const start = () => {
    if (!menu.open || !canWarm()) return;
    prepareModules("guide", "low");
    prepareModules("slopes", "low");
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(start, { timeout: 500 });
  else setTimeout(start, 50);
}
