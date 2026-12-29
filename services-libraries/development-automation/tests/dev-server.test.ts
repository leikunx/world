import { expect, test } from "bun:test";
import { serveDevelopment } from "../src/dev-server";

function fixture() {
  const log: string[] = [];
  const listeners = new Map<string, () => Promise<void>>();
  const signals = {
    once(signal: string, fn: () => Promise<void>) {
      listeners.set(signal, fn);
    },
  };
  const create = async () => ({
    async listen() {
      log.push("listen");
    },
    printUrls() {
      log.push("urls");
    },
    async waitForRequestsIdle() {
      log.push("idle");
    },
    async close() {
      log.push("web");
    },
  });
  return { log, listeners, signals, create };
}

test("creating the web server can fail after the API has started", async () => {
  const { log, signals, listeners } = fixture();
  const failure = Error("configuration");
  const start = serveDevelopment(
    async () => {
      throw failure;
    },
    () => {
      log.push("api");
      throw Error("api stop");
    },
    signals,
  );
  expect(await start.catch((error) => error)).toBe(failure);
  expect(log).toEqual(["api"]);
  expect(listeners.size).toBe(0);
});

test("startup cleanup tries both servers without replacing the original error", async () => {
  for (const step of ["listen", "printUrls"] as const) {
    const { log, signals, listeners, create } = fixture();
    const server = await create();
    server[step] = () => {
      throw undefined;
    };
    server.close = async () => {
      log.push("web");
      throw Error("web stop");
    };
    const start = serveDevelopment(
      async () => server,
      async () => {
        log.push("api");
        throw Error("api stop");
      },
      signals,
    );
    const result = await start.then(
      () => "resolved",
      (error: unknown) => error,
    );
    expect(result).toBeUndefined();
    expect(log).toEqual(step === "listen" ? ["api", "web"] : ["listen", "api", "web"]);
    expect(listeners.size).toBe(0);
  }
});

test("both exit signals share a single shutdown, including delayed failures", async () => {
  for (const failWeb of [true, false]) {
    const { log, signals, listeners, create } = fixture();
    const server = await create();
    const first = Error("web stop");
    const second = Error("api stop");
    const entered = Promise.withResolvers<void>();
    const gate = Promise.withResolvers<void>();
    server.close = async () => {
      log.push("web");
      entered.resolve();
      await gate.promise;
      if (failWeb) throw first;
    };
    await serveDevelopment(
      async () => server,
      () => {
        log.push("api");
        throw second;
      },
      signals,
    );
    expect(log).toEqual(["listen", "urls"]);
    const a = listeners.get("SIGTERM")!();
    await entered.promise;
    const b = listeners.get("SIGINT")!();
    expect(log).toEqual(["listen", "urls", "web"]);
    gate.resolve();
    for (const result of await Promise.allSettled([a, b])) {
      expect(result.status).toBe("rejected");
      if (result.status === "rejected") expect(result.reason).toBe(failWeb ? first : second);
    }
    expect(log).toEqual(["listen", "urls", "web", "api"]);
  }
});

test("a signal closes only the associated preview and its API", async () => {
  const a = fixture();
  const b = fixture();
  for (const { create, log, signals } of [a, b])
    await serveDevelopment(
      create,
      () => {
        log.push("api");
      },
      signals,
    );
  await a.listeners.get("SIGINT")!();
  expect(a.log).toEqual(["listen", "urls", "idle", "web", "api"]);
  expect(b.log).toEqual(["listen", "urls"]);
  await b.listeners.get("SIGTERM")!();
  expect(b.log).toEqual(["listen", "urls", "web", "api"]);
});

test("termination releases a pending import wait without closing twice", async () => {
  const { create, signals, log, listeners } = fixture();
  const server = await create();
  const imports = Promise.withResolvers<void>();
  const entered = Promise.withResolvers<void>();
  server.waitForRequestsIdle = async () => {
    log.push("idle");
    entered.resolve();
    await imports.promise;
  };
  await serveDevelopment(
    async () => server,
    () => {
      log.push("api");
    },
    signals,
  );
  const interrupt = listeners.get("SIGINT")!();
  await Promise.race([entered.promise, interrupt]);
  expect(log).toEqual(["listen", "urls", "idle"]);
  const terminate = listeners.get("SIGTERM")!();
  expect(terminate).toBe(interrupt);
  await Promise.all([interrupt, terminate]);
  imports.reject(Error("late import error"));
  expect(log).toEqual(["listen", "urls", "idle", "web", "api"]);
});

test("an import wait error still closes both servers and remains the first error", async () => {
  const { create, signals, log, listeners } = fixture();
  const server = await create();
  const failure = Error("imports");
  server.waitForRequestsIdle = async () => {
    throw failure;
  };
  await serveDevelopment(
    async () => server,
    () => {
      log.push("api");
      throw Error("later failure");
    },
    signals,
  );
  expect(await listeners.get("SIGINT")!().catch((error) => error)).toBe(failure);
  expect(log).toEqual(["listen", "urls", "web", "api"]);
});
