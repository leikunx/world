import { issueApi, type IssueStore } from "./issues";
import { isSaveData } from "./save";
import type { openSaves } from "./store";

type Store = ReturnType<typeof openSaves>;
const profileCookie = "xmu_drive_profile";

type TennisSide = -1 | 1;
type TennisStroke = {
  point: number;
  index: number;
  side: TennisSide;
  aim: "left" | "center" | "right";
  at: number;
};
type TennisEntry = { seq: number; stroke: TennisStroke };
type TennisPlayer = {
  token: string;
  side: TennisSide;
  leaseUntil: number;
  pair?: TennisPair;
  wake?: () => void;
};
type TennisPair = {
  id: string;
  players: [TennisPlayer, TennisPlayer];
  expires: number;
  cursor: number;
  history: TennisEntry[];
};

const tennisBodyLimit = 1024;
const tennisLeaseMs = 20_000;
const tennisWaitMs = 120_000;
const tennisPairMs = 30 * 60_000;
const tennisPollMs = 4000;
const tennisPlayerLimit = 128;
const tennisClosedLimit = 512;
const tennisHistoryLimit = 128;
const tennisUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function isTennisToken(value: unknown): value is string {
  return typeof value === "string" && tennisUuid.test(value);
}

function hasFields<T extends string>(value: unknown, ...fields: T[]): value is Record<T, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === fields.length &&
    fields.every((key) => Object.hasOwn(value, key))
  );
}

function isNonnegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

// The western bank's north court next to the central aisle, as modeled
// in dongyuan-court.ts. Coordinates are used only to admit the invitation.
const dongyuanCos = Math.cos(0.183);
const dongyuanSin = Math.sin(0.183);
const dongyuanCenterX = -407.7 + 27.6 * dongyuanCos - 49 * dongyuanSin;
const dongyuanCenterZ = -178 - 27.6 * dongyuanSin - 49 * dongyuanCos;

function atDongyuanCourt(position: unknown) {
  if (!hasFields(position, "x", "z")) return false;
  const { x, z } = position;
  if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z))
    return false;
  const dx = x - dongyuanCenterX;
  const dz = z - dongyuanCenterZ;
  const u = dx * dongyuanCos - dz * dongyuanSin;
  const v = dx * dongyuanSin + dz * dongyuanCos;
  return (Math.abs(u) <= 5.485 + 1.6 && Math.abs(v) <= 11.885 + 2.4) || Math.hypot(u - 7.9, v) <= 2;
}

function tennisStroke(value: unknown): TennisStroke | undefined {
  if (!hasFields(value, "point", "index", "side", "aim", "at")) return;
  const { point, index, side, aim, at } = value;
  if (
    !isNonnegativeInteger(point) ||
    !isNonnegativeInteger(index) ||
    (side !== -1 && side !== 1) ||
    (aim !== "left" && aim !== "center" && aim !== "right") ||
    !isNonnegativeInteger(at) ||
    (index === 0 ? at !== 0 : at === 0 || at > 4000)
  )
    return;
  return { point, index, side, aim, at };
}

function nextTennisStroke(previous: TennisStroke | undefined, stroke: TennisStroke) {
  if (stroke.index === 0) {
    const nextPoint = previous ? previous.point + 1 : 0;
    return stroke.point === nextPoint && stroke.side === (nextPoint % 2 === 0 ? -1 : 1);
  }
  return (
    previous !== undefined &&
    stroke.point === previous.point &&
    stroke.index === previous.index + 1 &&
    stroke.side === -previous.side
  );
}

function tennisOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (!origin || (site && site !== "same-origin" && site !== "none")) return false;
  const target = new URL(request.url);
  // Nginx forwards the public Host to Bun over HTTP.
  if (target.hostname === "world-xmu.leikunx.com")
    return origin === "https://world-xmu.leikunx.com";
  return origin === target.origin && ["127.0.0.1", "localhost", "[::1]"].includes(target.hostname);
}

async function tennisJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const buffer = new Uint8Array(tennisBodyLimit);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.byteLength > buffer.byteLength) {
        void reader.cancel().catch(() => {});
        throw new RangeError("Tennis request too large");
      }
      buffer.set(value, length);
      length += value.byteLength;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, length)));
  } finally {
    reader.releaseLock();
  }
}

function tennisReply(data: unknown, status = 200, allow?: string) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (allow) headers.set("Allow", allow);
  return Response.json(data, { status, headers });
}

function createTennisApi() {
  const players = new Map<string, TennisPlayer>();
  const closed = new Map<string, number>();
  let waiting: { player: TennisPlayer; expires: number } | undefined;

  function rememberClosed(token: string, now: number) {
    if (closed.has(token)) return;
    closed.set(token, now + tennisWaitMs);
    if (closed.size > tennisClosedLimit) {
      const oldest = closed.keys().next().value;
      if (oldest !== undefined) closed.delete(oldest);
    }
  }

  function close(player: TennisPlayer, now: number) {
    if (waiting?.player === player) waiting = undefined;
    for (const member of player.pair?.players ?? [player]) {
      players.delete(member.token);
      rememberClosed(member.token, now);
      member.wake?.();
    }
  }

  function expire(now: number) {
    for (const [token, until] of closed) {
      if (until > now) break;
      closed.delete(token);
    }
    if (waiting && waiting.expires <= now) close(waiting.player, now);
    for (const player of players.values()) {
      if (player.leaseUntil <= now || (player.pair && player.pair.expires <= now))
        close(player, now);
    }
  }

  function snapshot(token: string, since: number) {
    const player = players.get(token);
    if (!player) return tennisReply({ status: "closed", cursor: 0, strokes: [] });
    const pair = player.pair;
    if (!pair) return tennisReply({ status: "waiting", cursor: 0, strokes: [] });
    const first = pair.history[0];
    // Cursor 1 represents the match. The first stroke is sequence 2.
    if (first && Math.max(since, 1) < first.seq - 1)
      return tennisReply({ error: "Tennis stroke history expired" }, 409);
    const strokes = pair.history.filter(
      ({ seq, stroke }) => seq > since && stroke.side !== player.side,
    );
    return tennisReply({
      status: "paired",
      id: pair.id,
      side: player.side,
      cursor: pair.cursor,
      strokes,
    });
  }

  function poll(player: TennisPlayer, signal: AbortSignal): Promise<void> {
    if (signal.aborted) return Promise.resolve();
    return new Promise((resolve) => {
      const wake = () => {
        clearTimeout(timer);
        signal.removeEventListener("abort", wake);
        player.wake = undefined;
        resolve();
      };
      const timer = setTimeout(wake, tennisPollMs);
      player.wake = wake;
      signal.addEventListener("abort", wake, { once: true });
    });
  }

  return async (request: Request) => {
    if (request.method !== "POST") return tennisReply({ error: "Use POST" }, 405, "POST");
    if (!tennisOrigin(request)) return tennisReply({ error: "Expected same-origin request" }, 403);
    if (
      request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
      "application/json"
    )
      return tennisReply({ error: "Expected JSON" }, 415);
    if (Number(request.headers.get("content-length")) > tennisBodyLimit)
      return tennisReply({ error: "Tennis request too large" }, 413);
    let body: unknown;
    try {
      body = await tennisJson(request);
    } catch (error) {
      return error instanceof RangeError
        ? tennisReply({ error: "Tennis request too large" }, 413)
        : tennisReply({ error: "Invalid JSON" }, 400);
    }
    if (
      !body ||
      typeof body !== "object" ||
      !("action" in body) ||
      !("token" in body) ||
      !isTennisToken(body.token)
    )
      return tennisReply({ error: "Invalid tennis request" }, 400);
    const { action, token } = body;
    const now = Date.now();
    expire(now);
    const player = players.get(token);

    if (action === "join" && hasFields(body, "action", "token", "consent", "position")) {
      if (body.consent !== true || !atDongyuanCourt(body.position))
        return tennisReply({ error: "Join at the court after agreeing to play" }, 400);
      if (closed.has(token) || player) return snapshot(token, 0);
      if (request.signal.aborted) return tennisReply({ error: "Tennis request cancelled" }, 409);
      if (players.size >= tennisPlayerLimit) return tennisReply({ error: "Tennis is busy" }, 503);
      const next: TennisPlayer = { token, side: waiting ? 1 : -1, leaseUntil: now + tennisLeaseMs };
      players.set(token, next);
      if (waiting) {
        const first = waiting.player;
        const pair: TennisPair = {
          id: crypto.randomUUID(),
          players: [first, next],
          expires: now + tennisPairMs,
          cursor: 1,
          history: [],
        };
        first.pair = next.pair = pair;
        waiting = undefined;
        first.wake?.();
      } else {
        waiting = { player: next, expires: now + tennisWaitMs };
      }
      return snapshot(token, 0);
    }

    if (
      action === "poll" &&
      hasFields(body, "action", "token", "since") &&
      isNonnegativeInteger(body.since)
    ) {
      const since = body.since;
      if (!player) return snapshot(token, since);
      const cursor = player.pair?.cursor ?? 0;
      if (since > cursor) return tennisReply({ error: "Invalid tennis cursor" }, 409);
      if (player.wake) return tennisReply({ error: "Tennis poll already pending" }, 409);
      player.leaseUntil = now + tennisLeaseMs;
      if (since === cursor) {
        await poll(player, request.signal);
        expire(Date.now());
      }
      return snapshot(token, since);
    }

    if (
      action === "stroke" &&
      hasFields(body, "action", "token", "id", "stroke") &&
      isTennisToken(body.id)
    ) {
      const stroke = tennisStroke(body.stroke);
      if (!stroke) return tennisReply({ error: "Invalid tennis stroke" }, 400);
      const pair = player?.pair;
      if (!player || !pair || pair.id !== body.id || stroke.side !== player.side)
        return tennisReply({ error: "Tennis pair or side changed" }, 409);
      const previous = pair.history.find(
        (entry) => entry.stroke.point === stroke.point && entry.stroke.index === stroke.index,
      );
      if (previous) {
        const saved = previous.stroke;
        return saved.side === stroke.side && saved.aim === stroke.aim && saved.at === stroke.at
          ? tennisReply({ status: "accepted" })
          : tennisReply({ error: "Tennis stroke already recorded" }, 409);
      }
      if (!nextTennisStroke(pair.history.at(-1)?.stroke, stroke))
        return tennisReply({ error: "Tennis stroke out of order" }, 409);
      pair.history.push({ seq: ++pair.cursor, stroke });
      if (pair.history.length > tennisHistoryLimit) pair.history.shift();
      for (const member of pair.players) member.wake?.();
      return tennisReply({ status: "accepted" });
    }

    if (action === "leave" && hasFields(body, "action", "token")) {
      if (player) close(player, now);
      else rememberClosed(token, now);
      return tennisReply({ status: "closed" });
    }
    return tennisReply({ error: "Invalid tennis request" }, 400);
  };
}

async function saves(request: Request, store: Store) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  const reply = (data: unknown, status = 200) => Response.json(data, { headers, status });
  const cookies = new Bun.CookieMap(request.headers.get("cookie") ?? "");
  const profile = cookies.get(profileCookie);
  const valid = profile && /^[0-9a-f-]{36}$/.test(profile) ? profile : null;
  if (request.method === "GET") {
    const id = valid ?? crypto.randomUUID();
    if (!valid) {
      const secure =
        process.env.NODE_ENV === "production" || new URL(request.url).protocol === "https:"
          ? "; Secure"
          : "";
      headers.set(
        "Set-Cookie",
        profileCookie +
          "=" +
          id +
          "; Path=/api; HttpOnly; SameSite=Strict; Max-Age=31536000" +
          secure,
      );
    }
    return reply(store.load(id));
  }
  if (request.method !== "PUT") return reply({ error: "Use GET or PUT" }, 405);
  if (!valid) return reply({ error: "Load your game before saving" }, 401);
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json")
    return reply({ error: "Expected JSON" }, 415);
  const raw = await request.text();
  if (Buffer.byteLength(raw) > 8192) return reply({ error: "Save too large" }, 413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply({ error: "Invalid game data" }, 400);
  }
  if (!body || !Number.isSafeInteger(body.revision) || body.revision < 0 || !isSaveData(body.state))
    return reply({ error: "Invalid game data" }, 400);
  if (!store.save(valid, body.revision, body.state))
    return reply({ error: "Newer game already saved" }, 409);
  return reply({ revision: body.revision + 1 });
}

// A single atomically replaced file keeps the expiry and the artwork together.
// Only the publisher can replace it. The API accepts no image, URL or file name.
async function playerGroup(method: string, file?: string) {
  const headers = new Headers({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  if (method !== "GET" && method !== "HEAD") {
    headers.set("Allow", "GET, HEAD");
    return new Response(null, { status: 405, headers });
  }
  const unavailable = () => new Response(null, { status: 204, headers });
  if (!file) return unavailable();
  try {
    const bytes = Buffer.from(await Bun.file(file).slice(0, 65537).arrayBuffer());
    const stamp = bytes.subarray(0, 14).toString("latin1");
    const png = bytes.subarray(14);
    const ttl = Number(stamp) - Date.now();
    if (
      !/^\d{13}\n$/.test(stamp) ||
      ttl <= 0 ||
      ttl > 7 * 86400000 ||
      bytes.length > 65536 ||
      png.length < 67 ||
      png.toString("hex", 0, 16) !== "89504e470d0a1a0a0000000d49484452" ||
      png.toString("hex", 24, 29) !== "0100000000" ||
      png.toString("hex", png.length - 12) !== "0000000049454e44ae426082"
    )
      return unavailable();
    const width = png.readUInt32BE(16);
    if (width < 256 || width > 1536 || png.readUInt32BE(20) !== width) return unavailable();
    headers.set("Content-Type", "image/png");
    headers.set("X-Group-Expires", stamp.trim());
    headers.set("X-Group-TTL", String(ttl));
    return new Response(method === "HEAD" ? null : png, { headers });
  } catch {
    // The community is optional, including on new installations.
    return unavailable();
  }
}

// The process listening on loopback handles API traffic only.
export function createApp(
  store: Store,
  version: unknown = null,
  issues?: IssueStore,
  groupFile?: string,
) {
  const tennis = createTennisApi();
  return async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (path === "/api/tennis") return tennis(request);
    if (path === "/api/player-group") return playerGroup(request.method, groupFile);
    if (
      issues &&
      (path === "/api/submit_issue" || path === "/api/issues" || path.startsWith("/api/issues/"))
    ) {
      try {
        return await issueApi(request, issues);
      } catch {
        return Response.json(
          { error: "暂时无法处理反馈，请稍后重试" },
          { status: 503, headers: { "cache-control": "no-store" } },
        );
      }
    }
    if (path === "/api/save") return saves(request, store);
    if (path === "/api/account" || path.startsWith("/api/account/")) {
      try {
        return await store.account(request);
      } catch {
        return Response.json(
          { error: "账号服务暂时不可用，请稍后重试。" },
          {
            status: 503,
            headers: { "Cache-Control": "no-store" },
          },
        );
      }
    }
    const headers = new Headers({ "Cache-Control": "no-store" });
    if (path !== "/api/health" && path !== "/api/version")
      return Response.json({ error: "Not found" }, { status: 404, headers });
    if (request.method !== "GET" && request.method !== "HEAD") {
      headers.set("Allow", "GET, HEAD");
      return Response.json({ error: "Use GET or HEAD" }, { status: 405, headers });
    }
    const data = path === "/api/version" ? version : { service: "world-xmu", status: "ok" };
    headers.set("Content-Type", "application/json; charset=utf-8");
    return new Response(request.method === "HEAD" ? null : JSON.stringify(data), { headers });
  };
}
