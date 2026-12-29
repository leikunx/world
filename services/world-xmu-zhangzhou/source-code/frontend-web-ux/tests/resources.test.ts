import { readRuns } from "../src/runs";
import { expect, spyOn, test } from "bun:test";
import { Resources, type Source } from "../src/resources";
import { unpack, swatches, finishNames } from "../src/finishes";
import { decode } from "../src/land";

test("low-priority reads pause, deduplicate and yield to explicit actions", async () => {
  const trace: string[] = [];
  const pending = new Map<string, () => void>();
  let allowed = true;
  const queue = new Resources(
    () => allowed,
    async (url: string, init: RequestInit) => {
      trace.push(url);
      return await new Promise<Response>((resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new Error("paused")));
        pending.set(url, () => resolve(new Response(Uint8Array.of(Number(url)))));
      });
    },
  );
  const set: Source = [
    ["1", 1],
    ["2", 1],
    ["3", 1],
    ["4", 1],
  ];
  const first = queue.read(set, true);
  expect(trace).toEqual(["1", "2"]);
  const priority = queue.read([
    ["1", 1],
    ["8", 1],
  ]);
  expect(trace).toEqual(["1", "2", "8"]);
  allowed = false;
  queue.pump();
  pending.get("1")!();
  pending.get("8")!();
  expect([...new Uint8Array(await priority)]).toEqual([1, 8]);
  expect(trace).toEqual(["1", "2", "8"]);
  allowed = true;
  queue.pump();
  expect(trace).toEqual(["1", "2", "8", "2", "3"]);
  pending.get("2")!();
  pending.get("3")!();
  await queue.read([["3", 1]]);
  expect(trace.at(-1)).toBe("4");
  pending.get("4")!();
  expect([...new Uint8Array(await first)]).toEqual([1, 2, 3, 4]);
  expect([...new Uint8Array(await queue.read(set))]).toEqual([1, 2, 3, 4]);
  expect(trace).toHaveLength(6);
});
test("resuming a texture does not start other upgrades alongside a foreground model", async () => {
  let enabled = false;
  const calls: [string, string | undefined][] = [];
  const selected = Promise.withResolvers<Response>();
  const queue = new Resources(
    () => enabled,
    async (url, options) => {
      calls.push([url, options.priority]);
      if (url === "model") return selected.promise;
      return new Response(url);
    },
  );
  const sky = queue.read("sky", true);
  const trees = queue.read("trees", true);
  expect(calls).toEqual([]);
  enabled = true;
  const model = queue.read("model");
  const during = calls.slice();
  selected.resolve(new Response("model"));
  const bytes = await Promise.all([model, sky, trees]);
  expect(during).toEqual([["model", "high"]]);
  expect(calls).toEqual([
    ["model", "high"],
    ["sky", "low"],
    ["trees", "low"],
  ]);
  expect(bytes.map((body) => new TextDecoder().decode(body))).toEqual(["model", "sky", "trees"]);
});

test("late bytes from a paused texture cannot replace the player's new request", async () => {
  let allowed = true;
  const old = Promise.withResolvers<Response>();
  const fresh = Promise.withResolvers<Response>();
  const priorities: (string | undefined)[] = [];
  const queue = new Resources(
    () => allowed,
    (_, options) => {
      priorities.push(options.priority);
      return priorities.length === 1 ? old.promise : fresh.promise;
    },
  );
  const preview = queue.read("texture", true);
  allowed = false;
  queue.pump();
  const chosen = queue.read("texture");
  await Promise.resolve();
  const order = priorities.slice();
  old.resolve(new Response("old"));
  await new Promise<void>((resolve) => setImmediate(resolve));
  fresh.resolve(new Response("new"));
  const results = await Promise.all([preview, chosen, queue.read("texture")]);
  expect(results.map((b) => new TextDecoder().decode(b))).toEqual(["new", "new", "new"]);
  expect(order).toEqual(["low", "high"]);
  expect(priorities).toEqual(order);
});

test("an aborted texture body cannot publish bytes while a replacement is loading", async () => {
  const started = Promise.withResolvers<void>();
  const body = Promise.withResolvers<ArrayBuffer>();
  const current = Promise.withResolvers<Response>();
  let reads = 0;
  let allowed = true;
  const queue = new Resources(
    () => allowed,
    async () => {
      if (reads++) return current.promise;
      const response = new Response();
      response.arrayBuffer = () => {
        started.resolve();
        return body.promise;
      };
      return response;
    },
  );
  const low = queue.read([["preview", 1]], true);
  await started.promise;
  allowed = false;
  queue.pump();
  const high = queue.read([["preview", 1]]);
  body.resolve(Uint8Array.of(0).buffer);
  await new Promise<void>((resolve) => setImmediate(resolve));
  current.resolve(new Response(Uint8Array.of(1)));
  for (const bytes of await Promise.all([low, high]))
    expect([...new Uint8Array(bytes)]).toEqual([1]);
  expect(reads).toBe(2);
});

test("an invalid part list cannot enqueue or promote earlier pieces", async () => {
  let enabled = false;
  const calls: [string, string | undefined][] = [];
  const queue = new Resources(
    () => enabled,
    async (url, init) => {
      calls.push([url, init.priority]);
      return new Response("x");
    },
  );
  const waiting = queue.read([["later", 1]], true);
  await queue.read([["cached", 1]]);
  await expect(
    queue.read([
      ["later", 1],
      ["stray", 1],
      ["cached", 2],
    ]),
  ).rejects.toThrow("Resource length mismatch cached");
  await queue.read("selected");
  expect(calls).toEqual([
    ["cached", "high"],
    ["selected", "high"],
  ]);
  enabled = true;
  queue.pump();
  await waiting;
  expect(calls.slice(2)).toEqual([["later", "low"]]);
});

test("a repeated part cannot duplicate bytes in a texture", async () => {
  const queue = new Resources(
    () => true,
    async () => new Response("x"),
  );
  await expect(
    queue.read([
      ["texture", 1],
      ["texture", 1],
    ]),
  ).rejects.toThrow("Invalid resource part texture");
  expect((await queue.read([["texture", 1]])).byteLength).toBe(1);
});

test("a retry bypasses the broken cached part and reuses its completed siblings", async () => {
  const calls: [string, RequestCache | undefined][] = [];
  const queue = new Resources(
    () => true,
    async (url, options) => {
      calls.push([url, options.cache]);
      if (url === "middle" && options.cache !== "reload") return new Response("b");
      return new Response(url === "middle" ? "bc" : url);
    },
  );
  const parts: Source = [
    ["a", 1],
    ["middle", 2],
    ["d", 1],
  ];
  await expect(queue.read(parts, true)).rejects.toThrow("资源不完整 middle");
  for (const bytes of await Promise.all([queue.read(parts), queue.read(parts)]))
    expect(new TextDecoder().decode(bytes)).toBe("abcd");
  expect(calls).toEqual([
    ["a", undefined],
    ["middle", undefined],
    ["d", undefined],
    ["middle", "reload"],
  ]);
});

test("an equal-length bad part fails before caching and only that part reloads", async () => {
  const calls: [string, RequestCache | undefined][] = [];
  const first = "/assets/model-0--44g_C5M.bin";
  const second = "/assets/model-1-JwQvTm7K.bin";
  const parts: Source = [
    [first, 2],
    [second, 5],
  ];
  const queue = new Resources(
    () => true,
    async (url, { cache }) => {
      calls.push([url, cache]);
      return new Response(url === first ? (cache === "reload" ? "ab" : "zz") : "right");
    },
  );
  await expect(queue.read(parts, true)).rejects.toThrow("资源校验失败 " + first);
  for (const bytes of await Promise.all([queue.read(parts), queue.read(parts)]))
    expect(new TextDecoder().decode(bytes)).toBe("abright");
  expect(calls).toEqual([
    [first, undefined],
    [second, undefined],
    [first, "reload"],
  ]);
});

test("a paused digest cannot complete the new foreground request", async () => {
  const began = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  const replacement = Promise.withResolvers<Response>();
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  const spy = spyOn(crypto.subtle, "digest").mockImplementationOnce(async (algorithm, data) => {
    const result = await digest(algorithm, data);
    began.resolve();
    await resume.promise;
    return result;
  });
  try {
    let allowed = true;
    const queue = new Resources(
      () => allowed,
      async (_, options) =>
        options.priority === "low" ? new Response("RIFF") : replacement.promise,
    );
    const part: Source = [["/assets/texture-pA_z1ZAP.webp", 4]];
    const background = queue.read(part, true);
    await began.promise;
    allowed = false;
    queue.pump();
    const selected = queue.read(part);
    resume.resolve();
    await new Promise<void>((done) => setImmediate(done));
    replacement.resolve(new Response("oops"));
    await expect(Promise.all([background, selected])).rejects.toThrow("资源校验失败");
  } finally {
    resume.resolve();
    spy.mockRestore();
  }
});

test("a silent server cannot hold a foreground slot or replace its retry with late bytes", async () => {
  const late = Promise.withResolvers<Response>();
  const modes: (RequestCache | undefined)[] = [];
  let signal!: AbortSignal;
  const queue = new Resources(
    () => true,
    (_url, init) => {
      modes.push(init.cache);
      if (init.cache === "reload") return Promise.resolve(new Response("ok"));
      signal = init.signal!;
      return late.promise;
    },
  );
  const source: Source = [["model", 2]];
  const timers = spyOn(globalThis, "setTimeout");
  try {
    const reads = Promise.allSettled([queue.read(source), queue.read(source)]);
    const alarm = timers.mock.calls.find(([, ms]) => ms === 30_000);
    expect(alarm).toBeDefined();
    if (typeof alarm?.[0] === "function") alarm[0]();
    const [one, two] = await reads;
    expect(one).toEqual({ status: "rejected", reason: Error("资源载入超时 model") });
    expect(two).toEqual(one);
    expect(signal.aborted).toBeTrue();
    expect(new TextDecoder().decode(await queue.read(source))).toBe("ok");
    late.resolve(new Response("xx"));
    await new Promise<void>((done) => setImmediate(done));
    expect(new TextDecoder().decode(await queue.read(source))).toBe("ok");
    expect(modes).toEqual([undefined, "reload"]);
  } finally {
    late.resolve(new Response("xx"));
    timers.mockRestore();
  }
});

test("an oversized stream releases the bad part before the server finishes", async () => {
  const modes: (RequestCache | undefined)[] = [];
  let cancelled = 0;
  let finish!: () => void;
  const get = async (_: string, { cache }: RequestInit) => {
    modes.push(cache);
    if (cache === "reload") return new Response("ok");
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(Uint8Array.of(1, 2, 3));
          finish = () => controller.close();
        },
        cancel() {
          cancelled++;
        },
      }),
    );
  };
  const queue = new Resources(() => true, get);
  const source: Source = [["model", 2]];
  const result = queue.read(source).catch((e: unknown) => e);
  await new Promise<void>((done) => setImmediate(done));
  if (!cancelled) finish();
  expect(await result).toEqual(Error("资源不完整 model"));
  expect(cancelled).toBe(1);
  expect(new TextDecoder().decode(await queue.read(source))).toBe("ok");
  expect(modes).toEqual([undefined, "reload"]);
});

test("failed requests and truncated parts are retriable", async () => {
  let attempts = 0;
  const queue = new Resources(
    () => false,
    async () => {
      attempts++;
      return attempts === 1
        ? new Response("", { status: 503 })
        : new Response(attempts === 2 ? "a" : "ab");
    },
  );
  const source: Source = [["campus", 2]];
  await expect(queue.read(source)).rejects.toThrow("资源载入失败");
  await expect(queue.read(source)).rejects.toThrow("资源不完整");
  expect(new TextDecoder().decode(await queue.read(source))).toBe("ab");
  expect(attempts).toBe(3);
});
test("encoded materials are versioned and reject incomplete or unknown codes", () => {
  expect(finishNames).toHaveLength(swatches.length);
  const row = (size: number, ...tokens: number[]) =>
    Uint8Array.of(87, 90, 90, 50, size & 255, size >> 8, 0, 0, 6, ...tokens).buffer;
  expect([...unpack(row(2, 64 + 3), 2).slice(0, 2)]).toEqual([3, 3]);
  expect(() => unpack(row(2, 2), 2)).toThrow();
  expect(() => unpack(row(2, 127), 2)).toThrow();
  expect(() => unpack(row(2, 130), 2)).toThrow();
  expect(() => unpack(row(2, 65), 4)).toThrow();
  expect(() => unpack(row(4, 192), 4)).toThrow();
  expect(() => unpack(row(4, 192, 128, 128, 128, 128, 0), 4)).toThrow();
  expect(() => readRuns(row(4, 192, 0), 4, 5, 31)).toThrow();
  expect(() => decode(Uint16Array.of(0xfffe).buffer)).toThrow();
  expect(() => decode(Uint16Array.of(0xfff1).buffer)).toThrow();
  // Shortest escaped length, then a multi-byte length and a final short run.
  const cells = unpack(row(138, 193, 0, 192, 128, 1, 64 + 5), 138);
  expect(cells).toHaveLength(4096);
  expect([...cells.slice(0, 5)]).toEqual([1, 1, 1, 1, 0]);
  expect([...cells.slice(135, 139)]).toEqual([0, 5, 5, 0]);
});
