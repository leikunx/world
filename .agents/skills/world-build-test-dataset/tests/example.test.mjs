import { expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { check } from "../scripts/check.mjs";

test("目录指南中的 JSON 可以直接组成三视角地点", () => {
  const doc = readFileSync(new URL("../references/example.md", import.meta.url), "utf8");
  const service = mkdtempSync(join(tmpdir(), "world-guide-"));
  try {
    const base = join(service, "test/dataset");
    const place = join(base, "001-示例楼");
    function put(path, data) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, data);
    }
    const blocks = [...doc.matchAll(/^### (.+\.json)\r?\n\r?\n```json\r?\n([\s\S]*?)\r?\n```/gm)];
    expect(blocks).toHaveLength(17);
    for (const [, path, data] of blocks) {
      expect(path).toMatch(/^[\p{Script=Han}0-9a-z/-]+\.json$/u);
      put(join(path.startsWith("test/") ? service : place, path), JSON.stringify(JSON.parse(data)));
    }
    put(join(place, "README.md"), doc.split("### README.md")[1].split("###")[0].trim());
    const views = {
      正面: [[160,200,480,400],[360,480,80,120]],
      右侧: [[240,200,320,400],[280,320,80,80],[440,320,80,80]],
      俯视: [[160,240,480,320]],
    };
    for (const [name, rectangles] of Object.entries(views)) {
      const shapes = rectangles.map(([x,y,w,h], i) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${i ? "black" : "silver"}"/>`);
      put(join(service, "not-code/resources", name + ".svg"),
        `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800">${shapes.join("")}</svg>`);
    }
    expect(check(base)).toEqual([{地点:"001-示例楼", 视角:3}]);
  } finally {
    rmSync(service, {recursive:true, force:true});
  }
});
