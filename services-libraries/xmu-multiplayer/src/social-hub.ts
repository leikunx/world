import { join } from "node:path";
import { Guest } from "./social-presence";
import { Campus, roomLimit } from "./social-room";
import { Guard, guestCPU, type ClockSample } from "./social-pressure";
import { cleanName, livePath, type Person } from "./social-protocol";
import { socialStore, type StampSites } from "./social-store";

export type { StampSites } from "./social-store";
export type CampusId = "siming" | "xiangan" | "zhangzhou" | "malaysia";
const hosts = new Map<string, CampusId>([
  ["world-xmu.leikunx.com", "siming"],
  ["world-xmu-xiangan.leikunx.com", "xiangan"],
  ["world-xmu-zhangzhou.leikunx.com", "zhangzhou"],
  ["world-xmu-malaysia.leikunx.com", "malaysia"],
] as const);
export type HubOptions = {
  directory: string;
  port: number;
  commitId?: string;
  sample?: () => ClockSample;
  sites?: Partial<Record<CampusId, StampSites>>;
  simingCharacter?: (id: string, skin: number) => boolean;
  member?: (request: Request, context: string) => Promise<string | undefined>;
  /** Production only admits the four named virtual hosts and matching Origins. */
  production?: boolean;
  /** A workstation preview serves exactly one campus on a loopback port. */
  campus?: CampusId;
  origin?: string;
  local?: {
    fetch(request: Request): Promise<Response>;
    maxBody: number;
    hostname?: string;
  };
};

export function startHub(options: HubOptions) {
  const multi = options.production === true;
  if (multi && (options.local || options.origin || options.campus))
    throw Error("Unexpected preview overrides");
  const home = options.campus ?? "siming";
  const guard = new Guard();
  const rooms = new Map<CampusId, Campus>();
  const population = () => {
    let total = 0;
    for (const room of rooms.values()) total += room.active.size;
    return total;
  };
  function roomFor(id: CampusId) {
    const current = rooms.get(id);
    if (current) return current;
    // Preserve the original database, cookies and player IDs in Siming.
    // Other rooms cannot see its people, positions, chat or passport.
    const directory = id === "siming" ? options.directory : join(options.directory, id);
    const room = new Campus(
      socialStore(directory, options.sites?.[id]),
      guard,
      population,
      id === "siming" ? options.simingCharacter : undefined,
      id === "siming",
    );
    rooms.set(id, room);
    return room;
  }
  const campus = roomFor(home);
  const sample = options.sample ?? (process.platform === "linux" ? guestCPU : undefined);
  const secure = multi || !!options.origin;
  // One timer and one CPU measurement serve the entire VM. Sleeping rooms
  // neither scan for neighbours nor schedule their own housekeeping loops.
  let frames: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  const tick = () => {
    if (closed) return;
    const now = Date.now();
    for (const room of rooms.values()) {
      if (!room.active.size) continue;
      try {
        room.tick(now);
      } catch {
        console.error("Campus update unavailable");
      }
    }
    frames = population() ? setTimeout(tick, 1000 / (campus.hz || 1)) : undefined;
  };
  const measure = () => {
    const prev = campus.hz;
    if (sample) guard.sample(sample());
    if (prev !== campus.hz && population()) {
      clearTimeout(frames);
      tick();
    }
  };
  measure();
  const monitor = sample ? setInterval(measure, 1000) : undefined;
  const server = Bun.serve<{
    me: Person;
    room: Campus;
    play: boolean;
    view: string | null;
    guest?: Guest;
  }>({
    port: options.port,
    hostname: options.local?.hostname ?? "127.0.0.1",
    maxRequestBodySize: options.local?.maxBody ?? 512,
    async fetch(req, srv) {
      const url = new URL(req.url);
      const path = url.pathname;
      if (options.local && !path.startsWith(livePath)) return options.local.fetch(req);
      const headers = new Headers({ "Cache-Control": "no-store" });
      const reply = (body: object, status = 200) => Response.json(body, { headers, status });
      const host = req.headers.get("host") ?? "";
      const id = multi ? hosts.get(host) : home;
      if (path === livePath + "health" && req.method === "GET") {
        // Allow the existing direct loopback health check from the receiver.
        if (!id && !/^127[.]0[.]0[.]1(:[0-9]+)?$/.test(host)) return reply({ error: "host" }, 403);
        return reply({
          service: "world-xmu-social",
          status: "ok",
          campus: id ?? home,
          hz: campus.hz,
          commitId: options.commitId ?? "local",
        });
      }
      // Never select a room using a client message, URL parameter or cookie.
      const origin = options.origin ?? (multi ? "https://" : "http://") + host;
      if (!id || req.headers.get("origin") !== origin) return reply({ error: "origin" }, 403);
      if (!guard.admit || population() >= roomLimit) {
        const delay = population() >= roomLimit ? 30 : campus.hz === 0 ? 16 : 8;
        headers.set("Retry-After", String(delay));
        return reply({ error: "busy" }, 503);
      }
      const cookieName = id + "_traveler";
      const cookie =
        new Bun.CookieMap(req.headers.get("cookie") ?? "").get(cookieName) ?? undefined;
      const context = new URL(req.url).searchParams.get("profile");
      let owner: string | undefined;
      if (context !== null) {
        if (id !== "siming" || !options.member || !/^[a-f0-9-]{36}$/.test(context))
          return reply({ error: "profile" }, 401);
        owner = await options.member(req, context);
        if (!owner) return reply({ error: "profile" }, 401);
      }
      if (path === livePath + "session" && req.method === "POST") {
        // Set the chosen name before the first presence update or stamp. Old
        // clients and the other campuses still use the bodyless handshake.
        let nickname: string | undefined;
        if (id === "siming" && req.headers.get("content-type") === "application/json") {
          const data = await req.json().catch(() => null);
          nickname = cleanName(data?.name);
          if (!nickname) return reply({ error: "nickname" }, 400);
        }
        const room = roomFor(id);
        const { me, key } = owner
          ? { me: room.db.member(owner), key: undefined }
          : room.db.session(cookie);
        // A second tab must not rename the player currently in the room.
        if (nickname && nickname !== me.name && !room.active.has(me.id)) {
          room.db.rename(me.id, nickname);
          me.name = nickname;
        }
        if (key)
          headers.set(
            "Set-Cookie",
            cookieName +
              "=" +
              key +
              "; Path=" +
              livePath +
              "; Max-Age=31536000; HttpOnly; SameSite=Strict" +
              (secure ? "; Secure" : ""),
          );
        if (req.headers.get("prefer") === "return=minimal") {
          headers.set("Preference-Applied", "return=minimal");
          // A local, non-authenticating sequence for this player's seat.
          // A newly confirmed foreground invalidates older, unfinished joins.
          if (id === "siming")
            headers.set("X-Campus-View", String(room.active.get(me.id)?.foreground ?? 0));
          return new Response(null, { status: 204, headers });
        }
        return reply(me);
      }
      if (path === livePath + "live" && req.method === "GET") {
        const room = roomFor(id);
        const me = owner ? room.db.member(owner) : room.db.identify(cookie);
        if (!me) return reply({ error: "session" }, 401);
        // A normal Siming login owns the player. Background retries are
        // allowed to reconnect only if the seat is still free.
        const play = id === "siming" && !url.searchParams.has("retry");
        const view = url.searchParams.get("view");
        if (srv.upgrade(req, { data: { me, room, play, view } })) return;
        return reply({ error: "upgrade" }, 426);
      }
      return reply({ error: "unknown" }, 404);
    },
    websocket: {
      idleTimeout: 65,
      sendPings: true,
      maxPayloadLength: 2048,
      perMessageDeflate: false,
      backpressureLimit: 65536,
      closeOnBackpressureLimit: true,
      open(ws) {
        const g = new Guest(
          ws.data.me,
          (frame) => {
            if (ws.readyState !== 1) return false;
            if (ws.getBufferedAmount() > 32768) {
              ws.close(4013, "Slow connection");
              return false;
            }
            return ws.sendText(frame) !== 0;
          },
          (code, reason) => {
            // Invalidate the old socket before its asynchronous close or last
            // input can affect the player now using a different connection.
            if (code === 4002) ws.data.guest = undefined;
            ws.close(code, reason);
          },
        );
        try {
          const { room, me, play, view } = ws.data;
          const previous = room.active.get(me.id);
          // Compare at open, after any intervening foreground confirmations.
          // Legacy clients do not send a view number.
          const fresh = !previous || view === null || view === String(previous.foreground);
          ws.data.guest = room.arrive(g, Date.now(), play && fresh);
          if (!frames) tick();
        } catch {
          ws.close(1011, "Unavailable");
        }
      },
      message(ws, body) {
        if (!ws.data.guest || typeof body !== "string") return;
        try {
          ws.data.room.message(ws.data.guest, body, Date.now());
        } catch {
          ws.data.guest.note("在线记录暂不可用，漫游不受影响");
        }
      },
      close(ws) {
        if (ws.data.guest) ws.data.room.leave(ws.data.guest);
      },
    },
    error() {
      return new Response("Temporarily unavailable", { status: 503 });
    },
  });
  return {
    campus,
    server,
    async stop() {
      if (closed) return;
      closed = true;
      clearTimeout(frames);
      clearInterval(monitor);
      await server.stop(true);
      for (const room of rooms.values()) room.db.close();
    },
  };
}
