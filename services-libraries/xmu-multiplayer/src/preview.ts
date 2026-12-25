import { startHub, type CampusId } from "./social-hub";
import { resolve } from "node:path";

// Same-origin listener for Vite and static previews. Production uses the
// existing Nginx virtual hosts and one isolated, quota-limited companion.
export function previewCampus(
  id: Exclude<CampusId, "siming">,
  options: {
    port: number;
    data: string;
    fetch(request: Request): Promise<Response>;
    maxBody?: number;
    hostname?: string;
  },
) {
  const hub = startHub({
    directory: resolve(options.data, "multiplayer"),
    campus: id,
    port: options.port,
    local: {
      fetch: options.fetch,
      hostname: options.hostname ?? process.env.HOST,
      maxBody: options.maxBody ?? 8192,
    },
  });
  console.log("world-xmu-" + id, hub.server.url.href);
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, hub.stop);
  return hub;
}
