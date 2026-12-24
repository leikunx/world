export type Pack = string | [string, number][];
type Network = {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
  addEventListener?: (n: string, f: () => void) => void;
};
const connection = () => (navigator as Navigator & { connection?: Network }).connection;
export function canPlan(hidden: boolean, online: boolean, network?: Network) {
  return (
    !hidden &&
    online &&
    !network?.saveData &&
    !/^(slow-2g|2g|3g)$/.test(network?.effectiveType ?? "") &&
    (network?.downlink === undefined || network.downlink > 2)
  );
}
export function speculative() {
  return (
    !new URLSearchParams(location.search).has("no-prefetch") &&
    new URLSearchParams(location.search).get("prefetch") !== "0" &&
    canPlan(document.hidden, navigator.onLine, connection())
  );
}
type Entry = {
  controller: AbortController;
  promise: Promise<ArrayBuffer>;
  urgent: boolean;
  done: boolean;
};
function takeOpeningPart(url: string) {
  const page = window as Window & { mingdeOpening?: Map<string, Promise<ArrayBuffer>> };
  const opening = page.mingdeOpening;
  const part = opening?.get(url);
  if (opening?.delete(url) && !opening.size) delete page.mingdeOpening;
  return part;
}
// The only speculative worker requests at most one part at a time. A walk into the
// current district promotes its in-flight request instead of fetching another copy.
class Downloads {
  private files = new Map<string, Entry>();
  private generation = 0;
  private active = 0;
  private selected?: { pack: Pack; show: (bytes: ArrayBuffer) => Promise<void> };
  private next?: Pack;
  private running = false;
  constructor() {
    const reconsider = () => {
      if (!canPlan(document.hidden, navigator.onLine, connection())) this.pause();
      else this.warm();
    };
    for (const event of ["online", "offline"]) window.addEventListener(event, reconsider);
    document.addEventListener("visibilitychange", reconsider);
    connection()?.addEventListener?.("change", reconsider);
  }
  private pause(keep: string[] = []) {
    this.generation++;
    for (const [url, val] of this.files) {
      if (!val.done && !val.urgent && !keep.includes(url)) {
        this.files.delete(url);
        val.controller.abort();
      }
    }
  }
  private items(pack: Pack): [string, number][] {
    return typeof pack === "string" ? [[pack, 0]] : pack;
  }
  private part([url, size]: [string, number], urgent: boolean) {
    const old = this.files.get(url);
    if (old) {
      if (urgent) old.urgent = true;
      return old.promise;
    }
    const ctrl = new AbortController();
    const opening = takeOpeningPart(url);
    const timeout = opening ? undefined : window.setTimeout(() => ctrl.abort(), 18000);
    const bytes =
      opening ??
      fetch(url, { signal: ctrl.signal, priority: urgent ? "high" : "low" } as RequestInit).then(
        (res) => {
          if (!res.ok) throw Error("资源读取失败 " + res.status);
          return res.arrayBuffer();
        },
      );
    const entry: Entry = {
      controller: ctrl,
      urgent: urgent || !!opening,
      done: false,
      promise: bytes
        .then((buf) => {
          if (!buf.byteLength || (size && buf.byteLength !== size)) throw Error("模型分片不完整");
          entry.done = true;
          return buf;
        })
        .catch((e) => {
          if (this.files.get(url) === entry) this.files.delete(url);
          throw e;
        })
        .finally(() => clearTimeout(timeout)),
    };
    this.files.set(url, entry);
    return entry.promise;
  }
  // A correctly sized but unreadable model must also be retryable.
  discard(pack: Pack) {
    for (const [url] of this.items(pack)) {
      if (this.files.get(url)?.done) this.files.delete(url);
    }
  }
  async get(pack: Pack) {
    const parts = this.items(pack);
    this.active++;
    this.pause(parts.map((p) => p[0]));
    try {
      const chunks = await Promise.all(parts.map((p) => this.part(p, true)));
      return this.combine(chunks);
    } finally {
      this.active--;
      this.warm();
    }
  }
  private combine(chunks: ArrayBuffer[]) {
    if (chunks.length === 1) return chunks[0]!;
    const out = new Uint8Array(chunks.reduce((sum, a) => sum + a.byteLength, 0));
    let offset = 0;
    for (const c of chunks) {
      out.set(new Uint8Array(c), offset);
      offset += c.byteLength;
    }
    return out.buffer;
  }
  // This is a visible part of the selected character, not a guess about
  // a future destination. Finish it before warming a neighbouring zone.
  // Foreground jobs interrupt it, reusing all previously completed parts.
  detail(pack: Pack, show: (bytes: ArrayBuffer) => Promise<void>) {
    if (this.selected?.pack === pack) return;
    this.pause();
    this.selected = { pack, show };
    this.warm();
  }
  clearDetail(pack: Pack) {
    if (this.selected?.pack !== pack) return;
    this.selected = undefined;
    this.pause();
    this.warm();
  }
  private async upgrade(selected: NonNullable<Downloads["selected"]>) {
    const generation = this.generation;
    this.running = true;
    try {
      const parts = this.items(selected.pack);
      const chunks: ArrayBuffer[] = [];
      for (let i = 0; i < parts.length; i += 2) {
        if (generation !== this.generation) return;
        chunks.push(
          ...(await Promise.all(parts.slice(i, i + 2).map((part) => this.part(part, false)))),
        );
      }
      if (generation !== this.generation) return;
      this.selected = undefined;
      await selected.show(this.combine(chunks));
    } catch {
      // Never replace a working rig with a broken download or retry forever.
      // Switching back to this character explicitly can try again.
      if (generation === this.generation) this.selected = undefined;
    } finally {
      this.running = false;
      this.warm();
    }
  }
  plan(pack: Pack) {
    this.next = pack;
    this.warm();
  }
  private warm() {
    if (this.running || this.active) return;
    if (this.selected) {
      if (canPlan(document.hidden, navigator.onLine, connection()))
        void this.upgrade(this.selected);
      return;
    }
    if (!this.next || !speculative()) return;
    this.running = true;
    const job = this.generation;
    const run = async () => {
      let pack: Pack | undefined;
      try {
        if (job !== this.generation || !speculative() || this.active || !this.next) return;
        pack = this.next;
        this.next = undefined;
        for (const part of this.items(pack)) {
          if (job !== this.generation || !speculative()) {
            this.next ??= pack;
            return;
          }
          await this.part(part, false);
        }
      } catch {
        // A deliberate pause can resume from cached parts. A network error
        // must wait for an explicit action instead of looping in the background.
        if (pack && job !== this.generation) this.next ??= pack;
      } finally {
        this.running = false;
        this.warm();
      }
    };
    if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 1800 });
    else setTimeout(run, 450);
  }
}

// A drawing and a district share the same priority queue. A selected
// drawing can interrupt a speculative GLB without fetching any 3D code.
let shared: Downloads | undefined;
export function downloads() {
  return (shared ??= new Downloads());
}
