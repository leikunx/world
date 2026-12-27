import { arcPoint, artsSteps, fan, gateFrame, westRuns } from "../arts-plan";
import { disk, post } from "../campus";
import { canopy, flowers } from "../plants";
import { courtStone, plazaEdge } from "./arc-stone";
import { cheeks } from "./cheeks";
import { artsBox } from "./finish";
import { base, ivory, plaza, type Site, steel, trim } from "./frame";

function doorway(s: Site) {
  s.at(gateFrame, "414 广场");
  for (const sign of [-1, 1]) {
    const x = sign * 3.25;
    s.wall(x, 0, 0.72, 1.05, plaza, plaza + 4.77, ivory);
    s.box(x, 0, 0.795, 1.108, plaza, plaza + 0.42, "#b5b4ae");
    s.box(x, 0.53, 0.414, 0.023, plaza + 0.412, plaza + 3.78, "#dcdcd4");
  }
  s.box(0, 0, 7.28, 1.08, plaza + 3.78, plaza + 4.83, ivory);
  s.box(0, 0, 7.35, 1.137, plaza + 4.822, plaza + 4.895, trim);
  s.label("ART COLLEGE OF XIAMEN UNIVERSITY", -0.68, 0.551, plaza + 4.565, 5.44, 0.285);
  s.label("厦门大学艺术学院", -0.938, 0.554, plaza + 4.087, 4.84, 0.568);
  for (const x of [-2.01, -0.67, 0.67, 2.01]) {
    s.c.add(disk, x, plaza + 3.768, 0, 0.131, 0.029, 0.131, steel);
    s.c.add(disk, x, plaza + 3.746, 0, 0.092, 0.019, 0.092, "#fff4d1");
  }
  s.zone(
    -4.24,
    4.14,
    -2.27,
    3.38,
    plaza,
    "方门 · 左上石阶往 A 楼，右转经展厅到音乐厅",
    undefined,
    true,
  );
}
export function entryStairs(s: Site) {
  s.at(fan, "413 台阶");
  for (const { shape, color } of courtStone()) {
    shape.userData.finish = artsBox.userData.finish;
    s.c.add(shape, 0, 0, 0, 1, 1, 1, color);
  }
  for (const b of westRuns) {
    const deck = s.floor.arcFlight(
      { ...b, x: fan.x, z: fan.z },
      base + (b.at + b.count) * artsSteps.rise,
      artsSteps.rise,
      b.count,
    );
    deck.hint = b.count ? "艺术学院 · 弧形大台阶" : "西院 · 中间歇台";
  }
  // Roundoff along a chord must not create a slit at the last riser.
  s.floor.terrace(
    plazaEdge.map(({ x, z }, i) =>
      i > 48 ? [x, z] : [x + (x - fan.x) * 0.00019, z + (z - fan.z) * 0.00019],
    ),
    base + plaza,
    2,
  );
  if (!s.c.scene.userData.artSection) {
    const upper = westRuns[2];
    for (let i = 1; i < upper.count; i += 2) {
      const p = arcPoint(upper, (i + 0.5) / upper.count, 0.939);
      const x = p.x - fan.x,
        z = p.z - fan.z,
        y = (upper.at + i + 1) * artsSteps.rise;
      s.c.add(post, x, y + 0.145, z, 0.165, 0.29, 0.16, "#994926");
      s.c.add(canopy, x, y + 0.36, z, 0.59, 0.53, 1, "#788841", 0.62 * i);
      s.c.add(
        flowers,
        x,
        y + 0.49,
        z,
        0.54,
        0.43,
        1,
        i % 4 === 1 ? "#c14441" : "#c76595",
        0.62 * i,
      );
    }
  }
  cheeks(s);
  doorway(s);
}
