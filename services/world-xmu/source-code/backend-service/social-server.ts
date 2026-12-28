import { captureVersion } from "./version";
import { resolve } from "node:path";
import { startHub, type HubOptions, type StampSites } from "./social-hub";
import { byKey, metres, stampRange } from "./social-sites";
import { table } from "./social-table";
import { isCharacter } from "./characters";

const footOnly = new Set(table.footOnly);

export const simingSites: StampSites = {
  name: (key) => byKey.get(key)?.name,
  near(key, point) {
    if (footOnly.has(key) && point.mode !== "foot") return false;
    const site = byKey.get(key);
    return !!site && metres(site, point) <= stampRange + 3;
  },
};
export function startCampus(options: HubOptions) {
  return startHub({
    ...options,
    sites: { siming: simingSites },
    simingCharacter: (id, skin) =>
      id !== "lanyu" && id !== "changfeng" && isCharacter(id) && (id !== "ironman" || skin < 2),
  });
}

if (import.meta.main) {
  process.title = "world-xmu-social";
  const version = await captureVersion();
  const app = startCampus({
    commitId: String(version.commitId),
    port: Number(process.env.PORT ?? 3037),
    directory:
      process.env.WORLD_XMU_DATA_DIRECTORY ?? resolve(import.meta.dir, "../../not-code/runtime"),
    production: process.env.NODE_ENV === "production",
  });
  console.log("Siming campus listening on " + app.server.url);
  for (const signal of ["SIGTERM", "SIGINT"] as const) process.once(signal, app.stop);
}
