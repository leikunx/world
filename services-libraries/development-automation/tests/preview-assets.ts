import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { compressAssets } from "../src";

type Preview = ((request: Request) => Promise<Response>) & { close?(): void | Promise<void> };
type BinaryPolicy = "original" | "compressed" | "compressed-inline";

const types = {
  js: "text/javascript",
  css: "text/css",
  glb: "model/gltf-binary",
  bin: "application/octet-stream",
  webp: "image/webp",
};

export function testPreviewAssets(
  createApp: (root: string) => Promise<Preview>,
  binary: BinaryPolicy,
) {
  for (const [ext, type] of Object.entries(types)) {
    test(`preview serves .${ext} with the build's bytes and cache policy`, async () => {
      const model = ext === "glb" || ext === "bin";
      const negotiated = model ? binary !== "original" : ext !== "webp";
      const root = await mkdtemp(join(tmpdir(), "preview-assets-"));
      let app: Preview | undefined;
      try {
        const assets = join(root, "assets");
        await mkdir(assets);
        const name = "part-A_3-5k9B." + ext;
        const file = join(assets, name);
        const short = "part-1234567." + ext;
        const bytes = Buffer.from([0, 254, 7, 128, 2, 13, 10, 0]);
        await Bun.write(file, bytes);
        await compressAssets(assets);
        // Even a stray sidecar must not change the policy for uncompressed formats.
        if (ext === "webp") await Bun.write(file + ".gz", Bun.gzipSync(bytes));
        await Bun.write(join(assets, short), "revalidate");
        const serve = await createApp(root);
        app = serve;
        const request = (path: string, accept?: string, method = "GET") =>
          serve(
            new Request("http://127.0.0.1/assets/" + path + "?v=2", {
              method,
              headers: accept === undefined ? {} : { "Accept-Encoding": accept },
            }),
          );
        const check = async (accept: string | undefined, coding: "gzip" | "br" | null) => {
          const response = await request(name, accept);
          const headers = response.headers;
          const expected = negotiated ? coding : null;
          expect(response.status).toBe(200);
          expect(headers.get("Content-Type")?.split(";")[0]).toBe(type);
          expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
          expect(headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
          expect(headers.get("Vary")).toBe(negotiated ? "Accept-Encoding" : null);
          expect(headers.get("Content-Encoding")).toBe(expected);
          expect(headers.get("Content-Disposition")).toBe(
            model && binary === "compressed-inline" ? "inline" : null,
          );
          const body = Buffer.from(await response.arrayBuffer());
          const plain =
            expected === "br"
              ? brotliDecompressSync(body)
              : expected === "gzip"
                ? gunzipSync(body)
                : body;
          expect(plain).toEqual(bytes);
          return headers;
        };
        const headers = await check("gzip, br", "br");
        const head = await request(name, "gzip, br", "HEAD");
        await head.body?.cancel();
        expect(head.status).toBe(200);
        expect(Object.fromEntries(head.headers)).toEqual(Object.fromEntries(headers));
        await check(undefined, null);
        await check("BR ; q = 0, GZip;q=0.5", "gzip");
        await check("gzip;q=0, br;q=0", null);
        const plain = await request(short, "br, gzip");
        expect(plain.headers.get("Cache-Control")).toBe("no-cache");
        expect(plain.headers.get("Content-Encoding")).toBeNull();
        expect(await plain.text()).toBe("revalidate");

        // Missing Brotli must fall through to an allowed gzip or the original.
        if (ext !== "webp") await rm(file + ".br");
        await check("br, gzip", "gzip");
        await check("br, gzip;q=0", null);
        await rm(file);
        const missing = await request(name, "gzip");
        expect(missing.status).toBe(404);
        expect(missing.headers.get("Cache-Control")).toBe("no-cache");
      } finally {
        try {
          await app?.close?.();
        } finally {
          await rm(root, { recursive: true, force: true });
        }
      }
    });
  }
}
