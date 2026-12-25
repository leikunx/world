// Keep the baseline and each published score immutable. A new inventory can
// reuse independently recorded results only after revisions.mjs reconstructs
// the old contract. Supplemental comparisons live in a separate file.
import assert from "node:assert/strict";
import { linkedWalks } from "./revisions.mjs";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { fileHash } from "./verify-journeys.mjs";
import { restore } from "./replay.mjs";
import { summarize } from "./score.mjs";
import { verifyRooms } from "./verify-rooms.mjs";
import { collectSupplement, supplementalObservations } from "./verify-supplement.mjs";

const root = fileURLToPath(new URL("../../../../not-code/验收/", import.meta.url));
const archives = {
  paired: [
    "10-图书馆与泳池补证/75档同条件补测.json",
    "ed56eb3662f1707bb3170a4cc6eda80ca9300642c082620ec96a96f87a7329c0",
  ],
  first: ["首测/观测.json", "0676086fb44a7293705124d16057c23c2bc845dc832d2349ce10a3c804cc18cc"],
  corrected: [
    "01-球场与导向/线上同条件复核.json",
    "a550f8c3ae447ca306e905d968ba8bb3233a55e9b4bda0ff07bebd836ca71d9f",
  ],
  prior: [
    "线上-475258f24cea/观测.json",
    "18649428b499a077c58c9ec22431edc78ced21c915e8133a8e9fbd21679aa79b",
  ],
};
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
function pinnedArchive(key) {
  const [source, digest] = archives[key];
  const path = join(root, source);
  assert.equal(fileHash(path), digest, source);
  return read(path);
}
export function archivedProof() {
  return pinnedArchive("paired");
}
const identity = (row) => row.地点 + "/" + row.编号;
function roomsFor(live) {
  const set = new Set();
  for (const item of Object.values(live.supplement)) {
    for (const view of Object.values(item.取景)) set.add(view.场景);
    for (const check of Object.values(item.待补转实证)) {
      for (const trip of linkedWalks(check)) set.add(trip.场景);
    }
  }
  return [...set].sort();
}

function validateClient(folder, prior) {
  const path = join(folder, "dist/client");
  const manifest = {};
  function visit(dir) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, e.name);
      if (e.isDirectory()) visit(file);
      else {
        assert(e.isFile());
        manifest[relative(path, file)] = fileHash(file);
      }
    }
  }
  visit(path);
  const keys = Object.keys(manifest).sort();
  assert.equal(keys.length, prior.deployment.安装清单核对数);
  assert.equal(manifest["index.html"], prior.html);
  const digest = hash(Object.fromEntries(keys.map((k) => [k, manifest[k]])));
  assert.equal(digest, prior.deployment.客户端文件摘要);
  return digest;
}

// The original gallery turns and every walking leg must still agree. The
// extra stops on the tripod add a constant time offset before walking.
function matchWalk(current, original) {
  const { collisions, samples, evidence, ...data } = current;
  const { collisions: before, ...measurements } = original;
  assert.deepEqual(data, measurements);
  assert.equal(before.length, collisions.length);
  const shift = collisions[0].ms - before[0].ms;
  assert(shift >= 0 && Number.isSafeInteger(shift));
  for (const [i, hit] of collisions.entries()) {
    assert.deepEqual({ ...hit, ms: hit.ms - shift }, before[i]);
  }
}

function verifyPrior(proof, prior, live) {
  assert.equal(proof.source, archives.prior[1]);
  assert(Number.isFinite(Date.parse(proof.time)));
  for (const name of ["rooms.json", "local.json", "supplement.json"])
    assert(proof.evidence[name], name);
  for (const [key, digest] of Object.entries(proof.evidence))
    assert(/^[0-9a-f]{64}$/.test(digest), key);
  assert.equal(proof.version, prior.version);
  assert.equal(proof.html, prior.html);
  assert.equal(proof.client, prior.deployment.客户端文件摘要);
  assert.equal(proof.browser, prior.browser);
  assert.equal(proof.dataset, live.contract.sha256);
  assert.deepEqual(proof.rooms.map((s) => s.id).sort(), roomsFor(live));
  assert.deepEqual(
    Object.keys(proof.supplement.ratings).sort(),
    Object.keys(live.supplement).sort(),
  );
  let compared = 0;
  for (const room of proof.rooms) {
    const old = prior.rooms.find((s) => s.id === room.id);
    // The stored JSON has no distinct signed zero for sin(0).
    assert.deepEqual(JSON.parse(JSON.stringify(room.cameras)), old.cameras, room.id);
    matchWalk(room.walk, old.walk);
    const trace = "walk-" + room.id;
    assert(proof.evidence[trace] && prior.evidence[trace], trace);
    for (const key of prior.reviews[room.id].依据) {
      if (!key.startsWith(room.id + "-")) continue;
      assert(prior.evidence[key] && prior.evidence[key] === proof.evidence[key], key);
      compared++;
    }
  }
  return compared;
}

export function collectPrior(folder, live, ratings) {
  const prior = pinnedArchive("prior");
  const client = validateClient(folder, prior);
  const evidence = {},
    reviews = {},
    register = (k, v) => {
      assert(!Object.hasOwn(evidence, k) && /^[a-f0-9]{64}$/.test(v), k);
      evidence[k] = v;
    };
  const flags = {};
  for (const id of roomsFor(live)) {
    const rows = live.previous.cases.filter(
      (s) => s.地点 === id && ["可见属性", "同向图像", "往返实玩"].includes(s.判法),
    );
    const old = prior.reviews[id];
    flags[id] = [
      rows
        .map((s) => {
          if (old.通过.includes(s.编号)) return "+";
          if (old.失败.includes(s.编号)) return "-";
          assert(old.未验证.includes(s.编号), identity(s));
          return "?";
        })
        .join(""),
      old.说明,
    ];
  }
  const rooms = verifyRooms(folder, live, prior.html, prior.browser, register, reviews, flags);
  const supplement = collectSupplement(
    folder,
    live,
    prior.html,
    prior.browser,
    rooms,
    register,
    ratings,
  );
  const proof = {
    source: archives.prior[1],
    version: prior.version,
    html: prior.html,
    client,
    dataset: live.contract.sha256,
    browser: prior.browser,
    time: read(join(folder, "rooms/rooms.json")).time,
    rooms,
    supplement,
    evidence,
  };
  verifyPrior(proof, prior, live);
  return proof;
}

export function comparePrior(live, proof) {
  const prior = pinnedArchive("prior");
  const original = restore(prior, live.previous).observations;
  const before = summarize(live.previous.cases, original).summary;
  assert.equal(before.已证实分, prior.deployment.已证实分);
  const identical = verifyPrior(proof, prior, live);
  const extra = supplementalObservations(
    { ...proof, reviews: prior.reviews, floors: prior.floors },
    live,
  );
  assert.deepEqual(
    extra.map(identity).sort(),
    live.cases
      .filter((s) => s.补证版本)
      .map(identity)
      .sort(),
  );
  const byKey = new Map(original.map((o) => [identity(o), o]));
  const amendments = [];
  function correct(key, expected, status, note, evidence) {
    const o = byKey.get(key);
    assert(o && o.状态 === expected && evidence.every((k) => proof.evidence[k]), key);
    amendments.push({
      原记录: o,
      复核: { ...o, 状态: status, 说明: note, 证据: evidence.join("、") },
    });
    byKey.set(key, amendments.at(-1).复核);
  }
  // Both changes apply symmetrically. VT020 faces the new-books display,
  // whereas the original text calls it the circulation counter.
  correct(
    "071/视图-VT020",
    "通过",
    "未验证",
    "VT020 原取景画面右侧是新书展柜。与原断言所指服务台不一致，保留原断言待核。",
    ["071-VT020", "071-new-books", "071-circulation"],
  );
  correct(
    "071/环境-1",
    "未验证",
    "通过",
    "在原球心抬头补测，明亮线灯沿木纹顶面延伸至圆形开口周围。",
    ["071-VT020", "071-ceiling"],
  );
  for (const row of extra) {
    assert(!byKey.has(identity(row)), identity(row));
    byKey.set(identity(row), row);
  }
  const first = pinnedArchive("first"),
    corrected = pinnedArchive("corrected");
  assert.equal(first.version, corrected.version);
  assert.equal(first.html, corrected.html);
  const historical = [first, corrected].map((run) => {
    assert(!run.rooms && !run.floors);
    const original = restore(run, live.previous).observations;
    assert(!original.some((o) => extra.some((s) => identity(s) === identity(o))));
    const before = summarize(live.previous.cases, original).summary;
    const after = summarize(live.cases, original).summary;
    assert.deepEqual(before.分数有理数, after.分数有理数);
    return after;
  });
  const result = summarize(live.cases, [...byKey.values()]);
  return { historical, before, identical, amendments, extra, result };
}
