import { createServer } from "vite";
import { startPreviewAPIs } from "./social-preview";
import { configFile } from "./config";

const server = await createServer({ configFile });
const stop = await startPreviewAPIs();
try {
  await server.listen();
  server.printUrls();
} catch (error) {
  await server.close();
  await stop();
  throw error;
}

for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, () => Promise.all([server.close(), stop()]));
