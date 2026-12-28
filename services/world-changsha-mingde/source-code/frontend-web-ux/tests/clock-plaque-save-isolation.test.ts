import { expect, test } from "bun:test";
import { join } from "node:path";

const currentKey = "world-changsha-mingde.walk.v1";
const origin = "http://localhost";

function run<T>(path: string, code: string): T {
  // Each navigation loads the edition before the modules read its parameters.
  const child = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      "-e",
      `globalThis.location = new URL(${JSON.stringify(path)}, "${origin}");\n${code}`,
    ],
    { cwd: join(import.meta.dir, "../src") },
  );
  expect(child.exitCode, child.stderr.toString()).toBe(0);
  return JSON.parse(child.stdout.toString()) as T;
}

const readCompareLink = `
  const { directory } = await import("./visit");
  const stop = {};
  globalThis.document = {
    createElement: () => ({
      setAttribute() {},
      querySelectorAll: () => [{}, {}],
    }),
  };
  try {
    directory({
      prepend(_, compare) {
        const [, href, label] = compare.innerHTML.match(/<a href="([^"]+)">([^<]*乐诚堂钟楼四牌)<\\/a>/);
        console.log(JSON.stringify({ href, label }));
        throw stop;
      },
    }, () => {}, false);
  } catch (error) {
    if (error !== stop) throw error;
  }`;

const saveArrival = `
  const { locateArrival } = await import("./atlas/catalog");
  const { initial, jump, readSave, savedWalk, saveKey } = await import("./navigation");
  const { progress } = await import("./progress");
  const saved = initial();
  const currentKey = "${currentKey}";
  const before = JSON.stringify({ v: 1, layout: 6, ...saved });
  const records = new Map([[currentKey, before]]);
  globalThis.localStorage = {
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
  };
  globalThis.window = { addEventListener() {} };

  const { place } = locateArrival(location.searchParams.get("place"), null);
  const arriving = readSave(savedWalk(localStorage)) ?? initial();
  jump(arriving, place);
  progress(arriving, true, false, () => {}).flush(1000, true);

  const resumed = readSave(savedWalk(localStorage));
  console.log(JSON.stringify({
    saveKey,
    currentUnchanged: records.get(currentKey) === before,
    position: [resumed.x, resumed.z],
  }));`;

test.each([
  ["?ground=8", "ground8."],
  ["?library=south-entry-1", "south-entry-1."],
  ["?ground=8&library=south-entry-1", "ground8.south-entry-1."],
] as const)("the plaque link from %s saves within the same comparison", (query, keyPrefix) => {
  const { href, label } = run<{ href: string; label: string }>("/" + query, readCompareLink);
  const target = new URL(href, origin);
  expect(label).toBe("看乐诚堂钟楼四牌");
  const arrival = run<{
    saveKey: string;
    currentUnchanged: boolean;
    position: number[];
  }>(href, saveArrival);
  expect(arrival).toEqual({
    saveKey: "world-changsha-mingde." + keyPrefix + "walk.v1",
    currentUnchanged: true,
    position: [87, -34],
  });
  expect(Object.fromEntries(target.searchParams)).toEqual({
    place: "clock-plaque",
    view: "first",
    ...Object.fromEntries(new URLSearchParams(query)),
  });
});

test.each(["2012", "memory", "plan"])(
  "the %s plaque link declares the switch to current",
  (edition) => {
    const link = run<{ href: string; label: string }>(
      "/?edition=" + edition + "&ground=8&library=south-entry-1",
      readCompareLink,
    );
    expect(link).toEqual({
      href: "/?place=clock-plaque&view=first",
      label: "看现状 · 乐诚堂钟楼四牌",
    });
  },
);
