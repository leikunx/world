import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCampus, summarize, decision } from "./score.mjs";
import { verifyFloors } from "./verify-floors.mjs";
import { verifyRooms } from "./verify-rooms.mjs";
import { collectSupplement, supplementalObservations } from "./verify-supplement.mjs";
import { activities } from "./activities.mjs";
import { fileHash, verifyJourneys, verifyActivity } from "./verify-journeys.mjs";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const labels = { 同向图像: "视角", 可见属性: "属性", 往返实玩: "交互" };

// Compact, reviewable source observations. Missing observations stay in the denominator.
export function restore(run, live) {
  assert.equal(run.dataset, live.contract.sha256);
  assert(run.version && run.conditions);
  if (live.supplement) {
    const byId = new Map(live.index.地点.map((p) => [p.编号, p.类型]));
    for (const [id, review] of Object.entries(run.reviews)) {
      if (byId.get(id) === "导向") {
        assert(
          run.floors?.some((r) => r.id === id && r.key === "guide-" + id && r.text.trim()),
          id,
        );
        assert(run.evidence["floors.json"] && run.evidence["guide-" + id], id);
      }
      if (byId.get(id) === "局部" && (review.通过.length || review.失败.length)) {
        assert(run.rooms?.some((r) => r.id === id) && run.evidence["walk-" + id], id);
      }
    }
    for (const r of run.rooms ?? [])
      assert(run.reviews[r.id] && run.evidence["walk-" + r.id], r.id);
    for (const r of run.floors ?? []) assert(run.reviews[r.id] && run.evidence[r.key], r.id);
  }
  const keys = new Map(live.cases.map((row) => [row.地点 + "/" + row.编号, row]));
  const seen = new Set();
  const observations = supplementalObservations(run, live);
  for (const o of observations) {
    const key = o.地点 + "/" + o.编号;
    const spec = keys.get(key);
    assert(spec?.补证版本 && !seen.has(key), key);
    assert(live.supplement[o.地点]?.待补转实证[o.编号], key);
    const expected = live.added && !live.added[o.地点] ? live.previous : live;
    assert.equal(
      expected.cases.find((s) => s.地点 === o.地点 && s.编号 === o.编号)?.补证版本,
      spec.补证版本,
      key,
    );
    seen.add(key);
  }
  for (const m of run.measurements) {
    const [地点, 编号, 实测, 证据] = m;
    const key = 地点 + "/" + 编号,
      s = keys.get(key);
    assert(!seen.has(key) && s && (s.判法 === "固定格" || s.判法 === "模型图"), key);
    const ok = (s.下限 == null || 实测 >= s.下限) && (s.上限 == null || 实测 <= s.上限);
    observations.push({
      地点,
      编号,
      实测,
      证据,
      状态: ok ? "通过" : "失败",
      说明:
        s.判法 === "固定格"
          ? "四尺度复算校图格，仅验沙盘。"
          : "整幅缩放至 240×135 后的三通道绝对误差均值，只作模型回归。",
    });
    seen.add(key);
  }
  for (const [地点, record] of Object.entries(run.reviews)) {
    const { 通过, 失败, 未验证, 依据, 说明 } = record;
    assert(依据.length && 说明.trim(), 地点);
    for (const [状态, ids] of Object.entries({ 通过, 失败, 未验证 })) {
      for (const 编号 of ids) {
        const key = 地点 + "/" + 编号,
          s = keys.get(key);
        assert(!seen.has(key) && s && labels[s.判法], key);
        if (run.rooms) {
          const local = run.rooms.find((r) => r.id === 地点);
          if (local && 状态 !== "未验证") {
            assert(
              依据.includes("walk-" + 地点) &&
                local.walk.collisions.length >= 2 &&
                local.walk.drift <= 0.45 &&
                local.walk.elapsed <= 180000,
              key,
            );
            if (s.判法 === "同向图像") {
              const shot = local.cameras.find((r) => r.key === 地点 + "-" + s.来源);
              assert(
                shot &&
                  shot.image === run.evidence[shot.key] &&
                  shot.centreErrorPx >= 0 &&
                  shot.centreErrorPx < 0.02,
                key,
              );
            }
          }
        }
        if (live.index.地点.find((p) => p.编号 === 地点)?.类型 === "导向") {
          if (状态 !== "未验证" && live.supplement?.[地点]?.原空间加验)
            assert(run.supplement?.ratings[地点], key);
          assert(s.编号 === "空间-1" && s.等级 === "B" && 依据.includes("guide-" + 地点), key);
          assert(
            run.floors.some((r) => r.id === 地点 && r.key === "guide-" + 地点 && r.text.trim()),
            key,
          );
        }
        if (状态 !== "未验证") {
          assert(
            依据.every((x) => run.evidence[x]),
            key + " missing evidence",
          );
          if (s.判法 === "同向图像") assert(依据.includes(地点 + "-" + s.来源), key);
          if (s.判法 === "往返实玩")
            assert(
              依据.some((k) => /^R\d\d$|^walk-/.test(k)),
              key,
            );
        }
        observations.push({ 地点, 编号, 状态, 说明, 证据: 依据.join("、") });
        seen.add(key);
      }
    }
  }
  for (const s of live.cases) {
    if (seen.has(s.地点 + "/" + s.编号)) continue;
    if (s.等级 === "E" || s.等级 === "D") continue;
    assert(s.等级 !== "C" && s.判法 !== "固定格", s.编号);
    const p = live.index.地点.find((p) => p.编号 === s.地点);
    observations.push({
      地点: s.地点,
      编号: s.编号,
      状态: "未验证",
      说明: s.补证版本
        ? "缺同向实景比对或相应步行记录，按原分母保留。"
        : p.类型 === "局部"
          ? "缺同向游戏镜头或室内可行走证据，不能用外墙和楼名代替。"
          : p.类型 === "导向"
            ? "已有校方地址，未见可验证的游戏内楼层导向。"
            : "同机位或动作记录不足。",
    });
  }
  return { dataset: run.dataset, version: run.version, conditions: run.conditions, observations };
}

export function reviewIndex(text, live) {
  const reviews = {};
  for (const line of text.trim().split(/\r?\n/)) {
    const [head, 说明] = line.split("|");
    const [地点, ...marks] = head.split(/\s+/);
    const route = marks.pop();
    assert(!reviews[地点] && /^R\d\d$/.test(route), line);
    const specs = live.cases.filter((row) => row.地点 === 地点 && labels[row.判法]);
    const flags = marks.join("");
    assert.equal(flags.length, specs.length, head);
    const review = { 通过: [], 失败: [], 未验证: [], 依据: [route], 说明 };
    specs.forEach((s, i) => {
      const status = { "+": "通过", "-": "失败", "?": "未验证" }[flags[i]];
      assert(status, head);
      review[status].push(s.编号);
    });
    reviews[地点] = review;
  }
  return reviews;
}

export function collect(base, options, live) {
  const input = (p) => read(join(base, p));
  const html = fileHash(join(base, "dist/client/index.html"));
  const evidence = {};
  const version = options.version;
  assert(version && options.conditions);
  const register = (key, sha256) => {
    assert(!evidence[key] && /^[a-f0-9]{64}$/.test(sha256), key);
    evidence[key] = sha256;
  };
  const capture = input("registered/frames.json");
  const allShots = [];
  for (const sub of ["registered", "details"]) {
    const frames = input(sub + "/frames.json");
    assert(!frames.errors.length && frames.browser === capture.browser);
    for (const f of frames.frames) {
      assert.equal(f.sha256, fileHash(join(base, sub, f.key + ".png")));
      register(f.key, f.sha256);
      allShots.push(f.key);
    }
  }
  const physical = input("physical.json");
  const routes = [];
  for (const c of live.routes) {
    const folder = options.replays[c.编号];
    const result = verifyJourneys(
      join(base, folder),
      c,
      html,
      live.contract,
      physical.find((p) => p.id === c.编号),
    );
    assert.equal(input(folder + "/journeys.json").browser, capture.browser);
    register(c.编号, result.文件);
    routes.push(result);
  }
  const actions = [];
  if (options.activities) {
    const plans = activities(root);
    for (const [code, folder] of Object.entries(options.activities)) {
      const frame = plans.find((plan) => plan.编号 === "walk-" + code);
      assert(frame, code);
      const action = verifyActivity(
        join(base, folder),
        frame,
        html,
        live.contract,
        capture.browser,
      );
      register(action.编号, action.文件);
      actions.push(action);
    }
  }
  const search = input("search/search.json");
  assert.equal(search.html, html);
  assert.equal(search.browser, capture.browser);
  assert(!search.errors.length && search.results.length);
  for (const [i, s] of search.results.entries()) {
    const key = "search-" + (i + 1);
    assert.equal(s.sha256, fileHash(join(base, "search", key + ".png")));
    register(key, s.sha256);
  }
  for (const name of [
    "grid/results.json",
    "grid/render.png",
    "grid/reference.png",
    "physical.json",
    "search/search.json",
    "registered/frames.json",
    "details/frames.json",
    "measure1/measurements.json",
    "measure1/numeric.json",
  ])
    register(name, fileHash(join(base, name)));
  const measurements = input("measure1/numeric.json").map((o) => [o.地点, o.编号, o.实测, o.证据]);
  const reviews = reviewIndex(
    readFileSync(join(base, options.manual ?? "manual.txt"), "utf8"),
    live,
  );
  for (const [code, r] of Object.entries(reviews)) {
    r.依据.push(...allShots.filter((k) => k.startsWith(code + "-")));
    r.依据.push(...(options.extra?.[code] ?? []));
    if (options.activities?.[code]) r.依据.push("walk-" + code);
    assert(r.依据.length > 1 && r.依据.every((k) => evidence[k]), code);
  }
  const floors = options.floors
    ? verifyFloors(
        join(base, "floors"),
        live,
        html,
        capture.browser,
        register,
        reviews,
        input(options.floors),
      )
    : undefined;
  const rooms = options.rooms
    ? verifyRooms(base, live, html, capture.browser, register, reviews, input(options.rooms))
    : undefined;
  // A room can also be seen from the outdoor walk. Keep both sources in the
  // same review without scoring the same campus assertion twice.
  for (const { id } of rooms ?? []) {
    const review = reviews[id];
    for (const key of options.extra?.[id] ?? []) {
      assert(Object.hasOwn(evidence, key), id + " missing exterior evidence " + key);
      if (!review.依据.includes(key)) review.依据.push(key);
    }
  }
  const supplement = options.supplement
    ? collectSupplement(
        base,
        live,
        html,
        capture.browser,
        rooms,
        register,
        input(options.supplement),
      )
    : undefined;
  if (supplement) {
    for (const [id, item] of Object.entries(live.supplement)) {
      const review = reviews[id];
      if (review && item.原空间加验 && !review.未验证.includes("空间-1")) {
        for (const t of item.原空间加验) if (!review.依据.includes(t)) review.依据.push(t);
      }
    }
  }
  const files = input("grid/results.json");
  const values = input("measure1/measurements.json");
  return {
    dataset: live.contract.sha256,
    version,
    conditions: options.conditions,
    html,
    browser: capture.browser,
    day: capture.time,
    diagnostics: {
      grid: {
        count: files.count,
        passed: files.passed,
        mean: files.mean,
        min: files.min,
        nativeMean: files.nativeMean,
      },
      maxPoseOffset: Math.max(...values.map((s) => s.centreErrorPx)),
    },
    evidence,
    routes,
    ...(actions.length ? { actions } : {}),
    ...(floors ? { floors } : {}),
    ...(supplement ? { supplement } : {}),
    ...(rooms ? { rooms } : {}),
    search: search.results,
    measurements,
    reviews,
  };
}

if (import.meta.main) {
  const [src, output, plan] = process.argv.slice(2);
  assert(src, "Provide a recorded review JSON or a measurement directory plus a plan");
  const archive = plan ? undefined : read(src);
  const live = loadCampus({ verifyMedia: !!plan, dataset: archive?.dataset });
  const run = plan ? collect(resolve(src), read(plan), live) : archive;
  const input = restore(run, live);
  const result = summarize(live.cases, input.observations);
  if (output) {
    const folder = resolve(output);
    assert(relative(root, folder).startsWith(".."), "Use a fresh private directory");
    mkdirSync(folder);
    for (const [file, data] of Object.entries({ record: run, input, result, rows: result.rows })) {
      writeFileSync(join(folder, file + ".json"), JSON.stringify(data, null, 2) + "\n", {
        flag: "wx",
      });
    }
  }
  console.log(JSON.stringify(result.summary, null, 2));
  if (run.version === live.rules.基线.match(/[a-f0-9]{40}/)?.[0])
    console.log(decision({ current: result.summary.分数有理数 }));
}
