import { expect, test } from "bun:test";
import { rebuildOnChange } from "../src/dev-server";

test("changes across inputs queue one fresh build after the active one", async () => {
  let version = 1;
  const saved: number[] = [];
  const first = Promise.withResolvers<void>();
  const second = Promise.withResolvers<void>();
  const started = Promise.withResolvers<void>();
  const snapshots: number[] = [];
  const change = rebuildOnChange(async () => {
    const input = version;
    snapshots.push(input);
    if (input === 1) await first.promise;
    if (input === 20) {
      started.resolve();
      await second.promise;
    }
    saved.push(input);
  });
  expect(snapshots).toEqual([]);
  const done = change();
  expect(snapshots).toEqual([1]);
  while (version < 20) {
    version++;
    void change();
  }
  expect(snapshots).toEqual([1]);
  first.resolve();
  await Promise.race([started.promise, done]);
  expect(snapshots).toEqual([1, 20]);
  expect(saved).toEqual([1]);
  version = 21;
  void change();
  version = 22;
  void change();
  second.resolve();
  await done;
  expect(snapshots).toEqual([1, 20, 22]);
  expect(saved).toEqual(snapshots);
  version = 23;
  await change();
  expect(saved).toEqual([1, 20, 22, 23]);
});

test("a failed build reports its error before processing pending edits", async () => {
  const first = Promise.withResolvers<void>();
  const errors: unknown[] = [];
  const failure = Error("read");
  let builds = 0;
  const change = rebuildOnChange(
    () => {
      if (++builds === 1) return first.promise;
      if (builds === 2) throw undefined;
      return Promise.resolve();
    },
    (error) => errors.push(error),
  );
  const done = change();
  void change();
  void change();
  first.reject(failure);
  await done;
  expect(builds).toBe(2);
  expect(errors).toHaveLength(2);
  expect(errors[0]).toBe(failure);
  expect(errors[1]).toBeUndefined();
  await change();
  expect(builds).toBe(3);
  expect(errors).toHaveLength(2);
});

test("a change raised inside the build is retained without blocking a second preview", async () => {
  const started: string[] = [];
  const gate = Promise.withResolvers<void>();
  const a = rebuildOnChange(async () => {
    started.push("a");
    if (started.length === 1) {
      void a();
      await gate.promise;
    }
  });
  const b = rebuildOnChange(async () => {
    started.push("b");
  });
  const done = a();
  await b();
  expect(started).toEqual(["a", "b"]);
  gate.resolve();
  await done;
  expect(started).toEqual(["a", "b", "a"]);
});

test("a throwing error reporter does not leave the listener busy", async () => {
  const failure = Error("report");
  let builds = 0;
  const change = rebuildOnChange(
    async () => {
      if (++builds === 1) throw Error("build");
    },
    () => {
      throw failure;
    },
  );
  expect(await change().catch((error) => error)).toBe(failure);
  await change();
  expect(builds).toBe(2);
});
