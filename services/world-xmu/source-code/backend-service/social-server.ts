import { captureVersion } from "./version";
import { resolve } from "node:path";
import { Guest } from "./social-presence";
import { Campus } from "./social-room";
import { guestCPU, type ClockSample } from "./social-pressure";
import { livePath, type Person } from "./social-protocol";
import { socialStore } from "./social-store";

const cookieName = "siming_traveler";
export function startCampus(options: {
  directory: string;
  port: number;
  origin?: string;
  commitId?: string;
  sample?: () => ClockSample;
}) {
  const store = socialStore(options.directory);
  const campus = new Campus(store);
  const sample = options.sample ?? (process.platform === "linux" ? guestCPU : undefined);
  const production = !!options.origin;
  let frames: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  const tick = () => {
    if (closed) return;
    try {
      campus.tick(Date.now());
    } catch {
      console.error("Campus update unavailable");
    }
    frames = campus.active.size ? setTimeout(tick, 1000 / (campus.hz || 1)) : undefined;
  };
  const measure = () => {
    const prev = campus.hz;
    if (sample) campus.guard.sample(sample());
    if (prev !== campus.hz && campus.active.size) {
      clearTimeout(frames);
      tick();
    }
  };
  measure();
  const monitor = sample ? setInterval(measure, 1000) : undefined;
  const server = Bun.serve<{ me: Person; guest?: Guest }>({
    port: options.port,
    hostname: "127.0.0.1",
    maxRequestBodySize: 512,
    fetch(req, srv) {
      const path = new URL(req.url).pathname;
      const headers = new Headers({ "Cache-Control": "no-store" });
      const reply = (body: object, status = 200) => Response.json(body, { headers, status });
      if (path === livePath + "health" && req.method === "GET")
        return reply({
          service: "world-xmu-social",
          status: "ok",
          hz: campus.hz,
          commitId: options.commitId ?? "local",
        });
      const origin = options.origin ?? "http://" + req.headers.get("host");
      if (req.headers.get("origin") !== origin) return reply({ error: "origin" }, 403);
      if (!campus.guard.admit || campus.active.size >= 600) {
        // Admission resumes at 2 Hz. Each recovery step takes eight quiet
        // seconds. A room at capacity has no predictable recovery time.
        const delay = campus.active.size >= 600 ? 30 : campus.hz === 0 ? 16 : 8;
        headers.set("Retry-After", String(delay));
        return reply({ error: "busy" }, 503);
      }
      const cookie =
        new Bun.CookieMap(req.headers.get("cookie") ?? "").get(cookieName) ?? undefined;
      if (path === livePath + "session" && req.method === "POST") {
        const { me, key } = store.session(cookie);
        if (key)
          headers.set(
            "Set-Cookie",
            cookieName +
              "=" +
              key +
              "; Path=" +
              livePath +
              "; Max-Age=31536000; HttpOnly; SameSite=Strict" +
              (production ? "; Secure" : ""),
          );
        return reply(me);
      }
      if (path === livePath + "live" && req.method === "GET") {
        const me = store.identify(cookie);
        if (!me) return reply({ error: "session" }, 401);
        if (srv.upgrade(req, { data: { me } })) return;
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
        const g = (ws.data.guest = new Guest(
          ws.data.me,
          (frame) => {
            if (ws.readyState !== 1) return false;
            if (ws.getBufferedAmount() > 32768) {
              ws.close(4013, "Slow connection");
              return false;
            }
            return ws.sendText(frame) !== 0;
          },
          (code, reason) => ws.close(code, reason),
        ));
        try {
          campus.arrive(g, Date.now());
          if (!frames) tick();
        } catch {
          ws.close(1011, "Unavailable");
        }
      },
      message(ws, body) {
        if (!ws.data.guest || typeof body !== "string") return;
        try {
          campus.message(ws.data.guest, body, Date.now());
        } catch {
          ws.data.guest.note("在线记录暂不可用，漫游不受影响");
        }
      },
      close(ws) {
        if (ws.data.guest) campus.leave(ws.data.guest);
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
      closed = true;
      clearTimeout(frames);
      clearInterval(monitor);
      await server.stop(true);
      store.close();
    },
  };
}

if (import.meta.main) {
  process.title = "world-xmu-social";
  const version = await captureVersion();
  const app = startCampus({
    commitId: String(version.commitId),
    port: Number(process.env.PORT ?? 3037),
    directory:
      process.env.WORLD_XMU_DATA_DIRECTORY ?? resolve(import.meta.dir, "../../not-code/runtime"),
    origin: process.env.NODE_ENV === "production" ? "https://world-xmu.leikunx.com" : undefined,
  });
  console.log("Siming campus listening on " + app.server.url);
  for (const signal of ["SIGTERM", "SIGINT"] as const) process.once(signal, app.stop);
}
