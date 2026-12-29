import { expect, test } from "bun:test";
import { assetRequests } from "../src/asset-requests";

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

test("a failed costume can be selected again after switching to another one", async () => {
  let selected = "first";
  const started: string[] = [],
    ready: string[] = [],
    failures: unknown[] = [];
  const first = Promise.withResolvers<void>();
  const load = assetRequests(
    () => {
      ready.push(selected);
    },
    (id, error) => {
      failures.push([id, error, id === selected]);
    },
    "once",
  );
  const choose = (id: string, result = Promise.resolve()) => {
    selected = id;
    load(
      id,
      () => {
        started.push(id);
        return result;
      },
      "retry",
    );
  };
  choose("first", first.promise);
  choose("first");
  choose("second");
  await settle();
  expect(started).toEqual(["first", "second"]);
  expect(ready).toEqual(["second"]);
  const cause = new Error("missing part");
  first.reject(cause);
  await settle();
  expect(failures).toEqual([["first", cause, false]]);
  expect(started).toEqual(["first", "second"]);
  choose("second");
  choose("first");
  choose("first");
  await settle();
  choose("first");
  await settle();
  expect(started).toEqual(["first", "second", "first"]);
  expect(ready).toEqual(["second", "first"]);
});

test("failure frees only its own key before notifying the host", async () => {
  const starts: string[] = [];
  const other = Promise.withResolvers<void>();
  const retry = async () => {
    starts.push("retry");
  };
  const load = assetRequests(
    () => {
      starts.push("ready");
    },
    (id) => {
      load("other", retry);
      load(id, retry);
    },
  );
  load("other", () => other.promise);
  load("actor", async () => {
    throw Error("decode");
  });
  await settle();
  expect(starts).toEqual(["retry", "ready"]);
  other.resolve();
  await settle();
  expect(starts).toEqual(["retry", "ready", "ready"]);
});

test("a one-shot detail cannot loop on subsequent frames or leak across scenes", async () => {
  const events: string[] = [];
  const scene = () =>
    assetRequests(
      () => {
        events.push("ready");
      },
      (id) => {
        events.push(id);
      },
      "once",
    );
  const a = scene(),
    b = scene();
  const fail = async () => {
    events.push("start");
    throw Error("detail");
  };
  a("detail", fail);
  a("detail", fail, "retry");
  await settle();
  a("detail", fail);
  b("detail", fail);
  await settle();
  expect(events).toEqual(["start", "detail", "start", "detail"]);
});

test("claim the key before invoking a loader and release it on a synchronous throw", async () => {
  const events: unknown[] = [];
  const cause = new Error("start");
  const load = assetRequests(
    () => {
      events.push("ready");
    },
    (id, error) => {
      events.push(id, error);
    },
  );
  const job = async () => {
    events.push("start");
  };
  load("actor", () => {
    load("actor", job);
    throw cause;
  });
  expect(events).toEqual(["actor", cause]);
  expect(events[1]).toBe(cause);
  load("actor", job);
  expect(events).toEqual(["actor", cause, "start"]);
  await settle();
  expect(events).toEqual(["actor", cause, "start", "ready"]);
});
