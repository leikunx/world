import { gzipSync } from "node:zlib";

type Opening = { response: Promise<Response | null>; controller: AbortController };
type Call = { url: string; init: RequestInit };

// Use one isolated page for a single browser adapter. Restore Bun's own
// property descriptors even if importing or exercising that adapter fails.
export function resourcePage(manifest: string, opening: string, image?: new () => unknown) {
  const assets: Record<string, string[]> = {};
  const initial = new Map<string, Opening>();
  const calls: Call[] = [];
  const link = Object.assign(new EventTarget(), {
    saveData: false,
    effectiveType: "4g",
    downlink: 10,
  });
  const network = { connection: link, onLine: true };
  const document = Object.assign(new EventTarget(), {
    hidden: false,
    body: { dataset: { ready: "1" } },
  });
  const location = { search: "" };
  const win = Object.assign(new EventTarget(), {
    setTimeout: (callback: () => void, delay: number) => setTimeout(callback, delay),
    [opening]: initial,
  });
  const respond = new Map<string, (init: RequestInit) => Response | Promise<Response>>();
  const globals = {
    [manifest]: assets,
    ...(image ? { Image: image } : {}),
    window: win,
    navigator: network,
    document,
    location,
    fetch(url: string, init: RequestInit) {
      calls.push({ url, init });
      const reply = respond.get(url);
      if (!reply) throw Error("Unexpected resource " + url);
      return Promise.resolve(reply(init));
    },
  };
  const restore: (() => void)[] = [];
  function dispose() {
    while (restore.length) restore.pop()!();
  }
  try {
    for (const [name, value] of Object.entries(globals)) {
      const previous = Object.getOwnPropertyDescriptor(globalThis, name);
      Object.defineProperty(globalThis, name, { configurable: true, value });
      restore.push(() => {
        if (previous) Object.defineProperty(globalThis, name, previous);
        else Reflect.deleteProperty(globalThis, name);
      });
    }
  } catch (error) {
    dispose();
    throw error;
  }

  // Hold every body until all requests have been offered. Include an
  // explicit selection in the second run, either from the start or mid-read.
  async function slots(
    read: (name: string, priority: "auto" | "high") => Promise<ArrayBuffer>,
    promote?: (name: string) => void,
  ) {
    const packed = new Uint8Array(gzipSync("test"));
    const count = [];
    for (const urgent of [false, true]) {
      let release!: () => void;
      const held = new Promise<void>((done) => {
        release = done;
      });
      const offset = calls.length;
      const requests = Array.from({ length: 11 }, (_, i) => {
        const url = (promote ? "promoted-" : "part-") + urgent + "-" + i;
        assets[url] = [url];
        respond.set(url, () => held.then(() => new Response(packed)));
        const selected = urgent && i === 0;
        const task = read(url, selected && !promote ? "high" : "auto");
        if (selected) promote?.(url);
        return task;
      });
      count.push(calls.length - offset);
      release();
      await Promise.all(requests);
    }
    return count;
  }

  return {
    assets,
    initial,
    calls,
    link,
    network,
    document,
    location,
    win,
    respond,
    slots,
    [Symbol.dispose]: dispose,
  };
}
