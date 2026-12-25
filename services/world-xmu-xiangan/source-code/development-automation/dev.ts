import { watch } from "node:fs";
import { preview } from "./preview";
import { build } from "./build";
await build();
await preview();
for (const dir of ["source-code/frontend-web-ux", "models"])
  watch(dir, () => build().catch(console.error));
