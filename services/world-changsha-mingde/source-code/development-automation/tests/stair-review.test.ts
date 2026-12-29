import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import * as nav from "../../frontend-web-ux/src/navigation";
import { levelY, schools, schoolAt } from "../../frontend-web-ux/src/school-plan";
import { wings } from "../../frontend-web-ux/src/site";
import { reviewStairs } from "../stair-review";

const root = resolve(import.meta.dir, "../../..");
const report = reviewStairs();
const wingsOf = (r: ReturnType<typeof reviewStairs>) => r.楼栋.flatMap((b) => b.楼翼);
const entries = wingsOf(report);
const stairsOf = (r: ReturnType<typeof reviewStairs>) => wingsOf(r).flatMap((w) => w.梯间);
const sectionsOf = (r: ReturnType<typeof reviewStairs>) => stairsOf(r).flatMap((s) => s.跨层);
const places = new Map(
  [...new Bun.Glob("test/dataset/*/地点.json").scanSync({ cwd: root })].map((path) => {
    const p: { 编号: string; 名称: string; 父地点: string | null } = JSON.parse(
      readFileSync(join(root, path), "utf8"),
    );
    return [p.编号, p] as const;
  }),
);

test("all modeled wings and unresolved buildings are covered without assigning an unlocated exam room", () => {
  expect(report.楼栋.map((b) => b.地点)).toEqual([
    "003",
    "004",
    "005",
    "011",
    "012",
    "013",
    "022",
    "023",
    "025",
    "026",
    "027",
    "028",
    "029",
    "080",
  ]);
  expect(report.核验方式).toContain("非实测");
  expect(report.楼栋.find((b) => b.地点 === "011")!.说明).toMatch(/六楼.*未定位/);
  const seen = new Set<string>();
  for (const b of report.楼栋) {
    expect(b.楼翼.length).toBeGreaterThan(0);
    for (const w of b.楼翼) {
      const place = places.get(w.地点)!;
      expect(place.父地点 ?? place.编号).toBe(b.地点);
      for (const id of w.关联地点) expect(places.has(id)).toBeTrue();
      const name = place.名称 === "黄兴图书馆" ? "图书馆" : place.名称;
      const shell = wings.find((source) => source[0] === name);
      expect(w.模型层数).toBe(shell?.[5] ?? null);
      if (shell) {
        expect(seen.has(name)).toBeFalse();
        seen.add(name);
        expect(w.说明).toContain("非实测");
      } else expect(["022", "080"]).toContain(w.地点);
      if (shell?.[6] === "class") continue;
      expect(w.说明).toContain("待核");
      expect(w.梯间).toEqual([]);
      expect(w).not.toHaveProperty("模型平面");
    }
  }
  expect(seen.size).toBe(wings.length);
  expect(entries).toHaveLength(wings.length + 2);
  expect(stairsOf(report)).toHaveLength(schools.length);
  expect(entries.find((w) => w.地点 === "053")!.关联地点).toEqual(["031"]);
  expect(entries.find((w) => w.地点 === "054")!.关联地点).toContain("039");
  expect(JSON.stringify(report)).not.toMatch(/实测坐标|真实位置|实际坐标/);
});

test("plans, floor endpoints and landing heights match the current teaching model in metres", () => {
  expect([report.版本, report.坐标系, report.单位]).toEqual([1, "MD-XZ-1", "米"]);
  for (const p of schools) {
    const wing = entries.find((w) => places.get(w.地点)!.名称 === p.name)!;
    if (!("模型平面" in wing)) throw Error("缺少楼翼平面 " + p.name);
    const shape = wing.模型平面;
    expect(shape.左).toBeLessThan(shape.右);
    expect(shape.前).toBeLessThan(shape.后);
    expect([shape.左, shape.右, shape.前, shape.后]).toEqual([p.left, p.right, p.face, p.rear]);
    expect(shape.开间).toEqual(p.sections.map((s) => ({ 左: s.a, 右: s.b, 用途: s.type })));
    const bays = shape.开间.filter((s) => s.用途 === "stair");
    expect(bays).toHaveLength(1);
    expect(wing.梯间).toHaveLength(bays.length);
    const stair = wing.梯间[0]!;
    expect(stair.编号).toBe(wing.地点 + "-A");
    expect(stair.地点).toBe(wing.地点 === "053" ? "032" : null);
    expect(stair.楼层).toHaveLength(p.n);
    expect(stair.跨层).toHaveLength(p.n - 1);
    for (const [i, f] of stair.楼层.entries()) {
      expect(f.层).toBe(i + 1);
      expect(f.走廊[1]).toBe(levelY(i));
      expect(f.走廊[2]).toBeGreaterThan(p.face);
      expect(f.走廊[2]).toBeLessThan(p.front);
      expect(f.上行口).toEqual(i === p.n - 1 ? null : [p.stair.up, levelY(i), p.stair.start]);
      expect(f.下行口).toEqual(i === 0 ? null : [p.stair.down, levelY(i), p.stair.start]);
      expect(f.朝向.includes("上楼")).toBe(Boolean(f.上行口));
      expect(f.朝向.includes("下楼")).toBe(Boolean(f.下行口));
      for (const point of [f.走廊, f.上行口, f.下行口]) {
        if (!point) continue;
        const [x, y, z] = point;
        expect(x).toBeGreaterThan(bays[0]!.左);
        expect(x).toBeLessThan(bays[0]!.右);
        expect(nav.canStand(x, z, y - nav.surface(x, z))).toBeTrue();
      }
    }
    for (const [i, c] of stair.跨层.entries()) {
      expect([c.从, c.至]).toEqual([i + 1, i + 2]);
      expect(c.平台).toEqual([p.stair.x, (levelY(i) + levelY(i + 1)) / 2, p.stair.landing]);
      expect([c.上行, c.下行, c.半层恢复]).toEqual(["通过", "通过", "通过"]);
    }
  }
});

test("each speed follows one continuous round trip per wing and reloads each landing both ways", () => {
  const actual: Array<[string, boolean, number]> = [];
  let run = false;
  let previous: nav.State | undefined;
  let turns = 0;
  const checked = reviewStairs({
    canStand: nav.canStand,
    move(st, dt, forward, right, lift, sprint = false) {
      const p = schoolAt(st.x, st.z)!;
      if (!previous || run !== sprint || schoolAt(previous.x, previous.z) !== p) {
        expect(previous?.rise ?? 0).toBe(0);
        expect(st.rise).toBe(0);
        turns++;
      } else if (previous.x !== st.x || previous.z !== st.z || previous.rise !== st.rise) {
        throw Error("复测中发生了瞬移");
      }
      run = sprint;
      nav.move(st, dt, forward, right, lift, sprint);
      previous = { ...st };
    },
    readSave(raw) {
      const st = nav.readSave(raw)!;
      const p = schoolAt(st.x, st.z)!;
      expect(st.flying).toBeFalse();
      expect(st.x).toBeCloseTo(p.stair.x, 5);
      expect(st.z).toBeCloseTo(p.stair.landing, 5);
      actual.push([p.name, run, st.rise + nav.surface(st.x, st.z)]);
      return st;
    },
  });
  const expected = stairsOf(checked).flatMap((stair) => {
    const name = places.get(stair.编号.split("-")[0]!)!.名称;
    const up = stair.跨层.map((c) => c.平台[1]);
    return [false, true].flatMap((run) =>
      [...up, ...up.slice().reverse()].map((y) => ({ name, run, y })),
    );
  });
  expect(turns).toBe(schools.length * 2);
  expect(previous?.rise).toBe(0);
  expect(actual).toHaveLength(expected.length);
  for (const [index, [name, run, y]] of actual.entries()) {
    expect([name, run]).toEqual([expected[index]!.name, expected[index]!.run]);
    expect(y).toBeCloseTo(expected[index]!.y, 5);
  }
});

test("a blocked sprint or changed reload cannot yield a passing review", () => {
  const blocked = reviewStairs({
    ...nav,
    move(st, dt, forward, right, lift, run) {
      if (!run) nav.move(st, dt, forward, right, lift, run);
    },
  });
  const denied = reviewStairs({ ...nav, canStand: () => false });
  const changed = reviewStairs({
    ...nav,
    readSave(raw) {
      const saved = nav.readSave(raw)!;
      return { ...saved, yaw: saved.yaw + 0.1 };
    },
  });
  for (const c of [...sectionsOf(blocked), ...sectionsOf(denied)])
    expect([c.上行, c.下行, c.半层恢复]).toEqual(["失败", "失败", "失败"]);
  for (const c of sectionsOf(changed)) expect(c.半层恢复).toBe("失败");
});

test("the model review is reproducible and every fingerprint matches local source bytes", () => {
  const paths = report.模型来源.map((r) => r.路径);
  for (const name of [
    "school-plan",
    "school-stairs",
    "gallery-plan",
    "site",
    "navigation",
    "progress",
    "south-bend",
    "gym-plan",
  ])
    expect(paths).toContain("source-code/frontend-web-ux/src/" + name + ".ts");
  expect(new Set(paths).size).toBe(paths.length);
  for (const source of report.模型来源) {
    expect(source.路径).toMatch(/^(source-code|data)\//);
    expect(source.路径).not.toContain("..");
    expect(source.SHA256).toBe(
      createHash("sha256")
        .update(readFileSync(join(root, source.路径)))
        .digest("hex"),
    );
  }
  expect(reviewStairs()).toEqual(report);
});
