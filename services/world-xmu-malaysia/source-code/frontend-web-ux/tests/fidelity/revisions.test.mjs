import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { loadCampus, summarize } from "./score.mjs";
import { restore } from "./replay.mjs";
import { revisionFor, attachRevision } from "./revisions.mjs";
import { supplementalObservations } from "./verify-supplement.mjs";
const json = (path) => JSON.parse(readFileSync(new URL("../../../../" + path, import.meta.url)));
const campus = loadCampus({
  verifyMedia: false,
  dataset: "c735162569120b6b32bba8dacc16f2ffb0b765659657d1e712552a317fd2ba1b",
});
const record = json("test/dataset/补证沿革.json");
const archived = json("not-code/验收/线上-475258f24cea/观测.json");

test("the complete previous ledger is reproducible with no change to passing limits, routes or unknowns", () => {
  const first = revisionFor(campus, archived.dataset);
  expect(first.contract.version).toBe("XMUM-20261224.1");
  const items = restore(archived, first).observations;
  expect(summarize(first.cases, items).summary.已证实分).toBeCloseTo(27278 / 363, 11);
  expect(summarize(campus.cases, items).summary.已证实分).toBeCloseTo(27278 / 363, 11);
  expect(first.cases.filter((s) => s.等级 === "E")).toHaveLength(405);
  expect(campus.cases.filter((s) => s.补证版本)).toHaveLength(Object.keys(record.原断言).length);
  expect(() => restore(archived, campus)).toThrow();
  expect(() => revisionFor(campus, "unrecorded")).toThrow();
  const regression = structuredClone(campus);
  regression.cases.find((s) => s.判法 === "固定格").下限 = 0;
  expect(() => attachRevision(regression, record)).toThrow();
  const original = structuredClone(record);
  original.原断言["228/动作-1"].预期 = "换掉原要求";
  expect(() => attachRevision(campus, original)).toThrow();
  const edited = structuredClone(campus);
  edited.cases.find((s) => s.补证版本).维度 = "空间";
  expect(() => attachRevision(edited, record)).toThrow();
});
test("the floor guide cannot by itself earn physical or cross-checked space credit", () => {
  const rerun = { ...structuredClone(archived), dataset: campus.contract.sha256 };
  const rows = rerun.reviews["228"];
  rows.通过.push("材质-1");
  expect(() => restore(rerun, campus)).toThrow();
  rows.通过 = ["空间-1"];
  rows.未验证 = [];
  expect(() => restore(rerun, campus)).toThrow();
  expect(() => restore({ ...rerun, floors: undefined }, campus)).toThrow();
});

test("the supplementary camera and collision trail must belong to this game version", () => {
  // Fixture only. Each claim must fail closed if an independent part of
  // the chain is replaced or a second crop is used to replace the source.
  const samples = {
    "151-approach-4": "mat-a",
    "151-approach-5": "mat-b",
    "151-VT141": "primary",
    "walk-151": "motion",
    "supplement.json": "ledger",
  };
  const place = campus.supplement["228"];
  const transform = [
    [1, 0, 0, 0],
    [0, 1, 0, 1.43],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
  const pairs = Object.entries(place.取景).map(([key, v]) => {
    samples[key] = key + "-test";
    return {
      key,
      image: samples[key],
      photo: v.实拍,
      room: v.场景,
      source: v.原图SHA256,
      angles: [v.方位, v.俯角],
      MAE: 8,
      centreErrorPx: 0.0001,
      transform: structuredClone(transform),
    };
  });
  const walk = place.待补转实证["动作-1"].实走;
  const run = {
    browser: "test",
    html: "fixture",
    evidence: samples,
    reviews: { 228: { 未验证: ["空间-1"] } },
    rooms: [
      {
        id: "151",
        cameras: [{ key: "151-VT141", image: "primary", source: pairs[0].source, transform }],
        walk: {
          drift: 0,
          elapsed: 34000,
          metres: 32,
          evidence: samples["walk-151"],
          samples: Object.fromEntries(
            walk.行走画面.map((key, i) => [
              key,
              { ms: 5200 + 1000 * i, name: walk.碰撞[i], image: samples[key] },
            ]),
          ),
          collisions: ["沿池边", "转角", "同时复测入口", "固定栏杆", ...walk.碰撞].map(
            (name, i) => ({ name, ms: 1700 + 1000 * i, clearance: 0.29 }),
          ),
        },
      },
    ],
    supplement: {
      dataset: campus.contract.sha256,
      html: "fixture",
      browser: "test",
      pairs,
      ratings: {
        228: Object.fromEntries(
          Object.keys(place.待补转实证).map((k) => [k, ["通过", "测试样例"]]),
        ),
      },
    },
  };
  const one = { ...campus, supplement: { 228: place } };
  expect(supplementalObservations(run, one)).toHaveLength(4);
  for (const change of [
    (a) => delete a.supplement,
    (a) => {
      delete a.supplement;
      delete a.evidence["supplement.json"];
    },
    (a) => {
      a.supplement.pairs = [];
      a.supplement.ratings = {};
    },
    (a) => delete a.supplement.ratings[228],
    (a) => (a.rooms[0].walk.samples["151-approach-4"].name = "沿池边"),
    (a) => (a.rooms[0].walk.samples["151-approach-4"].ms = 9000),
    (a) => (a.rooms[0].walk.samples["151-approach-4"].image = "mat-b"),
    (a) => a.rooms[0].walk.collisions.reverse(),
    (a) => (a.rooms[0].walk.evidence = "other"),
    (a) => (a.supplement.html = "previous"),
    (a) => (a.supplement.pairs[0].source = "unrelated"),
    (a) => (a.supplement.pairs[0].transform[1][3] += 1),
    (a) => (a.supplement.pairs[0].centreErrorPx = 0.02),
    (a) => a.supplement.pairs.pop(),
    (a) => a.supplement.pairs.push(a.supplement.pairs[0]),
    (a) => a.rooms[0].walk.collisions.pop(),
    (a) => (a.rooms[0].walk.drift = 0.451),
    (a) => delete a.evidence["151-approach-4"],
    (a) => delete a.evidence["walk-151"],
  ]) {
    const trial = structuredClone(run);
    change(trial);
    expect(() => supplementalObservations(trial, one)).toThrow();
  }
});

test("archived interior or directory ratings cannot survive deletion of the underlying visits", () => {
  const input = { ...structuredClone(archived), dataset: campus.contract.sha256 };
  const required = [
    ["rooms", "rooms.json"],
    ["floors", "floors.json"],
  ];
  for (const [section, source] of required) {
    const run = structuredClone(input);
    delete run[section];
    delete run.evidence[source];
    expect(() => restore(run, campus)).toThrow();
  }
});

test("one four-corner action requires all entrances; a turn in place is not a second station", () => {
  const facility = campus.supplement["241"];
  const checks = facility.待补转实证;
  const walk = checks["动作-1"];
  const all = [walk.实走, ...walk.其他入口];
  expect(all.map((t) => t.场景)).toEqual(["079", "080", "081", "082"]);
  const spec = campus.cases.filter((c) => c.地点 === "241");
  expect(spec.filter((c) => c.维度 === "交互")).toHaveLength(1);
  for (const trip of all) {
    expect(trip.碰撞).toHaveLength(2);
    expect(trip.行走画面).toEqual([trip.场景 + "-approach-3", trip.场景 + "-approach-4"]);
  }
  const notices = checks["材质-1"];
  expect([notices.旁证动作, ...notices.其他入口].map((t) => t.场景)).toEqual(["080", "081"]);
  expect(campus.index.地点.find((p) => p.编号 === "241").实景补证).toHaveLength(8);
  const pool = campus.index.地点.find((p) => p.编号 === "228");
  expect(Object.keys(campus.supplement["228"].取景).length).toBeGreaterThan(1);
  expect(pool.实景补证).toHaveLength(1);
  for (const edit of [
    (m) => m.其他入口.push(m.实走),
    (m) => m.其他入口[0].行走画面.pop(),
    (m) => {
      m.其他入口[2].场景 = "238";
    },
    (m) => {
      m.其他入口[2].行走画面[0] = "080-approach-3";
    },
    (m) => {
      m.旁证动作 = m.实走;
    },
  ]) {
    const altered = structuredClone(record);
    edit(altered.补证["241"].待补转实证["动作-1"]);
    expect(() => attachRevision(campus, altered)).toThrow();
  }
});
