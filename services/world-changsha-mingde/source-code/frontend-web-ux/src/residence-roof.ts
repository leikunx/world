import { laterBend } from "./edition";
import { dormer } from "./north-residence";
import type { Residence } from "./dorm-plan";
import type { Builder } from "./kit";

// Repeated raised covers on each roof slope, measured from the west gable.
// The southern row stops or shifts where an upper connector meets the eaves.
// They convey roof relief only. None identifies a staircase.
const longRow = [5.8, 17.9, 33.9, 46, 58.4];
const staffRow = [3.9, 12.4, 24.2, 32.6];
const covers: Record<string, number[][]> = {
  学生宿舍北楼: [
    [...longRow, 70.6, 82.6, 94.6],
    [...longRow, 70.6, 94.6],
  ],
  学生宿舍中楼: [
    [...longRow, 70.6],
    [...longRow, 77.8],
  ],
  学生宿舍南楼: [longRow, longRow],
  教师公寓: [staffRow, staffRow],
};

export function residenceRoof(
  b: Builder,
  home: Residence,
  z: number,
  depth: number,
  height: number,
  rise: number,
) {
  const radius = (depth + 1.01) / 2;
  const length = home.narrow ? 2.65 : 4.12;
  const center = radius * 0.54;
  const top = (distance: number) => height + 0.42 + (rise * (1 - distance / radius)) / 0.976;
  const bottom = top(center + length / 2) - 0.16;
  const lid = top(center - length / 2) + 0.17;
  for (const [row, offsets] of covers[home.name]!.entries()) {
    const sign = row ? 1 : -1;
    for (const dx of offsets) {
      const x = home.left + dx,
        v = z + sign * center;
      if (laterBend && home.name === "学生宿舍北楼") {
        dormer(b, x, v, sign, length, bottom, lid);
        continue;
      }
      b.box(0x93887c, x, bottom, v, 2.86, lid - bottom, length, 0, "stone");
      b.add("coping", 0xb5afa2, x, lid - 0.065, v, 3.12, 0.16, length + 0.24);
      if (!b.low)
        b.box(0x514d47, x, lid - 0.39, v + sign * (length / 2 + 0.014), 2.48, 0.26, 0.059);
    }
  }
  if (laterBend && home.name === "学生宿舍中楼") {
    // The daylight aerials show a small projection just north of the ridge,
    // between the second and third dormers from the west.
    const distance = 1.1;
    const projectionDepth = 0.94;
    const base = top(distance + projectionDepth / 2) - 0.16;
    const exposedTop = top(distance) + 0.42;
    b.box(
      0x625f5a,
      home.left + 27,
      base,
      z - distance,
      1.12,
      exposedTop - base,
      projectionDepth,
      0,
      "stone",
    );
  }
}
