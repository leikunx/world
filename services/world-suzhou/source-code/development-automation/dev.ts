import { serveDevelopment } from "@libraries/development-automation/dev-server";
import { createServer } from "vite";
import { startBackend } from "../backend-service";
import { options } from "./config";
const api = await startBackend(true);
const startWeb = () => createServer(options);
await serveDevelopment(startWeb, () => api.stop(true));
