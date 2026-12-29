import { expect, spyOn, test } from "bun:test";
import {
  downloadPart,
  expectedPartDigest,
  readPartBody,
  verifyPartDigest,
} from "../src/part-integrity";

test("built parts use the first six SHA-256 bytes in base64url, including - and _", async () => {
  for (const [url, body, digest] of [
    ["/assets/model-0--44g_C5M.bin", "ab", "-44g_C5M"],
    ["/assets/detail_1-x0-RlDl5.glb", "glTF", "x0-RlDl5"],
    ["/assets/sky-pA_z1ZAP.webp", "RIFF", "pA_z1ZAP"],
  ] as const) {
    expect(expectedPartDigest(url, body.length)).toBe(digest);
    await verifyPartDigest(await new Response(body).arrayBuffer(), digest, url);
    await expect(
      verifyPartDigest(await new Response("!" + body.slice(1)).arrayBuffer(), digest, url),
    ).rejects.toThrow(url);
  }
});

test("development URLs and unrelated files do not opt in", () => {
  const url = "/assets/sky-pA_z1ZAP.webp";
  expect(expectedPartDigest(url, 0)).toBeUndefined();
  for (const path of [
    url + "?url",
    "/sky-pA_z1ZAP.webp",
    "/assets/sky-abcdefg.webp",
    "/assets/sky-abcdefghi.webp",
    "/assets/sub/sky-pA_z1ZAP.webp",
    "/assets/sky-pA_z1ZAP.js",
    "/assets/sky-pA_z1ZAP.css",
  ])
    expect(expectedPartDigest(path, 4)).toBeUndefined();
});

test("a compressed response uses the decoded length and waits for the end of the part", async () => {
  const signal = new AbortController().signal;
  const part = new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(Uint8Array.of(1));
        controller.enqueue(new Uint8Array());
        controller.enqueue(Uint8Array.of(2, 3));
        controller.close();
      },
    }),
    { headers: { "Content-Encoding": "br", "Content-Length": "1" } },
  );
  expect(new Uint8Array(await readPartBody(part, 3, signal, "length"))).toEqual(
    Uint8Array.of(1, 2, 3),
  );
  expect(part.body?.locked).toBeFalse();
  await expect(readPartBody(new Response("a"), 2, signal, "short")).rejects.toThrow("short");
  await expect(readPartBody(new Response(), 0, signal, "empty")).rejects.toThrow("empty");
  const dev = new Response(new Uint8Array(100_001));
  expect((await readPartBody(dev, 0, signal, "development")).byteLength).toBe(100_001);
});

test("excess bytes reject without waiting for a failing or stalled cancellation", async () => {
  for (const fail of [false, true]) {
    let cancels = 0;
    let finish!: () => void;
    const release = Promise.withResolvers<void>();
    const response = new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(Uint8Array.of(1, 2));
          controller.enqueue(Uint8Array.of(3));
          finish = () => controller.close();
        },
        cancel() {
          cancels++;
          if (fail) throw Error("cleanup");
          return release.promise;
        },
      }),
    );
    let result: unknown;
    const check = readPartBody(response, 2, new AbortController().signal, "too long").catch(
      (error: unknown) => {
        result = error;
      },
    );
    await new Promise<void>((done) => setImmediate(done));
    if (!cancels) finish();
    release.resolve();
    expect(result).toEqual(Error("too long"));
    await check;
    expect(cancels).toBe(1);
    expect(response.body?.locked).toBeFalse();
  }
});

test("pausing releases an unresponsive reader once, including before the first read", async () => {
  for (const early of [true, false]) {
    const controller = new AbortController();
    let cancelled = 0;
    let finish!: () => void;
    const response = new Response(
      new ReadableStream({
        start(stream) {
          finish = () => stream.close();
        },
        cancel() {
          cancelled++;
        },
      }),
    );
    const reason = Error("paused");
    if (early) controller.abort(reason);
    const reading = readPartBody(response, 1, controller.signal, "length").catch((e: unknown) => e);
    controller.abort(reason);
    await new Promise<void>((done) => setImmediate(done));
    if (!cancelled) finish();
    expect(await reading).toBe(reason);
    expect(cancelled).toBe(1);
    expect(response.body?.locked).toBeFalse();
  }
});

const messages = {
  status: (code: number) => "HTTP " + code,
  length: "length",
  stalled: "stalled",
};
const step = () => new Promise<void>((done) => setImmediate(done));

test("discard error responses without waiting for the server or hiding the original error", async () => {
  for (const size of [0, 2, 100_000]) {
    for (const cleanup of ["throw", "stall"]) {
      const release = Promise.withResolvers<void>();
      let cancelled = 0;
      const response = new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Uint8Array.of(1));
          },
          cancel() {
            cancelled++;
            if (cleanup === "throw") throw Error("cleanup");
            return release.promise;
          },
        }),
        { status: size === 100_000 ? 200 : 503 },
      );
      const parent = new AbortController();
      let failure: unknown;
      const pending = downloadPart(async () => response, size, parent.signal, messages).catch(
        (error: unknown) => {
          failure = error;
        },
      );
      await step();
      const early = failure;
      const attempts = cancelled;
      release.resolve();
      await pending;
      if (!attempts) await response.body?.cancel().catch(() => {});
      expect(early).toEqual(Error(size === 100_000 ? "length" : "HTTP 503"));
      expect(attempts).toBe(1);
      expect(response.body?.locked).toBeFalse();
      expect(parent.signal.aborted).toBeFalse();
    }
  }
});

test("headers and nonempty bytes renew the idle timer until the response ends", async () => {
  const timers = spyOn(globalThis, "setTimeout");
  const clear = spyOn(globalThis, "clearTimeout");
  const last = () => timers.mock.calls.filter(([, ms]) => ms === 30_000).at(-1);
  const parent = new AbortController();
  const headers = Promise.withResolvers<Response>();
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  let child!: AbortSignal;
  let cancels = 0;
  try {
    const result = downloadPart(
      (signal) => {
        child = signal;
        return headers.promise;
      },
      2,
      parent.signal,
      messages,
    ).catch((e: unknown) => e);
    const before = last();
    expect(before).toBeDefined();
    headers.resolve(
      new Response(
        new ReadableStream({
          start(c) {
            stream = c;
          },
          cancel() {
            cancels++;
            throw Error("cleanup");
          },
        }),
      ),
    );
    await step();
    const first = last();
    expect(first).not.toBe(before);
    stream.enqueue(new Uint8Array());
    await step();
    expect(last()).toBe(first);
    stream.enqueue(Uint8Array.of(1, 2));
    await step();
    const final = last();
    expect(final).not.toBe(first);
    expect(final).toBeDefined();
    if (typeof final?.[0] === "function") final[0]();
    expect(await result).toEqual(Error("stalled"));
    expect(cancels).toBe(1);
    expect(child.aborted).toBeTrue();
    expect(parent.signal.aborted).toBeFalse();
    for (const [i, [, ms]] of timers.mock.calls.entries()) {
      if (ms === 30_000) expect(clear).toHaveBeenCalledWith(timers.mock.results[i]!.value);
    }
  } finally {
    parent.abort();
    timers.mockRestore();
    clear.mockRestore();
  }
});

test("a paused request releases a late body and never changes the reason for stopping", async () => {
  const headers = Promise.withResolvers<Response>();
  const parent = new AbortController();
  const reason = Error("paused");
  let cancels = 0;
  const result = downloadPart(() => headers.promise, 1, parent.signal, messages).catch(
    (e: unknown) => e,
  );
  parent.abort(reason);
  expect(await result).toBe(reason);
  headers.resolve(
    new Response(
      new ReadableStream({
        cancel() {
          cancels++;
          throw Error("late cleanup");
        },
      }),
    ),
  );
  await step();
  expect(cancels).toBe(1);
  let calls = 0;
  const never = async () => {
    calls++;
    return new Response("a");
  };
  expect(await downloadPart(never, 1, parent.signal, messages).catch((e: unknown) => e)).toBe(
    reason,
  );
  expect(calls).toBe(0);
});

test("failure and success detach the pause signal, including synchronous transport failures", async () => {
  const controller = new AbortController();
  const children: AbortSignal[] = [];
  const request = (signal: AbortSignal) => {
    children.push(signal);
    if (children.length === 1) throw Error("transport");
    if (children.length === 2) return Promise.resolve(new Response(null, { status: 503 }));
    return Promise.resolve(new Response("a"));
  };
  const run = () => downloadPart(request, 1, controller.signal, messages);
  await expect(run()).rejects.toThrow("transport");
  await expect(run()).rejects.toThrow("HTTP 503");
  expect(new TextDecoder().decode(await run())).toBe("a");
  controller.abort();
  expect(children.map((signal) => signal.aborted)).toEqual([false, false, false]);
});
