import { expect, test } from "bun:test";
import { withTestPhone } from "@libraries/development-automation/ios-simulator";
import { openPreviews } from "./preview";

// Both services and the command executor are in memory, including their failures.
type Handler = Parameters<typeof openPreviews>[2];
const device = "00000000-0000-4000-8000-000000000001";
const failures = {
  serve: Error("start probe"),
  swift: Error("prepare Swift"),
  test: Error("assertion"),
  probe: Error("stop probe"),
  site: Error("stop site"),
  delete: Error("delete"),
};
type Fault = keyof typeof failures;

async function session(faults: Fault[], early = false) {
  const events: string[] = [];
  const handlers: Handler[] = [];
  const run = async (args: string[]) => {
    const action = args[0] === "xcodebuild" ? "test" : args[1]!;
    events.push(action);
    if (action === "test" && faults.includes("test")) throw failures.test;
    if (action === "delete" && faults.includes("delete")) throw failures.delete;
    return action === "create" ? device : "";
  };
  const serve = (handle: Handler) => {
    const id = handlers.length;
    events.push("serve " + id);
    if (id && faults.includes("serve")) throw failures.serve;
    handlers.push(handle);
    return {
      url: new URL("http://127.0.0.1:" + (4000 + id)),
      stop(force: boolean) {
        events.push("stop " + id + " " + force);
        if (id && faults.includes("probe")) throw failures.probe;
        if (!id && faults.includes("site")) return Promise.reject(failures.site);
      },
    };
  };
  const failed = await withTestPhone(run, async ({ boot, test, onCleanup }) => {
    openPreviews(onCleanup, serve, () => new Response("campus"));
    if (early) return;
    if (faults.includes("swift")) throw failures.swift;
    await boot("test", "runtime");
    await test("CampusUITests");
  }).then(
    () => null,
    (error: unknown) => error,
  );
  return { events, handlers, failed };
}

const started = ["serve 0", "serve 1"];
const stopped = ["stop 1 true", "stop 0 true"];

test("a failed second serve stops only the first server and preserves the startup error", async () => {
  for (const extra of [[], ["site"]] as const) {
    const result = await session(["serve", ...extra]);
    expect(result.events).toEqual([...started, "stop 0 true"]);
    expect(result.failed).toBe(failures.serve);
  }
});

test("an early return or failed Swift preparation closes both previews without a phone", async () => {
  const early = await session([], true);
  expect(early.events).toEqual([...started, ...stopped]);
  expect(early.failed).toBeNull();
  const write = await session(["swift", "probe", "site"]);
  expect(write.events).toEqual(early.events);
  expect(write.failed).toBe(failures.swift);
});

test("either stop can fail and the first failure survives the rest of teardown", async () => {
  const cases: Fault[][] = [
    ["site"],
    ["probe"],
    ["probe", "site"],
    ["probe", "site", "delete"],
    ["test", "probe", "site", "delete"],
  ];
  for (const faults of cases) {
    const result = await session(faults);
    expect(result.failed).toBe(failures[faults[0]!]);
    expect(result.events).toEqual([
      ...started,
      "create",
      "bootstatus",
      "test",
      ...stopped,
      "shutdown",
      "delete",
    ]);
  }
});

test("the isolated probe accepts only a GET token and links back to the first service", async () => {
  const result = await session([]);
  expect(result.failed).toBeNull();
  const probe = result.handlers[1]!;
  const url = "http://127.0.0.1:4001/";
  expect((await probe(new Request(url))).status).toBe(404);
  expect((await probe(new Request(url + device, { method: "POST" }))).status).toBe(404);
  const response = await probe(new Request(url + device));
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const html = await response.text();
  expect(html).toContain("http://127.0.0.1:4000/?route=R12&amp;view=first&amp;prefetch=0");
  expect(html).toContain("Ready " + device);
});
