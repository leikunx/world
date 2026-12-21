import { unitNormals } from "../src/shared/geometry-transfer";
import { expect, test } from "bun:test";
import { downloadParts, type ResourceParts, type PartProgress } from "../src/shared/parts";
import type { AssetRequest } from "../src/shared/download";
import { partBytes as size } from "../src/shared/parts";
import { packSite } from "../src/campus/site-transfer";

function downloadSite(
  site: ResourceParts,
  progress: PartProgress,
  request: AssetRequest,
  protocol?: string,
) {
  return downloadParts(site, { progress, request, protocol, priority: "low" });
}

test("up to eight terrain responses can complete out of order, including the shorter last part", async () => {
  const site = { bytes: size * 9 + 13, files: Array.from({ length: 10 }, (_, i) => String(i + 1)) };
  const updates: number[] = [],
    arrivals: string[] = [];
  let active = 0,
    peak = 0;
  const result = await downloadSite(
    site,
    (done, total) => {
      updates.push(done);
      expect(total).toBe(10);
    },
    async (file) => {
      peak = Math.max(peak, ++active);
      await Bun.sleep(file === "1" ? 60 : 1);
      arrivals.push(file);
      active--;
      return new Response(new Uint8Array(file === "10" ? 13 : size).fill(Number(file)));
    },
    "h2",
  );
  expect(peak).toBe(8);
  expect(arrivals[0]).not.toBe("1");
  expect(result.byteLength).toBe(site.bytes);
  const data = new Uint8Array(result);
  for (const [index, file] of site.files.entries()) {
    expect(data[index * size]).toBe(Number(file));
    expect(data[Math.min(data.length, (index + 1) * size) - 1]).toBe(Number(file));
  }
  expect(updates).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test("HTTP/1.1 leaves room for layer changes and resumes without reloading completed parts", async () => {
  const site = { bytes: size * 7, files: Array.from({ length: 7 }, (_, i) => String(i)) };
  const reads: string[] = [];
  const paused = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  const result = downloadSite(
    site,
    async (done) => {
      if (done === 5) paused.resolve();
      await resume.promise;
    },
    async (file) => {
      reads.push(file);
      return new Response(new Uint8Array(size).fill(Number(file)));
    },
    "http/1.1",
  );
  await paused.promise;
  expect(reads).toEqual(site.files.slice(0, 5));
  resume.resolve();
  const output = new Uint8Array(await result);
  expect(reads).toEqual(site.files);
  for (let i = 0; i < site.files.length; i++) expect(output[i * size]).toBe(i);
});

test("a dropped or short terrain response retries only its part and bypasses a bad cache entry", async () => {
  const site = { bytes: size + 4, files: ["good", "bad"] };
  const reads: string[] = [],
    updates: number[] = [];
  let attempt = 0;
  const result = await downloadSite(
    site,
    (done) => {
      updates.push(done);
    },
    async (file, { cache }) => {
      reads.push(file + ":" + cache);
      if (file === "good") return new Response(new Uint8Array(size));
      if (++attempt === 1) throw Error("Network disconnected");
      return new Response(attempt === 2 ? "bad" : "good");
    },
  );
  expect(reads).toEqual(["good:default", "bad:default", "bad:reload", "bad:reload"]);
  expect(new TextDecoder().decode(result.slice(size))).toBe("good");
  expect(updates).toEqual([1, 2]);
});

test("a persistent error aborts concurrent reads, caps retries and never reports false progress", async () => {
  const site = { bytes: size + 1, files: ["slow", "broken"] };
  let stopped = false,
    attempts = 0,
    updates = 0;
  await expect(
    downloadSite(
      site,
      () => {
        updates++;
      },
      async (file, { signal }) => {
        if (file === "slow")
          return new Promise<Response>((_, reject) => {
            signal!.addEventListener("abort", () => {
              stopped = true;
              reject(Error("cancelled"));
            });
          });
        attempts++;
        return new Response("oversized");
      },
    ),
  ).rejects.toThrow("资源文件大小异常");
  expect(attempts).toBe(3);
  expect(stopped).toBe(true);
  expect(updates).toBe(0);
});

test("the terrain worker is ready before ownership transfers and restores the original bytes", async () => {
  const original = await Bun.file(
    new URL("../public/assets/campus-site.glb", import.meta.url),
  ).arrayBuffer();
  const packed = new Uint8Array(
    Bun.zstdCompressSync(new Uint8Array(packSite(original.slice(0))), { level: 1 }),
  ).buffer;
  const worker = new Worker(new URL("../src/shared/model-worker.ts", import.meta.url), {
    type: "module",
  });
  try {
    const result = new Promise<ArrayBuffer>((resolve, reject) => {
      worker.onerror = () => reject(new Error("worker failed"));
      worker.onmessage = ({ data }) => {
        if (data === "ready" && packed.byteLength)
          worker.postMessage({ buffer: packed, raw: original.byteLength, encoding: "site" }, [
            packed,
          ]);
        else if (data instanceof ArrayBuffer) resolve(data);
        else reject(new Error("unexpected worker message"));
      };
    });
    const decoded = await result;
    expect(packed.byteLength).toBe(0);
    expect(Buffer.from(decoded).equals(Buffer.from(original))).toBe(true);
  } finally {
    worker.terminate();
  }
});

test("terrain normalization is bit-exact even when the correction cannot fit", () => {
  for (const first of [1, -1, -0, 0])
    for (const xyz of [
      [0.6, 0.8, 0],
      [-0, 1, 0],
      [0, 0, 0],
      [1e-6, 0, 1],
      [0.3, 0.4, 0.8660254],
      [0, -1, 0],
      [0, -0.0001, 1],
      [1e-45, 0, -1],
    ]) {
      const floats = new Float32Array([first, 0, 0, 1, 0, 0, ...xyz, 0, 0, 1]);
      const bits = new Uint32Array(floats.buffer);
      const original = bits.slice();
      unitNormals(bits, true);
      if (xyz[0] === 0.6) expect(bits).not.toEqual(original);
      if (Object.is(xyz[0], -0) || xyz[0] === 1e-6) expect(bits).toEqual(original);
      unitNormals(bits, false);
      expect(bits).toEqual(original);
    }
});

test("a swapped terrain response retries only the damaged byte range", async () => {
  const first = new Uint8Array(size).fill(5);
  const second = new Uint8Array(size).fill(7);
  const files = [first, second].map(
    (part) =>
      "/assets/campus-site-" +
      new Bun.CryptoHasher("sha256").update(part).digest("hex").slice(0, 16) +
      ".bin",
  );
  const reads: string[] = [];
  const data = await downloadSite(
    { bytes: size * 2, files },
    () => {},
    async (file, { cache }) => {
      reads.push(file + ":" + cache);
      return new Response(cache === "reload" ? second : first);
    },
  );
  expect(reads).toEqual([files[0] + ":default", files[1] + ":default", files[1] + ":reload"]);
  expect(new Uint8Array(data)[size]).toBe(7);
});

test("terrain bounds are validated before allocating or downloading", async () => {
  for (const bytes of [0, 1.5, 192 * 1024 * 1024 + 1]) {
    const files = Array(Math.ceil(bytes / size)).fill("unused");
    await expect(
      downloadSite(
        { bytes, files },
        () => {},
        async () => {
          throw Error("Unexpected download");
        },
      ),
    ).rejects.toThrow("资源文件清单不完整");
  }
});
