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
    // The two Bun services run under separate users. Validate the login on
    // loopback, without opening the save database or sending a guest cookie.
    member: async (request, context) => {
      const value = new Bun.CookieMap(request.headers.get("cookie") ?? "").get("siming_member");
      if (!value || !/^[a-f0-9]{64}$/.test(value)) return;
      const port = options.production ? 3022 : Number(process.env.PORT ?? 3022);
      const res = await fetch("http://127.0.0.1:" + port + "/api/account/member", {
        headers: { cookie: "siming_member=" + value, "x-xmu-context": context },
        redirect: "error",
        signal: AbortSignal.timeout(2500),
      });
      if (res.status === 401) return;
      if (!res.ok) throw Error("Account lookup unavailable");
      const result = await res.json();
      return typeof result.owner === "string" ? result.owner : undefined;
    },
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
