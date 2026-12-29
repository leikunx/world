import { rebuildOnChange } from "@libraries/development-automation/dev-server";
import { watch } from "node:fs";
import { startBackend } from "../backend-service";
import { build } from "./build";
await build();
const server = await startBackend();
console.log(server.url.href);
const changed = rebuildOnChange(build);
for (const dir of ["source-code/frontend-web-ux", "models"]) watch(dir, changed);
