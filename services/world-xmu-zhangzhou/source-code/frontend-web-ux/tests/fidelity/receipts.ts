// Keep a compact, portable record of the actual raw run. Frames, pixels and
// high frequency player traces stay in the separate local evidence directory.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { dataset, hash } from "./dataset";
import { key, type Observation } from "./score";
import {
  archivedViews,
  archivedV2,
  archivedV3,
  archivedV4,
  type Edition,
  extraPose,
  supplementalViews,
  type PoseInput,
} from "./addendum";

type Run = {
  seed: number;
  ok: boolean;
  segment: number;
  reverse: boolean;
  reason: string;
  distance: number;
  turnaround: number;
  samples: number[][];
  contacts: number;
};
type Shot = { sha256: string; triangles: number };
type Capture = {
  id: string;
  supplement?: PoseInput[];
  offset: number | null;
  missing: boolean;
  poses: Record<string, unknown>;
  shots: Record<string, Shot>;
};
type Film = {
  id: string;
  roster: string;
  ok: boolean;
  frames: Array<
    Shot & {
      file: string;
      tick: number;
      back: number;
      leg: number;
      frame: { x: number; y: number; z: number; yaw: number };
    }
  >;
};
type Mask = Observation & { intersection: number; union: number; triangles: number; hash: string };
export type RecordOfRun = ReturnType<typeof receipts>;
const json = <T>(p: string): T => JSON.parse(readFileSync(p, "utf8"));
const digest = (file: string) => hash(readFileSync(file));
export function receipts(dir: string, tag: string, revision: string, edition: Edition = "v5.1") {
  const data = dataset();
  assert(/^[0-9a-z-]+$/.test(tag));
  assert(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(revision));
  assert(
    edition === "v5.1" ||
      edition === "v5" ||
      (edition === "v4" && (archivedV4.has(revision) || archivedViews.has(revision))) ||
      (edition === "v3" && (archivedV3.has(revision) || archivedViews.has(revision))) ||
      (edition === "v2" && (archivedViews.has(revision) || archivedV2.has(revision))),
    "不支持的增补版本",
  );
  const folder = (type: string) => join(dir, type + "-" + tag);
  const masks = json<Mask[]>(join(folder("studio"), "models.json"));
  const index = new Map(masks.map((m) => [key(m), m]));
  assert.equal(index.size, masks.length);
  assert.equal(index.size, data.places.size * 5);
  const conditions = json<{
    browser: string;
    seed: number;
    viewport: { width: number; height: number };
    light: string;
    time: number;
    dpr: number;
    roster: string;
  }>(join(folder("player"), "conditions.json"));
  assert.equal(conditions.roster, data.version);
  assert.equal(conditions.seed, 517);
  assert.deepEqual(conditions.viewport, { width: 1152, height: 720 });
  assert(conditions.dpr === 1 && conditions.time === 0 && conditions.light === "day");
  for (const f of ["actions", "sections", "trails", "player-stress"]) {
    assert.deepEqual(json(join(folder(f), "conditions.json")), {
      ...conditions,
      seed: f === "player-stress" ? 941 : 517,
    });
  }
  const extra = existsSync(join(folder("extras"), "conditions.json"))
    ? supplementalViews(data.version, edition)
    : null;
  assert(extra || archivedViews.has(revision), "新增运行须完整采集增补机位");
  if (extra) assert.deepEqual(json(join(folder("extras"), "conditions.json")), conditions);
  const screenshots = (type: string, id: string) => {
    const base = join(folder(type), id);
    const p = json<Capture>(join(base, "capture.json"));
    assert.equal(p.id, id);
    const views = Object.keys(p.shots);
    if (type === "player")
      for (const side of ["east", "west", "south", "north", "above"])
        assert(views.includes(side), side);
    if (type === "extras") {
      const inputs = extra?.schedule[id];
      assert(inputs?.length && data.places.has(id));
      assert.deepEqual(p.supplement, inputs);
      assert.deepEqual(
        views,
        inputs.map((v) => v[0]),
      );
      for (const input of inputs) {
        const actual = p.poses[input[0]] as ReturnType<typeof extraPose>;
        const expected = extraPose(input);
        // V8 captures and Bun verification can differ in the last bit of atan2.
        for (const angle of ["yaw", "pitch"] as const)
          assert(
            Number.isFinite(actual[angle]) &&
              Math.abs(actual[angle] - expected[angle]) <= 8 * Number.EPSILON,
            input[0],
          );
        assert.deepEqual(actual, { ...expected, yaw: actual.yaw, pitch: actual.pitch });
      }
    } else if (type !== "sections") assert.equal(views.includes("player"), !p.missing);
    for (const [k, s] of Object.entries(p.shots)) {
      assert(/^[a-z0-9-]+$/.test(k) && p.poses[k] && s.triangles > 1000);
      assert.equal(digest(join(base, k + ".png")), s.sha256);
    }
    return {
      count: views.length,
      offset: p.offset === null ? null : +p.offset.toFixed(3),
      digest: digest(join(base, "capture.json")),
    };
  };
  const sites = [...data.places.keys()].map((id) => {
    const v = screenshots("player", id),
      stress = screenshots("player-stress", id);
    const section = existsSync(join(folder("sections"), id, "capture.json"))
      ? screenshots("sections", id)
      : null;
    const models = Array.from({ length: 5 }, (_, i) => {
      const k = id + "/模型0" + (i + 1);
      const m = index.get(k)!;
      assert(
        m && m.union > 0 && m.intersection >= 0 && m.intersection <= m.union && m.triangles > 0,
        k,
      );
      assert.equal(digest(join(folder("studio"), k + ".webp")), m.hash);
      const pass = m.intersection / m.union >= 0.98;
      assert.equal(m.状态, pass ? "通过" : "失败");
      return m;
    });
    return {
      id,
      frames: v.count,
      player: v.offset,
      stress: stress.offset,
      sections: section?.count ?? 0,
      digest: hash(JSON.stringify([v, stress, section, models])),
      masks: models.map((m) => [m.intersection, m.union] as const),
    };
  });
  const travel = [...data.cases.keys(), ...data.routes.map((r) => r.编号)].map((id) => {
    const trace = join(folder("contacts"), id.replace("/", "-") + ".json");
    const t = json<{ id: string; roster: string; both: Run[] }>(trace);
    assert.equal(t.id, id);
    assert.equal(t.roster, data.roster);
    assert.deepEqual(
      t.both.map((u) => u.seed),
      [517, 941],
    );
    const route = id.startsWith("R");
    const path = join(folder(route ? "trails" : "actions"), id);
    const file = join(path, "capture.json");
    const f = json<Film>(file);
    assert.equal(f.id, id);
    assert.equal(f.roster, t.roster);
    assert.equal(f.ok, t.both[0]!.ok);
    const samples = new Map(t.both[0]!.samples.map((s) => [s[0], s]));
    for (const s of f.frames) {
      assert(/^(out|return)-\d+-\d+\.png$/.test(s.file) && s.triangles > 1000);
      assert.equal(digest(join(path, s.file)), s.sha256);
      const a = samples.get(s.tick);
      assert(
        a &&
          a[5] === s.leg &&
          a[6] === s.back &&
          a[1] === s.frame.x &&
          a[2]! + 1.68 === s.frame.y &&
          a[3] === s.frame.z &&
          a[4] === s.frame.yaw,
        id,
      );
    }
    if (f.ok) {
      assert(f.frames.length > 0, id);
      if (route)
        assert(f.frames.some((s) => s.back === 1) && f.frames.some((s) => s.back === 0), id);
    }
    const runs = t.both.map((u) => {
      assert.equal(u.ok, !u.reason);
      if (u.ok) {
        assert(u.reverse && u.distance > 0 && u.turnaround > 0 && u.samples.at(-1)?.[6] === 1, id);
        if (data.cases.get(id)?.方式 === "止步") assert.equal(u.contacts, 1, id);
      }
      return {
        distance: u.distance,
        issue: u.ok ? "" : (u.reverse ? "返" : "去") + u.segment + " " + u.reason,
      };
    });
    return { id, frames: f.frames.length, digest: hash(digest(file) + digest(trace)), runs };
  });
  const views = extra
    ? {
        schedule: extra.digest,
        groups: Object.keys(extra.schedule).map((id) => ({ id, ...screenshots("extras", id) })),
      }
    : undefined;
  return {
    revision,
    roster: data.roster,
    conditions,
    sites,
    travel,
    ...(views ? { extra: views } : {}),
  };
}
if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      input: { type: "string" },
      tag: { type: "string" },
      revision: { type: "string" },
      edition: { type: "string", default: "v5.1" },
    },
  });
  assert(
    values.input && values.tag && values.revision,
    "--input 运行目录 --tag 运行标记 --revision 版本摘要",
  );
  assert(
    values.edition === "v2" ||
      values.edition === "v3" ||
      values.edition === "v4" ||
      values.edition === "v5" ||
      values.edition === "v5.1",
  );
  console.log(
    JSON.stringify(receipts(values.input, values.tag, values.revision, values.edition), null, 2),
  );
}
