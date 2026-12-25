// bun source-code/development-automation/previous-grade.ts <previous service directory>
// Run against the last deployed 6 m grid (d56f98ee4a5e). The
// bd321168 -> d56f98ee table is immutable. Interior refinements
// don't change the former height at any of those old grid points.
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Land, decode, Surface } from "../frontend-web-ux/src/land";

const directory = process.argv[2];
if (!directory) throw Error("Specify the previous Zhangzhou service directory");
const root = fileURLToPath(new URL("../../", import.meta.url));
const src = "source-code/frontend-web-ux/src";
const prior = resolve(directory, src);
const { Land: PriorLand, decode: decodePrior } = await import(join(prior, "land.ts"));

const old = new PriorLand(
  decodePrior(await Bun.file(join(prior, "assets/land.bin")).arrayBuffer()),
);
const land = new Land(decode(await Bun.file(join(root, src, "assets/land.bin")).arrayBuffer()));
if (
  old.heights.length !== land.heights.length ||
  old.ground(-673, -274) !== 0 ||
  old.ground(-241, -578) !== 5.41236170132953 ||
  old.terrace !== undefined
)
  throw Error("Unexpected prior terrain");
const indices: number[] = [],
  heights: number[] = [];
for (let i = 0; i < land.heights.length; i++) {
  if (Math.abs(land.heights[i]! - old.heights[i]) < 0.00001) continue;
  indices.push(i);
  heights.push(Math.round(old.heights[i] * 10000));
}
// Only a location on former dry ground can be recovered from water.
// A submerged invalid save is not evidence of a previous foothold.
const bank: number[] = [];
for (let i = 0; i < land.data.length; i++) {
  if (
    land.data[i] === Surface.Water &&
    old.data[i] !== Surface.Water &&
    old.data[i] !== Surface.Outside &&
    old.data[i] !== Surface.Swimming
  )
    bank.push(i);
}
const content = JSON.stringify({ indices, heights, bank }) + "\n";
await Bun.write(join(root, "data/survey/grade-75.json"), content);
console.log(
  indices.length,
  "regraded corners",
  bank.length,
  "old bank cells",
  content.length,
  "characters",
);
