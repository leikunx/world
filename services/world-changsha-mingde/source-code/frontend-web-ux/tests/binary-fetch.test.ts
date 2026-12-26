import { expect, test } from "bun:test";
import { fetchPart } from "../src/binary-fetch";

test("a stalled model body times out and the next transfer can finish", async () => {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      if (new URL(request.url).pathname === "/ready") return new Response(new Uint8Array([2, 3]));
      return new Response(
        new ReadableStream<Uint8Array>({
          start(out) {
            out.enqueue(new Uint8Array([1]));
          },
        }),
      );
    },
  });
  try {
    const ctrl = new AbortController();
    await expect(fetchPart(server.url.href, ctrl, true, 180)).rejects.toThrow();
    expect(ctrl.signal.aborted).toBeTrue();
    const retry = new AbortController();
    const bytes = await fetchPart(new URL("ready", server.url).href, retry, true, 180);
    expect([...new Uint8Array(bytes)]).toEqual([2, 3]);
    await Bun.sleep(225);
    expect(retry.signal.aborted).toBeFalse();
  } finally {
    server.stop(true);
  }
});
