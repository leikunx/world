import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { loadCampus, summarize } from "./score.mjs";
import { restore } from "./replay.mjs";
import { revisionFor, attachHistory } from "./revisions.mjs";
import { supplementalObservations } from "./verify-supplement.mjs";
const json = (p) => JSON.parse(readFileSync(new URL("../../../../" + p, import.meta.url)));
const live = loadCampus({ verifyMedia: false });
const records = live.contract.history.map((p) => json("test/dataset/" + p));
const deployed = json("not-code/验收/线上-c035c711826f/观测.json");

test("previous deployments retain their own photographs and full-campus denominators", () => {
  const old = revisionFor(live, deployed.dataset);
  expect(old.contract.version).toBe("XMUM-20261225.1");
  const first = revisionFor(live, records[0].前版.sha256);
  expect(first.contract.version).toBe("XMUM-20261224.1");
  expect(first.supplement).toBeUndefined();
  expect(old.supplement["227"]).toBeUndefined();
  expect(old.supplement["228"]).toEqual(live.supplement["228"]);
  expect(live.added["228"]).toBeUndefined();
  const observations = restore(deployed, old).observations;
  expect(() => restore(deployed, live)).toThrow();
  expect(() => restore({ ...deployed, dataset: live.contract.sha256 }, live)).toThrow();
  const result = summarize(old.cases, observations);
  expect(result.summary.已证实分).toBeCloseTo(29108 / 363, 11);
  expect(result.summary.现实).toMatchObject({ 适用: 2001, 通过: 1582, 失败: 30, 未验证: 389 });
  expect(result.summary.正式综合分).toBeNull();
  expect(summarize(live.cases, observations).summary.分数有理数).toEqual(result.summary.分数有理数);
  expect(live.cases.length).toBe(old.cases.length);
  expect(live.routes).toEqual(old.routes);
  const newly = Object.keys(records.at(-1).原断言);
  expect(live.cases.filter((s) => s.等级 === "E")).toHaveLength(330 - newly.length);
  for (const [i, item] of live.cases.entries()) {
    const prior = old.cases[i];
    expect([item.地点, item.编号, item.维度]).toEqual([prior.地点, prior.编号, prior.维度]);
    if (newly.includes(item.地点 + "/" + item.编号)) {
      expect(prior.等级).toBe("E");
      expect(item.等级).toBe("A");
    } else expect(item).toEqual(prior);
  }
});
test("the two backfills cannot be reordered, omitted, or used to alter frozen cases", () => {
  for (const edit of [
    (r) => r.reverse(),
    (r) => r.pop(),
    (r) => (r[0].原断言["228/动作-1"].预期 = "重写"),
    (r) => (r[1].原断言["227/动作-1"].维度 = "材质"),
    (r) => (r[1].补证["227"].待补转实证["动作-1"].实走.支线 = "main"),
    (r) => (r[1].前版.sha256 = "0".repeat(64)),
    (r) => (r[1].原索引["235"].优先级 = "P0"),
  ]) {
    const copy = structuredClone(records);
    edit(copy);
    expect(() => attachHistory(live, copy)).toThrow();
  }
});

test("a separate round trip to the prayer room cannot use the changing room trace", () => {
  const facility = live.supplement["227"];
  const key = Object.keys(facility.取景)[0],
    view = facility.取景[key];
  const trip = facility.待补转实证["动作-1"].实走;
  const frame = trip.行走画面[0];
  const transform = [
    [1, 0, 0, 0],
    [0, 1, 0, 1.43],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
  const camera = { key: "151-VT142", source: view.原图SHA256, image: "source", transform };
  const walk = {
    elapsed: 87000,
    metres: 141,
    drift: 0.001,
    evidence: "separate",
    collisions: [{ name: trip.碰撞[0], ms: 39000, clearance: 0.29 }],
    samples: { [frame]: { name: trip.碰撞[0], ms: 37000, image: "door" } },
  };
  const run = {
    browser: "test",
    html: "demo",
    evidence: {
      "supplement.json": "table",
      [camera.key]: "source",
      [key]: "turn",
      "walk-151-prayer": "separate",
      [frame]: "door",
      "walk-151": "main",
    },
    rooms: [
      {
        id: "151",
        cameras: [camera],
        walk: { ...structuredClone(walk), evidence: "main" },
        excursions: { prayer: walk },
      },
    ],
    reviews: { 227: { 未验证: ["空间-1"] } },
    supplement: {
      browser: "test",
      html: "demo",
      dataset: live.contract.sha256,
      ratings: {
        227: Object.fromEntries(
          Object.keys(facility.待补转实证).map((id) => [id, ["通过", "夹具"]]),
        ),
      },
      pairs: [
        {
          key,
          room: "151",
          photo: view.实拍,
          source: camera.source,
          image: "turn",
          angles: [view.方位, view.俯角],
          centreErrorPx: 0.0001,
          MAE: 10,
          transform,
        },
      ],
    },
  };
  const campus = { ...live, supplement: { 227: facility } };
  const observations = supplementalObservations(run, campus);
  expect(observations.find((v) => v.编号 === "动作-1").证据.split("、")).toEqual([
    key,
    frame,
    "walk-151-prayer",
  ]);
  for (const edit of [
    (a) => delete a.rooms[0].excursions,
    (a) => delete a.evidence["walk-151-prayer"],
    (a) => (a.rooms[0].excursions.prayer = a.rooms[0].walk),
    (a) => (a.rooms[0].excursions.prayer.samples[frame].ms = 40000),
    (a) => (a.rooms[0].excursions.prayer.elapsed = 180001),
    (a) => (a.rooms[0].excursions.prayer.drift = 0.451),
    (a) => (a.rooms[0].excursions.prayer.collisions[0].clearance = 0.24),
    (a) => delete a.evidence[frame],
  ]) {
    const copy = structuredClone(run);
    edit(copy);
    expect(() => supplementalObservations(copy, campus)).toThrow();
  }
});
