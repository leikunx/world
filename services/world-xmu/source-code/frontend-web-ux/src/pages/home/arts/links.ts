import { PlaneGeometry } from "three";
import { artsBox } from "./finish";
import { frame, north, level, pitch, Site, floorID, trim, ivory, type Frame } from "./frame";
import type { Furnish } from "./school";
import { smallHallSeats } from "./seats";

// The dark, high strip reads from outside. Single-sided glazing keeps the
// interior view clear and a continuous physical barrier spans both reveals.
const strip = new PlaneGeometry();
strip.userData.finish = artsBox.userData.finish;

// An open walkway between two real openings. Overlap each threshold on
// the skew, but keep the barrier back from the corner where the user turns.
function passage(s: Site, p: Frame, len: number, w: number, y: number, i: number, title: string) {
  s.at(p);
  s.slab(-w / 2, w / 2, 0, len, y - 0.008, floorID(i), "#d6d2c6", 0.32);
  s.zone(-w / 2, w / 2, 0, len, y - 0.008, title, undefined, true);
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - 0.092);
    s.vertical(x, 0, len, y, 0.6);
    s.box(x, len / 2, 0.33, len, y - 0.49, y - 0.04, ivory);
  }
}
function links(s: Site) {
  s.at(north, "418 斜桥");
  for (let i = 0; i < 4; i++) {
    const y = level(i);
    passage(s, frame(north, 51.5, -7.58, -Math.PI / 2), 8.5, 3.16, y, i, "A — D · 东翼连廊");
    passage(s, frame(north, 41.435, -36), 3, 3.13, y, i, "B — C · 琴房转廊");
  }

  // Recruitment footage at 10.4 s and 65.12 s shows one enclosed bridge,
  // with the sign on the southwest face. The courtyard photo shows its rear.
  const dx = 20,
    dz = 18.5,
    length = Math.hypot(dx, dz),
    slope = dx / dz,
    half = 3.32 / 2,
    wall = 0.19,
    axis = half - wall / 2,
    y = level(3),
    roof = level(4) - 0.024,
    sill = y + 1.74,
    head = y + 2.31;
  s.at(frame(north, -23.5, -36, Math.atan2(dx, dz)));
  // Overlap both skew thresholds at walking level. The side faces meet the
  // wing openings individually, leaving the full passage clear at either end.
  const overlap = half * slope + 0.06;
  s.slab(-half, half, -overlap, length + overlap, y - 0.008, floorID(3), "#d6d2c6", 0.32);
  s.zone(-half, half, -overlap, length + overlap, y, "A — F · 四层题名斜桥");
  for (const side of [-1, 1]) {
    const x = side * axis;
    const start = slope * x - 0.13;
    const run = length + 0.26;
    const z = start + run / 2;
    const band = side * (half - 0.036);
    s.wall(x, z, wall, run, y - 0.39, sill);
    s.wall(x, z, wall, run, head, roof - 0.22);
    s.block(x, z, wall, run, sill, head);
    s.c.add(
      strip,
      x,
      (sill + head) / 2,
      z,
      run - 0.09,
      head - sill,
      0.032,
      "#2c465e",
      (side * Math.PI) / 2,
    );
    for (const h of [sill + 0.038, head - 0.038])
      s.box(x + side * 0.036, z, 0.051, run, h - 0.021, h + 0.021, "#384549");
    s.box(band, z, 0.093, run, sill - 0.045, sill + 0.024, trim);
    s.box(band, z, 0.077, run, head - 0.021, head + 0.044, trim);
    s.box(band, z, 0.085, run, y - 0.39, y - 0.315, trim);
    for (let i = 0; i <= 18; i++) {
      const u = start + 0.045 + ((run - 0.09) * i) / 18;
      s.box(x, u, wall, 0.09, sill, head, ivory);
    }
    const parapet = roof + (side < 0 ? 0.3 : 0.67);
    s.box(x, z, 0.145, run, roof, parapet - 0.036, ivory);
    s.box(x, z, 0.18, run, parapet - 0.036, parapet, trim);
  }
  s.roof(-half - 0.09, half + 0.09, -overlap - 0.09, length + overlap + 0.09, roof, "#ab7062");
  for (let i = 1; i <= 8; i++) s.box(0, (length * i) / 9, 3.27, 0.146, y - 0.51, y - 0.32, trim);

  const faceStart = -slope * axis;
  const finish = s.c.finishKey;
  s.c.finishKey = "arts";
  s.label(
    "厦　门　大　学　艺　术　教　育　学　院",
    -half - 0.009,
    faceStart + length * 0.39,
    y + 0.81,
    17.1,
    1.03,
    -Math.PI / 2,
    "transparent",
    "#877a60",
  );
  s.c.finishKey = finish;
  // The two halves of the triangle leave a pale slot down its centre.
  for (let i = -18; i <= 18; i++) {
    const u = i * 0.07;
    if (!i) continue;
    const h = 1.55 * (1 - Math.abs(u) / 1.34);
    s.box(
      -half - 0.016,
      faceStart + length * 0.83 + u,
      0.03,
      0.07,
      y - 0.13,
      y - 0.13 + h,
      i < 0 ? "#b29e79" : "#a8926e",
    );
  }
}

// The north–south inner return leaves daylight on both sides. The original
// small hall has its own stage and entrance, well away from the southern hall.
function inner(s: Site, detail: Furnish) {
  s.at(north, "419 B楼");

  for (let i = 0; i < 4; i++) {
    const y = level(i);
    s.slab(39.87, 43, -33, -17.5, y, floorID(i));
    s.vertical(42.89, -33, -17.5, y, 0.68);
    s.zone(39.87, 43, -33, -17.5, y, "B 楼转廊 · 北往 C 楼琴房 / 南往 A 楼", undefined, true);
    const hall = i < 2;
    s.at(frame(north, 39.87, -25.25, Math.PI / 2), hall ? "425 小厅" : "419 B楼");
    const center = hall ? -4.81 : 0;
    s.span(-7.75, 7.75, 0, y, y + pitch, hall && i === 1 ? [] : [[center, 1.91]]);
    if (i !== 1)
      s.label(
        hall ? "小音乐厅 · 听音视唱" : "B 楼  ·  合奏教室",
        center,
        0.115,
        y + 2.96,
        2.99,
        0.516,
        0,
        "#754939",
        "#fff8eb",
      );
    if (i !== 1) {
      s.slab(-7.75, 7.75, -9.24, 0, y, floorID(i), hall ? "#8b9088" : trim);
      s.zone(
        -7.75,
        7.75,
        -9.24,
        0,
        y,
        hall ? "小音乐厅 · 听音视唱" : "B" + (i + 1) + "01 · 合奏教室",
        hall ? undefined : "B" + (i + 1) + "01",
      );
      if (!hall)
        detail({ axes: s.axes, id: "B" + (i + 1) + "01", use: "seminar", w: 15.5, d: 9.2, y });
    }
    s.at(north);
    for (const z of [-32.9, -17.6]) s.wall(35.25, z, 9.28, 0.19, y, y + pitch);
    if (hall) s.wall(30.75, -25.25, 0.24, 15.52, y, y + pitch, "#b28a62");
    else {
      s.at(frame(north, 30.75, -25.25, -Math.PI / 2));
      s.windows(-7.75, 7.75, 0, y, y + pitch, 8);
      s.at(north);
    }
    for (const z of [-32.86, -27.78, -22.68, -17.7]) s.wall(42.85, z, 0.3, 0.31, y, y + pitch);
    s.box(42.925, -25.25, 0.28, 15.6, y + pitch - 0.395, y + pitch, ivory);
  }
  s.roof(30.56, 43.23, -33.25, -17.5, level(4));
  s.wall(36.82, -25.25, 12.34, 15.46, -0.6, level(0) - 0.1, trim);
  s.at(north, "425 小厅");
  const y = level(0);
  s.box(35.26, -32.76, 8.91, 0.21, y, y + 7.52, "#a76e49");
  // Low, stepped dais and two independent aisles.
  s.slab(30.95, 39.73, -32.8, -30.33, y + 0.36, 2, "#d9ab72", 0.36);
  s.slab(30.95, 39.73, -30.33, -29.98, y + 0.18, 2, "#cd9861", 0.18);
  s.box(35.24, -32.433, 6.37, 0.04, y + 1.42, y + 4.25, "#94babc");
  s.wall(33.27, -31.89, 0.81, 0.61, y + 0.36, y + 1.51, "#793e2c");
  smallHallSeats(s);
  s.box(35.26, -25.25, 8.79, 15.28, y + 5.6, y + 5.71, "#eeeada");
}
export function campusLinks(s: Site, detail: Furnish) {
  links(s);
  inner(s, detail);
}
