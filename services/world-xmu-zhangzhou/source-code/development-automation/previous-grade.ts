// bun source-code/development-automation/previous-grade.ts <previous service directory>
// Generate against the original bd321168916b, including when backporting
// an additional terrain correction. The client never downloads old assets.
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Land, decode } from "../frontend-web-ux/src/land";
import type { Wing } from "../frontend-web-ux/src/survey";
const directory = process.argv[2];
if (!directory) throw Error("Specify the previous Zhangzhou service directory");
const root = fileURLToPath(new URL("../../", import.meta.url));
const src = "source-code/frontend-web-ux/src";
const prior = resolve(directory, src);
const { Land: PriorLand, decode: decodePrior } = await import(join(prior, "land.ts"));
const { wings } = await import(join(prior, "survey.ts"));
const old = new PriorLand(
  decodePrior(await Bun.file(join(prior, "assets/land.bin")).arrayBuffer()),
);
const land = new Land(decode(await Bun.file(join(root, src, "assets/land.bin")).arrayBuffer()));
if (old.heights.length !== land.heights.length || old.ground(-673, -274) !== 24.582323710123674)
  throw Error("Unexpected prior terrain");
const indices: number[] = [],
  heights: number[] = [];
for (let i = 0; i < land.heights.length; i++) {
  if (Math.abs(land.heights[i]! - old.heights[i]) < 0.00001) continue;
  indices.push(i);
  heights.push(Math.round(old.heights[i] * 10000));
}
const roofs = wings.filter((w: Wing) => w.kind === "nursery" || w.id.startsWith("central-dining-"));
const content = JSON.stringify({ indices, heights, roofs }) + "\n";
await Bun.write(join(root, "data/survey/grade-70.json"), content);
console.log(indices.length, "regraded corners", content.length, "characters");
