import { serveDevelopment } from "@libraries/development-automation/dev-server";
import { createServer } from "vite";
import { preview } from "./preview";
import { options } from "./config";
const api = await preview(true);
const startWeb = () => createServer(options);
await serveDevelopment(startWeb, () => api.stop());
