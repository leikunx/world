import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { resources } from "./parts";
import sharp from "sharp";

const stage = process.argv[2];
if (!stage) throw Error("Missing staging directory");
// The encoder visits each material once. Release decoded images before the next one.
sharp.cache(false);
sharp.concurrency(1);
const { entries, files } = await resources(resolve(import.meta.dir, "../../models"));
await mkdir(resolve(stage, "assets"));
for (const [name, bytes] of files) await writeFile(resolve(stage, name), bytes);
await Bun.write(resolve(stage, "resources.json"), JSON.stringify(entries));
