import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { floorChecks } from "./floor-cases.mjs";
import { fileHash } from "./verify-journeys.mjs";

// Location guidance supplies one fact per directory item. It is never
// evidence of physical access, furnishings, walls or floor material.
export function verifyFloors(folder, live, html, browser, register, reviews, notes) {
  const path = join(folder, "floors.json");
  const book = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(book.dataset, live.contract.sha256);
  assert.equal(book.html, html);
  assert.equal(book.browser, browser);
  assert.deepEqual(book.errors, []);
  assert.equal(book.hits.length, 6);
  assert.equal(book.records.length, 39);
  register("floors.json", fileHash(path));
  const known = new Map(floorChecks.map((c) => [c[0], c]));
  const outputs = new Map();
  for (const r of book.records) {
    const [id, q, name, building, level, ...tokens] = known.get(r.id);
    const isPhone = r.key.startsWith("phone-");
    const key = (isPhone ? "phone-" : "guide-") + id;
    assert.equal(r.key, key);
    assert.deepEqual(
      r.viewport,
      isPhone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    );
    assert.equal(q, r.query);
    assert(
      r.text.includes(name) &&
        r.text.includes(building + " · " + (level === "G" ? "G 地面层" : level + " 层")),
      key,
    );
    for (const term of tokens) {
      if (term.startsWith("@"))
        assert(r.marks.length && r.marks.every((m) => m.startsWith(term.slice(1))), key);
      else assert(r.text.includes(term), key + " " + term);
    }
    assert.equal(fileHash(join(folder, key + ".png")), r.sha256, key);
    register(key, r.sha256);
    if (!isPhone) outputs.set(id, r);
  }
  for (const [i, h] of book.hits.entries()) {
    const key = (h.viewport.width === 390 ? "phone" : "guide") + "-map-" + i;
    assert(h.title.includes({ G11: "学生活动中心", MBA: "李深静楼", 新书: "百姓大楼" }[h.q]));
    assert.equal(fileHash(join(folder, key + ".png")), h.sha256);
    register(key, h.sha256);
  }
  assert.equal(outputs.size, known.size);
  assert.equal(Object.keys(notes).length, known.size);
  for (const [id, r] of outputs) {
    const p = live.index.地点.find((p) => p.编号 === id);
    const specs = live.cases.filter((s) => s.地点 === id && s.等级 !== "E" && !s.补证版本);
    assert(
      p?.类型 === "导向" &&
        specs.length === 1 &&
        specs[0].编号 === "空间-1" &&
        specs[0].等级 === "B",
    );
    const [status, explanation] = notes[id];
    assert(!reviews[id] && ["通过", "失败", "未验证"].includes(status) && explanation.trim());
    reviews[id] = {
      通过: [],
      失败: [],
      未验证: [],
      依据: book.records.filter((v) => v.id === id).map((v) => v.key),
      说明: explanation,
    };
    reviews[id][status].push("空间-1");
  }
  return book.records.map(({ id, key, query, marks, text }) => ({ id, key, query, marks, text }));
}
