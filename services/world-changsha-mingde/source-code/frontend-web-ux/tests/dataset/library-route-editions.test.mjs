import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  alignedLibraryEntry,
  edition,
  editionQuery,
  libraryEntryRevision,
  previousGround,
} from "../../src/edition";
import { savedWalk, saveKey } from "../../src/navigation";
import { captureSetup } from "./capture-reality.mjs";
import { gatherWalking } from "./evaluate.mjs";
import { judge } from "./replay.mjs";
import { frozenRoutes, routes } from "./routes.mjs";

test("only the selected library layout moves the signed R03 and R20 controls", () => {
  const aligned = libraryEntryRevision === alignedLibraryEntry;
  const cases = {
    R03: {
      controls: [
        [0, -67],
        [1, -80.5],
      ],
      meters: 101.707,
    },
    R20: { controls: [[3, -67]], meters: 200.609 },
  };
  for (const [id, { controls, meters }] of Object.entries(cases)) {
    const frozen = frozenRoutes.find((r) => r.编号 === id);
    const route = routes.find((r) => r.编号 === id);
    for (const [index, z] of controls) {
      expect(frozen.路点[index]).toEqual([107, z]);
      expect(route.路点[index]).toEqual([aligned ? 120.825 : 107, z]);
    }
    expect(route.起点).toEqual(route.路点[0]);
    expect(route.终点).toEqual(route.路点.at(-1));
    expect(route.里程米).toBe(aligned ? meters : frozen.里程米);
    expect(route.路段).toEqual(frozen.路段);
  }
});

test("arrival reload requires exactly the library query selected by the public URL", () => {
  const route = routes.find((r) => r.编号 === "R03");
  const [x, z] = route.终点;
  const [surface, rise] = route.标高与楼层偏移米.at(-1);
  const address = new URL("http://localhost/?view=first&prefetch=0" + editionQuery);
  const library = address.searchParams.get("library");
  const end = [1000, x, z, 0, 1, rise, surface - rise, "walk", "", ""];
  const restored = (url) =>
    judge(route, false, {
      samples: [end],
      ms: 1000,
      visible: true,
      errors: [],
      resume: {
        mode: "walk",
        type: "reload",
        url: url.pathname + url.search,
        position: [x, z, 0],
        level: 1,
        rise,
        surface: surface - rise,
      },
    }).restored;
  expect(restored(address)).toBeTrue();
  address.searchParams.delete("library");
  expect(restored(address)).toBe(library === null);
  for (const value of ["", "unknown", "south-entry-1"]) {
    address.searchParams.set("library", value);
    expect(restored(address)).toBe(value === library);
    address.searchParams.append("library", value);
    expect(restored(address)).toBeFalse();
  }
});

test("camera capture uses the same query and save namespace as the selected game", () => {
  const origin = "http://127.0.0.1:43123/";
  const camera = {
    站位XZ米: routes[0].起点,
    朝向度: 45,
    俯仰度: -5,
    飞行高度米: 0,
    楼层偏移米: 0,
  };
  const setup = captureSetup(origin, editionQuery, saveKey, camera);
  expect(new URL(setup.url).search).toBe("?view=first&time=day&prefetch=0" + editionQuery);
  const [storage] = setup.storageState.origins;
  expect(storage.origin).toBe(new URL(origin).origin);
  const [save] = storage.localStorage;
  expect(save.name).toBe(saveKey);
  const data = { getItem: (key) => (key === save.name ? save.value : null) };
  expect(savedWalk(data)).toBe(save.value);
  expect([JSON.parse(save.value).x, JSON.parse(save.value).z]).toEqual(routes[0].起点);
});

test("the same client and ground cannot substitute another route experiment's trace", () => {
  const dir = mkdtempSync(join(tmpdir(), "mingde-library-replay-"));
  try {
    const value = new URLSearchParams(editionQuery).get("library");
    const current = value === null ? undefined : `library=${value}`;
    const logged = {
      edition: previousGround ? "ground8" : edition || "photo",
      build: "test-client",
      results: [],
      failures: [],
    };
    const save = (experiment) =>
      writeFileSync(join(dir, "replay.json"), JSON.stringify({ ...logged, experiment }));
    save(current);
    expect(gatherWalking(dir, logged.build).runs.size).toBe(0);
    for (const experiment of [undefined, "library=south-entry-1", "library=unknown"]) {
      if (experiment === current) continue;
      save(experiment);
      expect(() => gatherWalking(dir, logged.build)).toThrow(/route experiment/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
