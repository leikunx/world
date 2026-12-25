import { createServer } from "vite";
import { preview } from "./preview";
import { options } from "./config";
const api = await preview(true);
const server = await createServer(options);
try {
  await server.listen();
  server.printUrls();
} catch (error) {
  await api.stop();
  await server.close();
  throw error;
}
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, async () => {
    await server.close();
    await api.stop();
  });
