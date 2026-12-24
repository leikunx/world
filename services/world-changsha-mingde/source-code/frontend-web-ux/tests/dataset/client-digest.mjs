import { createHash } from "node:crypto";
import { join, relative } from "node:path";
import { readFileSync, readdirSync } from "node:fs";
export const digest = (data) => createHash("sha256").update(data).digest("hex");
export function clientDigest(root) {
  function list(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return list(path);
      if (entry.isFile() && !/\.(br|gz)$/.test(entry.name)) return [relative(root, path)];
      return [];
    });
  }
  return digest(
    list(root)
      .sort()
      .map((name) => digest(readFileSync(join(root, name))) + "  " + name + "\n")
      .join(""),
  );
}
