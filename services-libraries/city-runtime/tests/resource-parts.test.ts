import { expect, test } from "bun:test";
import {
  canPrefetch,
  dispatchParts,
  joinParts,
  PartCache,
  startPart,
  validateParts,
  watchPartQueue,
} from "../src/resource-parts";

type Part = {
  id: number;
  phase: "queued" | "loading" | "done";
  priority: "high" | "low" | "paused";
  controller: AbortController;
};

function fixture() {
  const jobs = new Map<string, Part>();
  const running: Part[] = [];
  function add(priority: Part["priority"], phase: Part["phase"] = "queued") {
    const part: Part = { id: jobs.size, phase, priority, controller: new AbortController() };
    jobs.set(String(jobs.size), part);
    return part;
  }
  function pump(enabled = true) {
    dispatchParts(
      jobs,
      () => enabled,
      (part) => part.priority,
      (part) => {
        expect(part.phase).toBe("queued");
        part.phase = "loading";
        running.push(part);
      },
    );
    return running.splice(0);
  }
  return { add, pump };
}

test("a part cache owns retries independently of priority and other queues", async () => {
  const cache = new PartCache<{ visits: number }>();
  const other = new PartCache<{ visits: number }>();
  const a = cache.request("part", 1, { visits: 1 });
  const b = other.request("part", 1, { visits: 2 });
  expect(cache.request("part", 1, { visits: 0 })).toBe(a);
  expect(a.visits).toBe(1);
  const error = Error("partial response");
  cache.fail(a, error);
  await expect(a.promise).rejects.toBe(error);
  expect(cache.jobs.has("part")).toBeFalse();
  expect(other.jobs.get("part")).toBe(b);
  expect(b.cache).toBeUndefined();
  const fresh = cache.request("part", 1, { visits: 3 });
  expect(fresh.cache).toBe("reload");
  cache.fail(a, Error("stale"));
  expect(cache.jobs.get("part")).toBe(fresh);
  const bytes = Uint8Array.of(9).buffer;
  cache.complete(fresh, bytes);
  expect(fresh.phase).toBe("done");
  expect(await fresh.promise).toBe(bytes);
  expect(cache.request("part", 1, { visits: 0 })).toBe(fresh);
  cache.jobs.delete("part");
  expect(cache.request("part", 1, { visits: 0 }).cache).toBeUndefined();
});

test("validate the full list without changing its order or the existing jobs", () => {
  const jobs = new Map([
    ["cached", { size: 7 }],
    ["development", { size: 0 }],
  ]);
  const plan = [
    ["second", 99_999],
    ["cached", 7],
    ["first", 1],
  ] as const;
  expect(validateParts(plan, jobs)).toBe(plan);
  expect(validateParts("development", jobs)).toEqual([["development", 0]]);
  expect(() => validateParts("", jobs)).toThrow("Invalid resource part");
  expect(() => validateParts([], jobs)).toThrow("Empty resource");
  for (const size of [0, -1, 0.5, 1.5, NaN, Infinity, 100_000, 100_001])
    expect(() => validateParts([["bad", size]], jobs)).toThrow("Invalid resource part bad");
  expect(() => validateParts([...plan, ["first", 1]], jobs)).toThrow("Invalid resource part first");
  expect(() => validateParts([["cached", 5]], jobs)).toThrow("Resource length mismatch cached");
  expect(() => validateParts("cached", jobs)).toThrow("Resource length mismatch cached");
  expect(() => validateParts([["development", 7]], jobs)).toThrow(
    "Resource length mismatch development",
  );
  expect([...jobs]).toEqual([
    ["cached", { size: 7 }],
    ["development", { size: 0 }],
  ]);
});

test("only the current attempt can release a download slot", async () => {
  const job: { phase: "queued" | "loading" | "done"; controller?: AbortController } = {
    phase: "queued",
  };
  const releases: string[] = [];
  const pump = () => releases.push(job.phase);
  const first = startPart(job, pump);
  expect(job.phase).toBe("loading");
  first.controller.abort();
  expect(releases).toEqual([]);
  await Promise.resolve();
  expect(releases).toEqual(["queued"]);
  expect(job.controller).toBeUndefined();
  const next = startPart(job, pump);
  first.finish();
  expect(job.controller).toBe(next.controller);
  expect(job.phase).toBe("loading");
  expect(releases).toEqual(["queued"]);
  job.phase = "done";
  next.finish();
  expect(job.controller).toBeUndefined();
  next.controller.abort();
  await Promise.resolve();
  expect(releases).toEqual(["queued", "done"]);
});

test("dispatch foreground work in order and wait for the last active selection", () => {
  const { add, pump } = fixture();
  const nearby = [add("low"), add("low"), add("low"), add("low")];
  const demand = Array.from({ length: 8 }, () => add("high"));
  expect(pump(false)).toEqual(demand.slice(0, 6));
  demand[2]!.phase = "done";
  expect(pump()).toEqual([demand[6]!]);
  expect(pump()).toEqual([]);
  demand[4]!.phase = "done";
  expect(pump()).toEqual([demand[7]!]);
  for (const job of demand.slice(1)) job.phase = "done";
  expect(pump()).toEqual([]);
  demand[0]!.phase = "done";
  expect(pump()).toEqual(nearby.slice(0, 2));
  nearby[0]!.phase = "done";
  expect(pump()).toEqual([nearby[2]!]);
});

test("one dispatch that unblocks both kinds of work only starts foreground parts", () => {
  const { add, pump } = fixture();
  const later = add("low");
  expect(pump(false)).toEqual([]);
  const first = add("high");
  expect(pump()).toEqual([first]);
  expect(later.phase).toBe("queued");
  first.phase = "done";
  expect(pump()).toEqual([later]);
});

test("cancel stale and excess requests without evicting a promoted part", () => {
  const { add, pump } = fixture();
  const chosen = add("high", "loading");
  const paused = add("paused", "loading");
  const low = Array.from({ length: 3 }, () => add("low", "loading"));
  add("paused");
  const waiting = add("low");
  const explicit = add("high");
  expect(pump()).toEqual([explicit]);
  expect(paused.controller.signal.aborted).toBe(true);
  expect(low.map((p) => p.controller.signal.aborted)).toEqual([false, false, true]);
  expect(pump(false)).toEqual([]);
  expect(low.every((p) => p.controller.signal.aborted)).toBe(true);
  expect(chosen.controller.signal.aborted).toBe(false);
  expect(explicit.controller.signal.aborted).toBe(false);
  expect(waiting.controller.signal.aborted).toBe(false);
});

test("join bytes in manifest order and reuse the only buffer without a copy", () => {
  const a = Uint8Array.of(0, 255).buffer;
  const b = Uint8Array.of(42).buffer;
  expect(joinParts([b])).toBe(b);
  const bytes = new Uint8Array(joinParts([b, a, b, Uint8Array.of(7).buffer]));
  expect([...bytes]).toEqual([42, 0, 255, 42, 7]);
  bytes[0] = 0;
  expect([...new Uint8Array(b)]).toEqual([42]);
});

test("network hints without a listener keep the visibility and connectivity signals", () => {
  for (const listener of [undefined, false, EventTarget.prototype.addEventListener]) {
    const connection = Object.assign(new EventTarget(), {
      saveData: true,
      addEventListener: listener,
    });
    const page = new EventTarget();
    const browser = new EventTarget();
    const undo: (() => void)[] = [];
    try {
      for (const [key, value] of Object.entries({
        navigator: { connection },
        document: page,
        window: browser,
      })) {
        const old = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { value, configurable: true });
        undo.push(() => {
          if (old) Object.defineProperty(globalThis, key, old);
          else Reflect.deleteProperty(globalThis, key);
        });
      }
      let calls = 0;
      watchPartQueue(() => calls++);
      expect(calls).toBe(0);
      page.dispatchEvent(new Event("visibilitychange"));
      browser.dispatchEvent(new Event("offline"));
      browser.dispatchEvent(new Event("online"));
      expect(calls).toBe(3);
      connection.dispatchEvent(new Event("change"));
      expect(calls).toBe(listener ? 4 : 3);
    } finally {
      for (const restore of undo.reverse()) restore();
    }
  }
});

test("the prefetch policy reads current page and connection state, with a strict downlink boundary", () => {
  const page = { hidden: false };
  const connection = { saveData: false, effectiveType: "4g", downlink: 1.5 };
  const network: { onLine?: boolean; connection?: typeof connection } = { connection };
  const location = { search: "" };
  const restore: (() => void)[] = [];
  try {
    for (const [key, value] of Object.entries({ navigator: network, location, document: page })) {
      const before = Object.getOwnPropertyDescriptor(globalThis, key);
      Object.defineProperty(globalThis, key, { value, configurable: true });
      restore.push(() => {
        if (before) Object.defineProperty(globalThis, key, before);
        else Reflect.deleteProperty(globalThis, key);
      });
    }
    expect(canPrefetch()).toBe(false);
    connection.downlink = 1.51;
    expect(canPrefetch()).toBe(true);
    for (const name of ["3g", "2g", "slow-2g"]) {
      connection.effectiveType = name;
      expect(canPrefetch()).toBe(false);
    }
    connection.effectiveType = "4g";
    connection.saveData = true;
    expect(canPrefetch()).toBe(false);
    delete network.connection;
    expect(canPrefetch()).toBe(true);
    network.onLine = false;
    expect(canPrefetch()).toBe(false);
    network.onLine = true;
    page.hidden = true;
    expect(canPrefetch()).toBe(false);
    page.hidden = false;
    location.search = "?prefetch=0&prefetch=1";
    expect(canPrefetch()).toBe(false);
    location.search = "?prefetch=1&prefetch=0";
    expect(canPrefetch()).toBe(true);
  } finally {
    for (const undo of restore.reverse()) undo();
  }
});
