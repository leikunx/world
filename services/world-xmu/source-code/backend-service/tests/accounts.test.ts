import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Game } from "../../frontend-web-ux/src/pages/home/game";
import { createApp } from "../app";
import { sites } from "../social-sites";
import { openSaves } from "../store";

const origin = "http://127.0.0.1:54641";
const credentials = () => ({ username: "海风_2026", password: crypto.randomUUID() });
function progress(nickname = "小白鹭") {
  return {
    nickname,
    state: new Game().snapshot(),
    passport: {
      marks: [{ site: "gate", at: 1000, together: false, name: nickname }],
      color: 0,
      title: "",
    },
  };
}
function backend(address = origin) {
  const dir = mkdtempSync(join(tmpdir(), "xmu-account-"));
  let store = openSaves(dir);
  let app = createApp(store);
  function device() {
    let cookie = "";
    return async (path = "", data?: unknown, headers?: Record<string, string>) => {
      const res = await app(
        new Request(address + "/api/account" + path, {
          method: data ? "POST" : "GET",
          headers: { origin: address, cookie, "content-type": "application/json", ...headers },
          body: JSON.stringify(data),
        }),
      );
      const issued = res.headers.get("set-cookie");
      if (issued) cookie = issued.split(";")[0]!;
      expect(res.headers.get("cache-control")).toBe("no-store");
      return { status: res.status, data: await res.json(), issued };
    };
  }
  return {
    device,
    reopen() {
      store.close();
      store = openSaves(dir);
      app = createApp(store);
    },
    close() {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test("游客注册后可跨设备续玩，进度有版本保护，退出只结束本设备的登录", async () => {
  const api = backend();
  const a = api.device(),
    b = api.device();
  try {
    const login = credentials(),
      snapshot = progress();
    expect((await a()).status).toBe(401);
    const first = await a("/register", { ...login, ...snapshot });
    expect(first.status).toBe(201);
    expect(first.issued).toContain("HttpOnly");
    expect(first.issued).toContain("SameSite=Strict");
    expect(first.data).toMatchObject({ ...JSON.parse(JSON.stringify(snapshot)), revision: 1 });
    expect(JSON.stringify(first.data)).not.toContain(login.password);
    const context = first.data.context;
    const { turn } = (await a("/play", { context })).data;
    const next = { ...snapshot, state: { ...snapshot.state, carModel: "electric", outfit: 1 } };
    expect((await a("/save", { ...next, revision: 1, context, turn })).data.revision).toBe(2);
    api.reopen();
    const other = await b("/login", login);
    expect(other.status).toBe(200);
    expect(other.data.context).not.toBe(context);
    expect(other.data).toMatchObject({ ...JSON.parse(JSON.stringify(next)), revision: 2 });
    const otherTurn = (await b("/play", { context: other.data.context })).data.turn;
    const moving = {
      ...next,
      nickname: "鹭岛同学",
      revision: 2,
      context: other.data.context,
      turn: otherTurn,
    };
    expect((await b("/save", moving)).data.revision).toBe(3);
    expect((await a("/save", { ...snapshot, revision: 2, context, turn })).status).toBe(409);
    expect((await a()).data.nickname).toBe("鹭岛同学");
    expect((await a("/logout", { context })).status).toBe(200);
    expect((await a()).status).toBe(401);
    expect((await b()).data.revision).toBe(3);
  } finally {
    api.close();
  }
});

test("完整个人护照跨设备读取，关闭页面后可安全重试同一份保存", async () => {
  const api = backend("https://world-xmu.leikunx.com");
  const a = api.device(),
    b = api.device();
  try {
    const login = credentials();
    const snapshot = progress("鹭".repeat(14));
    snapshot.passport.marks = sites.map(({ key: site }) => ({
      site,
      at: Date.now(),
      together: false,
      name: snapshot.nickname,
    }));
    const registration = { ...login, ...snapshot };
    const size = new TextEncoder().encode(JSON.stringify(registration)).length;
    expect(size).toBeGreaterThan(8192);
    expect(size).toBeLessThan(96 * 1024);
    const first = await a("/register", registration);
    expect(first.status).toBe(201);
    expect(first.issued).toContain("Secure");
    expect((await a("/member")).status).toBe(404);
    const { turn } = (await a("/play", { context: first.data.context })).data;
    const save = {
      ...snapshot,
      nickname: "换昵称后",
      revision: 1,
      context: first.data.context,
      turn,
    };
    const result = await a("/save", save);
    expect(result.data.revision).toBe(2);
    expect((await a("/save", save)).data).toEqual(result.data);
    api.reopen();
    const loaded = await b("/login", login);
    expect(loaded.data.passport).toEqual(snapshot.passport);
    expect(loaded.data.nickname).toBe(save.nickname);
    expect(loaded.data.revision).toBe(2);
  } finally {
    api.close();
  }
});

test("同一设备重新登录后，旧页面停止写入且其他设备的账号仍然有效", async () => {
  const api = backend();
  const a = api.device(),
    b = api.device();
  try {
    const login = credentials(),
      snapshot = progress();
    const first = await a("/register", { ...login, ...snapshot });
    const other = await b("/login", login);
    const again = await a("/login", login);
    expect(again.status).toBe(200);
    expect(again.data.scope).toBe(first.data.scope);
    expect(again.data.context).not.toBe(first.data.context);
    expect(
      (await a("/save", { ...snapshot, revision: 1, context: first.data.context })).status,
    ).toBe(409);
    expect((await b()).data.context).toBe(other.data.context);
    expect((await a()).data.revision).toBe(1);
  } finally {
    api.close();
  }
});

test("昵称没有登录权限，重复注册、无效存档、跨标签页身份切换不写入其他账号", async () => {
  const api = backend();
  const a = api.device(),
    b = api.device();
  try {
    const login = credentials(),
      snapshot = progress();
    const registration = { ...login, ...snapshot };
    expect((await a("/register", { ...registration, state: null })).status).toBe(400);
    expect(
      (await a("/register", registration, { origin: "https://world-issues.leikunx.com" })).status,
    ).toBe(403);
    expect((await a("/register", { ...registration, password: "abc" })).status).toBe(400);
    const first = await a("/register", registration);
    expect(first.status).toBe(201);
    expect((await b("/register", registration)).status).toBe(409);
    expect((await b("/login", credentials())).status).toBe(401);
    expect((await b()).status).toBe(401);
    const save = { ...snapshot, context: first.data.context, revision: 1 };
    expect((await a("/save", { ...save, state: { ...save.state, visited: [-1] } })).status).toBe(
      400,
    );
    expect((await a("/save", { ...save, passport: { marks: ["oops"] } })).status).toBe(400);
    expect((await a("/save", { ...save, photos: ["private"] })).status).toBe(400);
    expect((await a("/save", { ...save, text: "a".repeat(200000) })).status).toBe(413);
    expect((await a()).data.revision).toBe(1);
    expect((await a("/logout", { context: save.context })).status).toBe(200);
    expect((await a("/register", { ...registration, username: "另一个账号" })).status).toBe(201);
    expect((await a("/save", save)).status).toBe(409);
    expect((await a("/logout", { context: save.context })).status).toBe(409);
    expect((await a()).data.revision).toBe(1);
  } finally {
    api.close();
  }
});

test("回到前台只取得当前保存权，不改进度；迟到的旧写入即使版本相同也不能覆盖", async () => {
  const api = backend();
  const a = api.device(),
    b = api.device();
  try {
    const login = credentials(),
      initial = progress();
    expect((await a("/play", { context: "" })).status).toBe(401);
    const { context, updated } = (await a("/register", { ...login, ...initial })).data;
    const cloud = await a();
    expect(cloud.data).not.toHaveProperty("turn");
    const play = async () => (await a("/play", { context })).data;
    const first = await play();
    const second = (await a("/play", { context, revision: 1 })).data;
    expect(second.turn).toBeGreaterThan(first.turn);
    expect(second).not.toHaveProperty("account");
    expect(second).toMatchObject({ revision: 1, updated });
    const write = (turn: number, nickname: string, revision = 1) =>
      a("/save", { ...initial, nickname, context, turn, revision });
    expect((await write(first.turn, "延迟旧页")).status).toBe(409);
    expect((await a()).data).toEqual(cloud.data);
    expect((await write(second.turn, initial.nickname)).data).toEqual({ revision: 1, updated });
    const change = await write(second.turn, "海边读书");
    expect(change.data.revision).toBe(2);
    expect((await write(second.turn, "海边读书", 2)).data).toEqual(change.data);
    const back = await play();
    expect(back.account.nickname).toBe("海边读书");
    expect((await write(second.turn, "迟来的关闭", 2)).status).toBe(409);
    expect((await write(back.turn, "重新出发", 2)).data.revision).toBe(3);
    const bLogin = (await b("/login", login)).data;
    const phone = (await b("/play", { context: bLogin.context, revision: 1 })).data;
    expect(phone.account.nickname).toBe("重新出发");
    expect((await write(back.turn, "旧设备", 3)).status).toBe(409);
    api.reopen();
    expect(
      (
        await b("/save", {
          ...initial,
          nickname: "手机到达",
          context: bLogin.context,
          turn: phone.turn,
          revision: 3,
        })
      ).data.revision,
    ).toBe(4);
    const recent = await play();
    expect(recent.account.nickname).toBe("手机到达");
    expect(recent.account.revision).toBe(4);
    expect((await write(recent.turn, "早期设备快照", 1)).status).toBe(409);
    expect((await a()).data.nickname).toBe("手机到达");
  } finally {
    api.close();
  }
});
