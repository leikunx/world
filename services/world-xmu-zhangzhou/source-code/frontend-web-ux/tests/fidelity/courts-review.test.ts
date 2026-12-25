import { expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addendum, extraPose, overlay, supplementalViews, type PoseInput } from "./addendum";
import { assess, base } from "./assessment";
import { dataset, hash, service } from "./dataset";
import { crossing, key } from "./score";

const previous = join(base, "../0c6ecc94d9a5");
const control = previous + "-v5";
const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));

test("the fifth evidence review links each new fact to public footage without changing an exam item", () => {
  const data = dataset();
  const prev = addendum(data, "v4");
  const next = addendum(data, "v5");
  expect(next.hash).toBe("701c886bc105421ef2b29c7bdc504011128983ad8f68f7c768e789ff81c858d4");
  expect(next.changes.slice(0, prev.changes.length)).toEqual(prev.changes);
  const added = next.changes.slice(prev.changes.length);
  const updates = new Map(added.map((e) => [e.固定项, e]));
  expect(added).toHaveLength(37);
  expect(updates.size).toBe(37);
  expect(next.expected.map(key)).toEqual(prev.expected.map(key));
  const imageSet = read(join(service, "not-code/resources/校园风光/教学生活区和运动设施复核.json"));
  const pages = new Map<string, string[]>();
  const links = new Map<string, string>();
  const pics = new Map<string, string[]>();
  for (const p of imageSet.网页) {
    expect(p.地址.startsWith("https://")).toBe(true);
    expect(p.署名.trim()).toBeTruthy();
    expect(p.访问).toBeTruthy();
    expect(p.可核事实与限制.trim()).toBeTruthy();
    for (const id of p.地点) expect(data.places.has(id)).toBe(true);
    pages.set(p.编号, p.地点);
    links.set(p.编号, p.地址);
  }
  expect(pages.size).toBe(57);
  expect(new Set(links.values()).size).toBe(55);
  for (const r of imageSet.图片) {
    expect(links.get(r.来源)).toBe(r.查阅);
    expect(r.说明.trim()).toBeTruthy();
    expect(r.原图摘要).toMatch(/^[0-9a-f]{64}$/);
    if (r.编号 === "EW86-01") {
      expect(r.附件).toBe("漳州校区道路平面图.jpg");
      expect(r.等级).toBe("B");
    } else expect(r.取样 || Number.isInteger(r.元素)).toBeTruthy();
    expect(pics.has(r.编号)).toBe(false);
    pics.set(r.编号, pages.get(r.来源)!);
  }
  expect(pics.size).toBe(271);
  for (const [i, item] of next.expected.entries()) {
    const old = prev.expected[i]!;
    const change = updates.get(key(item));
    if (!change) {
      expect(item).toEqual(old);
      continue;
    }
    expect(old.等级).toBe("E");
    expect(item.等级).toBe("A");
    expect(["结构", "材质"]).toContain(item.维度);
    expect({ ...old, 来源: item.来源, 等级: item.等级 }).toEqual(item);
    for (const ref of change.参照) expect(pics.get(ref.编号)).toContain(item.地点);
  }
  const layer = read(join(service, "test/supplements/v5/证据复核.json"));
  const copy = { ...data, expected: prev.expected };
  expect(overlay(copy, layer)).toEqual(next.expected);
  expect(() => overlay(copy, { ...layer, 继承: undefined })).toThrow();
  layer.条目[0].参照[0].sha256 = "0".repeat(64);
  expect(() => overlay(copy, layer)).toThrow();
}, 30000);

test("only scheduled views use night lighting, and all earlier camera inputs stay fixed", () => {
  const { version } = dataset();
  const prior = supplementalViews(version, "v4");
  const next = supplementalViews(version, "v5");
  expect(next.digest).toBe("8182605083293fe927a286de9aa5ed65758c9b507ec0f7d1ad486b4deff6d94f");
  expect(hash(readFileSync(join(service, "test/supplements/v5/补充视角.json")))).toBe(
    "2527f83c69bb0220c64fd3feab1844ab3870dab6bb13682349091e455e732510",
  );
  expect(Object.keys(next.schedule)).toHaveLength(115);
  for (const [id, list] of Object.entries(prior.schedule))
    expect(next.schedule[id]?.slice(0, list.length)).toEqual(list);
  const full = Object.values(next.schedule).flat();
  expect(full).toHaveLength(416);
  const nights = full.filter((v) => extraPose(v).dusk === 2);
  expect(nights.map((a) => a[0]).sort()).toEqual(["court-night", "lamp-three", "southern-line"]);
  const broken = structuredClone(nights[0]) as PoseInput;
  Object.assign(broken, { 5: "其他" });
  expect(() => extraPose(broken)).toThrow();
}, 30000);

test("the 75 release gains six observations under the same evidence used on the next build", () => {
  const prior = assess(previous),
    current = assess(control);
  expect(current.清单).toBe(prior.清单);
  expect(current.版本).toBe(prior.版本);
  expect(current.路线).toEqual(prior.路线);
  expect(current.全校).toMatchObject({
    应验: 1380,
    有现实依据: 1207,
    已测: 1183,
    通过: 1043,
    失败: 140,
    未验证: 197,
    模型: { 应验: 690, 通过: 538 },
  });
  expect(current.关键阻断).toEqual([]);
  expect(crossing(current, 75, true).候选档位).toBeNull();
  const added = [];
  for (const [i, row] of current.明细.entries()) {
    const before = prior.明细[i]!;
    if (before.等级 === row.等级) expect(row.状态).toBe(before.状态);
    else if (row.状态 === "通过") added.push(key(row));
  }
  expect(added).toEqual([
    "029/材质01",
    "031/材质02",
    "032/材质01",
    "078/材质01",
    "079/材质02",
    "104/材质01",
  ]);
}, 30000);

test("a new candidate cannot select v4 or skip a supplementary view", () => {
  const dir = mkdtempSync(join(tmpdir(), "zz-v5-"));
  try {
    cpSync(previous, dir, { recursive: true });
    const path = join(dir, "取证.json");
    const record = read(path);
    record.revision = "a".repeat(64);
    writeFileSync(path, JSON.stringify(record));
    expect(() => assess(dir)).toThrow("新版本须使用 v5");
    cpSync(control, dir, { recursive: true });
    const current = read(path);
    current.extra.groups[0].count--;
    writeFileSync(path, JSON.stringify(current));
    expect(() => assess(dir)).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
