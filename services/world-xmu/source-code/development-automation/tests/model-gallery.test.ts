import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const service = resolve(import.meta.dir, "../../..");
const directory = resolve(service, "not-code/建模/即梦原图");
const sha = (bytes: Uint8Array | string) => createHash("sha256").update(bytes).digest("hex");

test("offline art inventory agrees with the original files and every modeling batch", async () => {
  const index = await Bun.file(resolve(directory, "index.json")).json();
  expect(index.level).toBe("D");
  const gallery = await readFile(resolve(directory, "index.html"), "utf8");
  const known = new Set<string>();
  const ids = new Set<string>();
  const checksums = [];
  for (const row of index.images) {
    const path = resolve(directory, row.file);
    const bytes = await readFile(path);
    expect(sha(bytes)).toBe(row.sha256);
    expect(bytes.length).toBe(row.bytes);
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual(row.pixels);
    expect(sha(row.prompt)).toBe(row.promptSha256);
    expect(known.has(row.sha256)).toBe(false);
    expect(ids.has(row.id)).toBe(false);
    expect(index.noImage.ids).not.toContain(row.id);
    expect(gallery).toContain('src="' + encodeURI(row.file) + '"');
    expect(gallery).toContain(row.sha256);
    checksums.push(row.sha256 + "  " + row.file);
    known.add(row.sha256);
    ids.add(row.id);
  }
  expect(await readFile(resolve(directory, "SHA256SUMS"), "utf8")).toBe(
    checksums.join("\n") + "\n",
  );

  const sources = new Set(index.images.map((row: { source: string }) => row.source));
  for (const folder of ["建南与自钦", "海韵楼院", "芙蓉楼群", "白城海岸"]) {
    expect(sources.has("not-code/建模/" + folder + "/index.json")).toBeTrue();
  }
  expect(sources.has("data/survey/seedream/index.json")).toBeTrue();
  for (const source of sources) {
    const batch = await Bun.file(resolve(service, String(source))).json();
    for (const image of batch.images) {
      expect(known.delete(image.sha256 ?? image.original)).toBeTrue();
      const row = index.images.find(
        (item: { sha256: string }) => item.sha256 === (image.sha256 ?? image.original),
      );
      expect(row.source).toBe(source);
      expect(row.promptSha256).toBe(image.promptSha256 ?? sha(image.prompt));
    }
    for (const rejected of batch.rejected ?? []) expect(index.noImage.ids).toContain(rejected.id);
  }
  expect(known.size).toBe(0);
  const assets = resolve(service, "source-code/frontend-web-ux/public");
  expect([...new Bun.Glob("**/*seedream*").scanSync(assets)]).toEqual([]);
});
