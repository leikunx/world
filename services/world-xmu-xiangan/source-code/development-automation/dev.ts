import { watch } from "node:fs";
import { dirname } from "node:path";
import { preview } from "./preview";
import { build } from "./build";
await build();
await preview();
const styles = dirname(Bun.resolveSync("@libraries/campus-ui/base.css", import.meta.dir));
for (const dir of ["source-code/frontend-web-ux", "models", styles])
  watch(dir, () => build().catch(console.error));
