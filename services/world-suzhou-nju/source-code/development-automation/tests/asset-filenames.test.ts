import { expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resources } from "../parts";

test("indexed binary pieces and unsplit WebP files keep their public paths", async () => {
  const dir = await mkdtemp(join(tmpdir(), "part-names-"));
  try {
    const bytes = Buffer.alloc(96_001, 7);
    await writeFile(join(dir, "a.webp"), bytes.subarray(1));
    await writeFile(join(dir, "b.bin"), bytes);
    await writeFile(join(dir, "blank.bin"), Buffer.alloc(0));
    await writeFile(join(dir, "other.name.bin"), bytes);
    const { entries, files } = await resources(dir);
    expect(entries.map(({ name, urls }) => [name, urls])).toEqual([
      ["a.webp", ["assets/a-0-2R3YVeQf.webp"]],
      ["b.bin", ["assets/b-0-2R3YVeQf.bin", "assets/b-1-yjWHWPbS.bin"]],
      ["blank.bin", []],
    ]);
    expect([...files.keys()]).toEqual(entries.flatMap((entry) => entry.urls));
    await writeFile(join(dir, "a.webp"), bytes);
    await expect(resources(dir)).rejects.toThrow("Split image a.webp");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
