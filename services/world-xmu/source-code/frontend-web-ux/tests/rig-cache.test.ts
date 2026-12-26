import { expect, test } from "bun:test";
import { rigCache } from "../src/pages/home/rig-cache";

test("a simultaneous request for the same rig shares preparation and cannot select it early", async () => {
  const job = Promise.withResolvers<{ dispose(): void }>();
  const rigs = rigCache(() => job.promise);
  const landing = rigs.prepare("linling");
  expect(rigs.prepare("linling")).toBe(landing);
  expect(rigs.select("linling")).toBeUndefined();
  const rig = { dispose() {} };
  job.resolve(rig);
  await landing;
  expect(rigs.select("linling")).toBe(rig);
});

test("an unavailable Egret rig leaves Lanyu prepared and can be retried independently", async () => {
  let attempts = 0;
  const rigs = rigCache(async (key) => {
    if (key === "egret" && attempts++ === 0) throw Error("Egret unavailable");
    return { key, dispose() {} };
  });
  await rigs.prepare("lanyu");
  const lanyu = rigs.select("lanyu");
  await expect(rigs.prepare("egret")).rejects.toThrow("Egret unavailable");
  expect(rigs.select("egret")).toBeUndefined();
  expect(rigs.select("lanyu")).toBe(lanyu);
  await rigs.prepare("egret");
  expect(rigs.select("egret")?.key).toBe("egret");
  expect(rigs.select("lanyu")).toBe(lanyu);
});

test("preparing the roster releases evicted rigs while keeping the selected and recent models", async () => {
  const disposed: string[] = [];
  const rigs = rigCache(async (key) => ({ key, dispose: () => disposed.push(key) }));
  await rigs.prepare("lanyu");
  const lanyu = rigs.select("lanyu");
  for (const key of ["egret", "qingxian", "linling", "tingxue"]) await rigs.prepare(key);
  expect(disposed).toEqual(["egret", "qingxian"]);
  expect(rigs.select("lanyu")).toBe(lanyu);
  expect(rigs.select("linling")?.key).toBe("linling");
  expect(rigs.select("qingxian")).toBeUndefined();
  expect(rigs.select("tingxue")?.key).toBe("tingxue");
  await rigs.prepare("qingxian");
  expect(rigs.select("qingxian")?.key).toBe("qingxian");
  expect(disposed).toEqual(["egret", "qingxian", "lanyu"]);
});

test("older requests settling late cannot replace or evict the latest prepared selection", async () => {
  const job = Promise.withResolvers<void>();
  const rigs = rigCache(async (key) => {
    if (key.startsWith("old")) await job.promise;
    return { key, dispose() {} };
  });
  await rigs.prepare("lanyu");
  const active = rigs.select("lanyu");
  const stale = ["old1", "old2", "old3", "old4"].map(rigs.prepare);
  await rigs.prepare("tingxue");
  job.resolve();
  await Promise.all(stale);
  expect(rigs.select("lanyu")).toBe(active);
  expect(rigs.select("tingxue")?.key).toBe("tingxue");
});
