// Read the bundled snapshot offline. Never execute imported scripts or follow symlinks.
import { lstatSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../references/city-sandbox-astra");
const sections = [
  ["LICENSE", "README.md", "workflow.md", "agents/openai.yaml"],
  ["references/first-pass.md", "references/geodata.md"],
  ["references/modeling.md", "references/nanshan.md", "references/film.md"],
  ["scripts/context_audit.py", "scripts/prepare_blocks.py", "scripts/build_blocks.py"],
  ["scripts/scene_audit.py", "scripts/shot_budget.py", "scripts/motion_audit.py", "scripts/frame_audit.py"],
];
const [part, ...extra] = Bun.argv.slice(2);
if (extra.length || (part !== undefined && part !== "--check" && !/^[1-5]$/.test(part))) {
  throw new Error("Usage: bun read-astra.ts [1|2|3|4|5|--check]");
}

const digest = new Bun.CryptoHasher("sha256");
const files = new Map<string, string>();
for (const dir of ["..", ".", "agents", "references", "scripts"]) {
  if (!lstatSync(resolve(root, dir)).isDirectory()) {
    throw new Error("Expected a bundled directory: " + dir);
  }
}
for (const name of sections.flat().sort()) {
  const path = resolve(root, name);
  if (!lstatSync(path).isFile()) throw new Error("Expected a regular file: " + name);
  const source = readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  digest.update(name + "\0" + source + "\0");
  files.set(name, source);
}
if (digest.digest("hex") !== "89d4427290aac1357fb118d3a950a6613159b212361ff30efc1504c490082e53") {
  throw new Error("Astra snapshot differs from the reviewed English 1.3.0 bundle. Check the local files.");
}
if (part === "--check") {
  console.log(`city-sandbox-astra 1.3.0 · ${files.size} files verified`);
} else {
  for (const name of part ? sections[Number(part) - 1]! : sections.flat()) {
    console.log(`\n=== ${name} ===\n${files.get(name)}`);
  }
}
