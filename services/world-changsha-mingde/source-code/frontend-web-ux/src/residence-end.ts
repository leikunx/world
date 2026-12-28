import { residenceCeiling, residenceStorey } from "./dorm-plan";
import { facade, pi, type Builder } from "./kit";
import type { Wing } from "./site";

const plaster = 0xebe8e1;
const concrete = 0xbeb7ad;
const sash = 0x49494a;

export function residenceGableSides(name: string, currentGround: boolean): readonly number[] {
  // 24ba3fa3bc09 looks east toward the north building's west wall.
  if (name === "学生宿舍北楼") return [-1];
  // The middle building's west crown and central glazing are visible above the dining hall.
  if (name === "学生宿舍中楼") return currentGround ? [-1, 1] : [1];
  // 2310117e590b looks west. 2dc9df03ab02 shows the south wall close up.
  return name === "学生宿舍南楼" ? [1] : [];
}

export function residenceGable(b: Builder, wing: Wing, height: number, rise: number, side: number) {
  const [name, x, z, width, depth, floors] = wing;
  const end = x + (side * width) / 2;
  const yaw = (side * pi) / 2;
  const f = facade(b, end, z, yaw);
  const windowWidth = Math.max(0.95, depth * 0.105);

  // The glazing and the pale joints sit on the existing brick end wall.
  // The entrance and interior below the gallery ceiling are built separately.
  for (const sign of [-1, 1]) {
    f(
      "block",
      concrete,
      sign * (windowWidth / 2 + 0.135),
      residenceCeiling,
      0.1,
      0.27,
      height - residenceCeiling,
      0.12,
    );
  }
  for (let floor = 1; floor < floors; floor++) {
    const y = floor * residenceStorey;
    f("block", concrete, 0, y + 0.05, 0.09, depth - 0.18, 0.13, 0.085);
    f("block", sash, 0, y + 0.3, 0.099, windowWidth, 2.54, 0.082);
    f("block", 0x58717b, 0, y + 0.42, 0.143, windowWidth - 0.16, 2.3, 0.03, "glass");
    f("block", sash, 0, y + 1.2, 0.165, windowWidth - 0.14, 0.065, 0.029);

    if (name === "学生宿舍南楼") {
      // The visible openings beside the bridge are on the north edge.
      const u = depth / 2 - 0.99;
      f("block", 0x8b8278, u, y + 0.93, 0.1, 0.9, 1.68, 0.083);
      f("block", concrete, u, y + 0.85, 0.141, 1.0, 0.11, 0.14);
    }
  }

  // Keep the three steps ahead of the main tile slope. Their depths and
  // heights follow the existing roof envelope on both building widths.
  const lower = height + 0.25;
  const first = height + 0.42 + rise * 0.33;
  const second = height + 0.42 + rise * 0.62;
  const top = height + rise + 0.54;
  f("block", plaster, 0, lower, 0.45, depth + 0.2, first - lower, 0.42);
  f("block", plaster, 0, first, 0.45, depth * 0.76, second - first, 0.42);
  f("block", plaster, 0, second, 0.45, depth * 0.48, top - second, 0.42);

  const archWidth = depth * 0.22;
  const sill = height + 0.42;
  const archRise = rise * 0.28;
  const spring = sill + archRise;
  f("block", sash, 0, sill, 0.67, archWidth, archRise, 0.019);
  b.add(
    "column",
    sash,
    end + side * 0.67,
    spring - 0.009,
    z,
    archWidth * 0.56,
    0.018,
    archRise * 2,
    yaw,
    "plain",
    pi / 2,
  );
  f("archband", 0x9b958b, 0, spring, 0.68, archWidth * 0.61, archRise + 0.045, 0.028);
  f("block", concrete, 0, sill - 0.09, 0.68, archWidth + 0.13, 0.09, 0.038);
}
