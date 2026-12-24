import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Retain the runtime notices on both entry points without fetching an extra asset.
const root = resolve(import.meta.dir, "../..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8").trim();
const three = read("node_modules/three/LICENSE");
const fzstd = read("node_modules/fzstd/LICENSE");
const vite = read("node_modules/vite/LICENSE.md")
  .split("# Licenses of bundled dependencies")[0]!
  .trim();
if (
  !three.includes("three.js authors") ||
  !vite.includes("Vite contributors") ||
  !fzstd.includes("Arjun Barrett") ||
  (three + vite + fzstd).includes("-->")
)
  throw new Error("Review the runtime license notices");
export const notices = ["<!--", three, "", vite, "", fzstd, "-->"].join("\n");

// Serve the public map extracts on request. Neither the research files nor
// generation tools belong in the web root.
export function mapData() {
  return (
    JSON.stringify({
      attribution: "© OpenStreetMap contributors",
      license: "https://opendatacommons.org/licenses/odbl/1-0/",
      coordinates: JSON.parse(read("data/survey/osm-ways.json")),
      projected: JSON.parse(read("data/survey/grounds.json")),
      district: JSON.parse(read("data/survey/district.json")),
    }) + "\n"
  );
}
