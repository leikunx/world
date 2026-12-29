import { createHash, randomBytes } from "node:crypto";
import type { Database } from "bun:sqlite";
import { isSaveData, type SaveData } from "./save";

export interface Passport {
  marks: { site: string; at: number; together: boolean; name?: string }[];
  title: string;
  color: number;
  paddle?: "kayak" | "sup";
}
export interface Progress {
  nickname: string;
  state: SaveData;
  passport: Passport;
}
export interface Account extends Progress {
  username: string;
  scope: string;
  // A non-secret per-login tag for detecting a different tab changing accounts.
  // Authentication always uses the independently generated HttpOnly cookie.
  context: string;
  revision: number;
  updated: number;
}
type Login = { owner: string; secret: string };
type Session = { owner: string; context: string };
type Stored = { username: string; data: string; revision: number; updated: number };
const cookieName = "siming_member";
const lifetime = 30 * 86400;
const limit = 96 * 1024;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const passwordOptions = { algorithm: "argon2id", memoryCost: 19456, timeCost: 2 } as const;

function object(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}
function only(x: object, keys: string) {
  const allowed = keys.split(" ");
  return Object.keys(x).every((k) => allowed.includes(k));
}
function nickname(x: unknown): x is string {
  return typeof x === "string" && /^[\p{L}\p{N}·_ -]{1,14}$/u.test(x) && /[\p{L}\p{N}]/u.test(x);
}
function passport(x: unknown): x is Passport {
  if (
    !object(x) ||
    !only(x, "marks title color paddle") ||
    !Array.isArray(x.marks) ||
    x.marks.length > 900 ||
    typeof x.title !== "string" ||
    x.title.length > 32 ||
    typeof x.color !== "number" ||
    ![0, 1, 2, 3].includes(x.color) ||
    (x.paddle !== undefined && x.paddle !== "kayak" && x.paddle !== "sup")
  )
    return false;
  const seen = new Set<string>();
  for (const m of x.marks) {
    if (
      !object(m) ||
      !only(m, "site at together name") ||
      typeof m.site !== "string" ||
      !/^[-_a-zA-Z0-9:]{1,80}$/.test(m.site) ||
      seen.has(m.site) ||
      typeof m.at !== "number" ||
      !Number.isFinite(m.at) ||
      m.at < 0 ||
      m.at > 8e15 ||
      typeof m.together !== "boolean" ||
      (m.name !== undefined && !nickname(m.name))
    )
      return false;
    seen.add(m.site);
  }
  return true;
}
// Account data is just private game progress. Imported stamps never grant
// a public leaderboard entry. Images, chat and online flags stay off this API.
function progress(x: Record<string, unknown>): Progress | undefined {
  const { state, passport: book } = x;
  if (!nickname(x.nickname) || !isSaveData(state) || !passport(book)) return;
  if (
    !only(
      state,
      "version player car carModel driving boating biking resumeWing rooftop walkLevel styles experiences character mechSkin outfit daylight afterglow fallSpeed canopyProgress launchTarget approachPoint onOverpass bridgeId flightY takeoff firstPerson roomView hoodView view pitch visited furongTunnelCrossed",
    ) ||
    !only(state.player, "x z yaw") ||
    !only(state.car, "x z yaw") ||
    (state.takeoff !== undefined && (!object(state.takeoff) || !only(state.takeoff, "x z yaw"))) ||
    (state.approachPoint !== undefined && !only(state.approachPoint, "x z"))
  )
    return;
  return { state, nickname: x.nickname, passport: book };
}

async function read(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if ((size += value.byteLength) > limit) {
        void reader.cancel().catch(() => {});
        throw new RangeError();
      }
      chunks.push(value);
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
  } finally {
    reader.releaseLock();
  }
}

export function accounts(db: Database) {
  db.run(`
    CREATE TABLE IF NOT EXISTS members(
      owner TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, secret TEXT NOT NULL,
      data TEXT NOT NULL, revision INTEGER NOT NULL, updated INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS member_sessions(
      digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES members(owner),
      context TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS member_expiry ON member_sessions(expires);
    CREATE TABLE IF NOT EXISTS member_turns(
      owner TEXT PRIMARY KEY REFERENCES members(owner), context TEXT NOT NULL,
      turn INTEGER NOT NULL);
  `);
  const credential = db.query<Login, [string]>("SELECT owner,secret FROM members WHERE username=?");
  const find = db.query<Session, [string, number]>(
    "SELECT owner,context FROM member_sessions WHERE digest=? AND expires>?",
  );
  const record = db.query<Stored, [string]>(
    "SELECT username,data,revision,updated FROM members WHERE owner=?",
  );
  const add = db.query("INSERT OR IGNORE INTO members VALUES(?,?,?,?,1,?)");
  const issue = db.query("INSERT INTO member_sessions VALUES(?,?,?,?)");
  const clear = db.query("DELETE FROM member_sessions WHERE digest=?");
  const prune = db.query("DELETE FROM member_sessions WHERE expires<=?");
  // The turn belongs to the foreground game, not to a browser login.
  // Two tabs may share one login cookie and exactly the same save revision.
  const enter = db.query<{ turn: number }, [string, string]>(`
    INSERT INTO member_turns VALUES(?,?,1) ON CONFLICT(owner) DO UPDATE
    SET context=excluded.context,turn=member_turns.turn+1 RETURNING turn`);
  const writer = db.query<{ turn: number }, [string, string]>(
    "SELECT turn FROM member_turns WHERE owner=? AND context=?",
  );
  const version = db.query<{ revision: number; updated: number }, [string]>(
    "SELECT revision,updated FROM members WHERE owner=?",
  );
  const update = db.query(
    "UPDATE members SET data=?,revision=revision+1,updated=? WHERE owner=? AND revision=? AND data<>? AND EXISTS(SELECT 1 FROM member_turns WHERE owner=members.owner AND context=? AND turn=?)",
  );
  const attempts = new Map<string, { end: number; number: number }>();
  let hashing = 0;
  function limited(key: string, max: number) {
    const now = Date.now();
    const item = attempts.get(key);
    if (item && item.end > now) return ++item.number > max;
    if (attempts.size >= 4096) {
      for (const [id, bucket] of attempts) if (bucket.end <= now) attempts.delete(id);
      if (attempts.size >= 4096) return true;
    }
    attempts.set(key, { end: now + 60_000, number: 1 });
    return false;
  }
  function view({ owner, context }: Session): Account {
    const { data, ...rest } = record.get(owner)!;
    return { ...JSON.parse(data), ...rest, context, scope: digest(owner).slice(0, 32) };
  }

  return async (request: Request) => {
    const url = new URL(request.url);
    const path = url.pathname.slice("/api/account".length);
    const remote = url.hostname === "world-xmu.leikunx.com";
    const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    const headers = new Headers({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    });
    const reply = (data: object, status = 200) => Response.json(data, { status, headers });
    const fail = (error: string, status = 400) => reply({ error }, status);
    const loginRequired = () => fail("请重新登录，当前进度未覆盖云端。", 401);
    const changed = () => fail("登录状态已改变，请刷新后再试。", 409);
    const setCookie = (token: string) =>
      headers.set(
        "Set-Cookie",
        cookieName +
          "=" +
          token +
          "; Path=/api/; Max-Age=" +
          (token ? lifetime : 0) +
          "; HttpOnly; SameSite=Strict" +
          (remote || url.protocol === "https:" ? "; Secure" : ""),
      );
    const get = request.method === "GET";
    if (
      (!remote && !local) ||
      (site && site !== "same-origin") ||
      ((!get || origin) && origin !== (remote ? "https://world-xmu.leikunx.com" : url.origin))
    )
      return fail("此请求来自其他网站。", 403);
    const token = new Bun.CookieMap(request.headers.get("cookie") ?? "").get(cookieName);
    const hash = token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : "";
    const session = () => (hash ? find.get(hash, Date.now()) : null);
    if (get && path === "") {
      const member = session();
      return member ? reply(view(member)) : loginRequired();
    }
    // Only the local multiplayer companion needs the opaque account reference.
    if (get && path === "/member" && local && !site && !origin) {
      const member = session();
      return member && request.headers.get("x-xmu-context") === member.context
        ? reply({ owner: member.owner })
        : loginRequired();
    }
    if (!["/login", "/register", "/play", "/save", "/logout"].includes(path))
      return fail("没有此操作。", 404);
    if (request.method !== "POST") return fail("请求方式错误。", 405);
    if (
      request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
      "application/json"
    )
      return fail("需要 JSON 数据。", 415);
    if (Number(request.headers.get("content-length")) > limit) return fail("存档过大。", 413);
    let body: unknown;
    try {
      body = await read(request);
    } catch (error) {
      return error instanceof RangeError ? fail("存档过大。", 413) : fail("数据格式错误。");
    }
    if (!object(body)) return fail("数据格式错误。");
    if (path === "/login" || path === "/register") {
      const create = path === "/register";
      if (!only(body, create ? "username password state nickname passport" : "username password"))
        return fail("账号资料有误。");
      const username =
        typeof body.username === "string"
          ? body.username.normalize("NFKC").trim().toLowerCase()
          : "";
      const password = body.password;
      if (!/^[\p{L}\p{N}_-]{3,24}$/u.test(username))
        return fail("账号需 3–24 个汉字、字母、数字、下划线或短横线。");
      if (
        typeof password !== "string" ||
        [...password].length < 10 ||
        [...password].length > 128 ||
        !password.trim()
      )
        return fail("密码需要 10–128 个字符。");
      const first = create ? progress(body) : undefined;
      if (create && !first) return fail("当前进度无法导入，游客存档已保留。");
      const address = remote ? request.headers.get("x-real-ip") : "local";
      if (hashing >= 2 || limited("ip:" + address, 24) || limited("name:" + username, 10))
        return fail("操作较频繁，请稍后重试。", 429);
      const prior = credential.get(username);
      const owner = prior?.owner ?? crypto.randomUUID();
      let secret = "";
      hashing++;
      try {
        if (create || !prior) secret = await Bun.password.hash(password, passwordOptions);
        else if (!(await Bun.password.verify(password, prior.secret)))
          return fail("账号或密码不正确。", 401);
        if (!create && !prior) return fail("账号或密码不正确。", 401);
      } finally {
        hashing--;
      }
      if (request.signal.aborted) return fail("操作已取消。", 409);
      const access = randomBytes(32).toString("hex");
      const context = crypto.randomUUID();
      const now = Date.now();
      const result = db.transaction(() => {
        if (create && !add.run(owner, username, secret, JSON.stringify(first), now).changes)
          return undefined;
        // A restored browser can still have its HttpOnly cookie after local
        // site data was cleared. Rotate only after successful authentication.
        if (hash) clear.run(hash);
        prune.run(now);
        issue.run(digest(access), owner, context, now + lifetime * 1000);
        return view({ owner, context });
      })();
      if (!result) return fail("这个账号已注册，请登录或换个账号。", 409);
      setCookie(access);
      return reply(result, create ? 201 : 200);
    }

    const member = session();
    if (!member) return loginRequired();
    if (member.context !== body.context) return changed();
    if (path === "/logout") {
      clear.run(hash);
      setCookie("");
      return reply({ signedOut: true });
    }
    if (path === "/play") {
      if (
        !only(body, "context revision") ||
        (body.revision !== undefined &&
          (!Number.isSafeInteger(body.revision) || Number(body.revision) < 1))
      )
        return fail("进度版本无效。");
      if (request.signal.aborted) return fail("已取消进入。", 409);
      // Claim and read in one transaction. No calls to a previous page, no
      // movement uploads and no change to the user's save revision on entry.
      return reply(
        db.transaction(() => {
          const { turn } = enter.get(member.owner, member.context)!;
          const latest = version.get(member.owner)!;
          return {
            turn,
            ...latest,
            ...(body.revision === latest.revision ? {} : { account: view(member) }),
          };
        })(),
      );
    }
    const { revision, turn } = body;
    const next = progress(body);
    if (
      !only(body, "context turn revision state nickname passport") ||
      !next ||
      typeof revision !== "number" ||
      !Number.isSafeInteger(revision) ||
      revision < 1
    )
      return fail("进度格式有误，原存档保持不变。");
    const displaced = () => fail("本页已暂停，切回时会读取最新进度。", 409);
    if (typeof turn !== "number" || !Number.isSafeInteger(turn) || turn < 1) return displaced();
    const updated = Date.now();
    const json = JSON.stringify(next);
    if (!update.run(json, updated, member.owner, revision, json, member.context, turn).changes) {
      if (writer.get(member.owner, member.context)?.turn !== turn) return displaced();
      const current = record.get(member.owner)!;
      // A page can be closed after the write but before its acknowledgement.
      if (current.data === json)
        return reply({ revision: current.revision, updated: current.updated });
      return reply(
        { error: "另一台设备有较新进度。", revision: current.revision, updated: current.updated },
        409,
      );
    }
    return reply({ revision: revision + 1, updated });
  };
}
