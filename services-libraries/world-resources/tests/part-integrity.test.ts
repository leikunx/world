import { expect, test } from "bun:test";
import { expectedPartDigest, readPartBody, verifyPartDigest } from "../src/part-integrity";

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
