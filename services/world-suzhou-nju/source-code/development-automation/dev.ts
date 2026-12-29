import { watch } from "node:fs";
import { dirname } from "node:path";
import { startBackend } from "../backend-service";
import { build } from "./build";
await build();
const server = await startBackend();
console.log(server.url.href);
const styles = dirname(Bun.resolveSync("@libraries/campus-ui/base.css", import.meta.dir));
for (const dir of ["source-code/frontend-web-ux", "models", styles])
  watch(dir, () => build().catch(console.error));
