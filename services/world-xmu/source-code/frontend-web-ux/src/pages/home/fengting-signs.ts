import type { Campus } from "./campus";
import { fengtingReferenceKey, fengtingSignSites } from "./fengting-front";

export function buildFengtingSigns(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, finishKey, rooftop } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  for (const { front, base: grade, height, depth, width, panelHeight } of fengtingSignSites) {
    const reference = front.key === fengtingReferenceKey;
    c.place(front.x, front.z, front.yaw);
    c.base = grade;
    c.box(0, height, depth - 0.018, width + 0.08, panelHeight + 0.027, 0.03, "#a58d6e");
    c.sign(
      reference ? "丰庭 6 · 方向参考" : front.name.replace(/(\d)$/, " $1"),
      0,
      height,
      depth,
      width,
      panelHeight,
      reference ? "#263f38" : "#443429",
      "#fff2d1",
      0,
      reference ? "丰庭6 · 方向参考" : front.name + " · 门牌",
    );
  }
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.finishKey = finishKey;
  c.rooftop = rooftop;
}
