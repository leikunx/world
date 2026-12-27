import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// These guide images are separate same-origin files. The release collector
// compares each public asset byte for byte against this service's source.
test("the three chemistry guide cards reference content-addressed public WebP files", () => {
  const picker = readFileSync(
    new URL("../src/pages/home/chemistry-picker.ts", import.meta.url),
    "utf8",
  );
  const paths = [...picker.matchAll(/image: "(\/assets\/chemistry-(b\d+)-([a-f0-9]{16})\.webp)"/g)];
  expect(paths.map((match) => match[2])).toEqual(["b382392", "b382394", "b387933"]);
  for (const [, path, , id] of paths) {
    if (!path || !id) throw new Error("Missing thumbnail path or hash");
    const bytes = readFileSync(new URL("../public" + path, import.meta.url));
    expect(bytes.length).toBeLessThan(100_000);
    expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
    expect(createHash("sha256").update(bytes).digest("hex").slice(0, 16)).toBe(id);
  }
});
