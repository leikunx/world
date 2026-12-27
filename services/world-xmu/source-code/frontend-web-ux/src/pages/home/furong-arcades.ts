import type { Campus } from "./campus";
import { approach } from "./campus-approaches";
import { arcadeBays, furongHouses, gardenGates } from "./furong-plan";
import { Finishes, fitOut } from "./interior-finish";
import { granite } from "./living-palette";
import { furongFourFixture } from "./furong-joinery";
import { walks } from "./walk-surfaces";

function entranceLanding(
  c: Campus,
  back: number,
  lip: number,
  width: number,
  height: number,
  stone: string,
) {
  const middle = (back + lip) / 2,
    depth = lip - back;
  c.support(0, height - 0.16, middle, width, 0.32, depth, stone);
  walks(c).landing(c, 0, middle, width, depth, c.base! + height);
}

export function furongArcades(c: Campus, hall: number) {
  const [, , , w, d] = furongHouses[hall - 1]!;
  const f = d / 2,
    half = w / 2,
    top = 0.515;
  const { count, bay } = arcadeBays(w);
  const base = c.base!,
    ground = walks(c);
  // Follow the recessed façade and the central projecting gatehouse.
  // A solid ring at the edge of the roof would seal both galleries.
  c.solid(0, -1.18, w, d - 2.36, 11.95);
  c.solid(0, f - 0.875, 11, 2.99, hall === 2 || hall === 3 ? 15.69 : 12.19);
  let lip = f + 0.86;
  if (hall === 3) {
    // The grille is recessed behind its jambs. Keep their separate depths
    // so the full upper course and threshold remain accessible.
    c.solid(0, f + 0.775, 4.37, 0.39, 3.84);
    for (const side of [-1, 1]) c.solid(side * 2.145, f + 0.881, 0.425, 0.47, 2.46);
    lip = f + 1.27;
    entranceLanding(c, f + 0.62, lip, 3.54, 0.22, granite);
  } else {
    c.solid(0, f + 0.85, 4.37, 0.54, 3.84);
  }
  if (hall === 2) {
    const { ox, oz, axis } = c;
    const end = c.project(-half, 0);
    c.place(end.x, end.z, axis - Math.PI / 2);
    c.solid(0, 0.28, 2.32, 0.58, 3.82);
    entranceLanding(c, 0.25, 0.8, 2.41, 0.45, "#ad9e88");
    approach(c, 0, 0.8, 1.46, 2.41, base + 0.45, 2, "#ad9e88");
    c.place(ox, oz, axis);
  }
  const skin = new Finishes();
  const name = "芙蓉" + hall + "号楼 · 连廊";
  const ring = (u: number, v: number): [number, number] => {
    const p = c.project(u, v);
    return [p.x, p.z];
  };
  c.game.areas.unshift({
    name,
    en: "Furong arcade",
    rebuilt: true,
    outline: [ring(-half, -f), ring(half, -f), ring(half, f + 4.69), ring(-half, f + 4.69)],
  });
  for (const side of [-1, 1]) {
    c.solid(side * (half - 5.51), f - 1, 11.02, 2.48, hall === 2 || hall === 3 ? 16.08 : 12.19);
    const a = side * 5.5,
      b = side * (half - 11);
    const l = Math.min(a, b),
      r = Math.max(a, b);
    // The existing Blender stone course is at 0.41 with thickness 0.21.
    // Keep its actual top, bay positions and openings in both tiers.
    ground.landing(c, (l + r) / 2, f - 1.13, r - l, 2.52, base + top, 1);
    ground.room(c, l, r, f - 2.39, f + 0.13, top, "连廊两端有台阶通向花园", { openAir: true });
    ground.wall(c, (l + r) / 2, f - 1.13, r - l, 2.52, base + 4.17, base + 11.82);
    skin.floor(c, l, r, f - 2.39, f + 0.13, top, hall === 4 ? "#c6ab97" : "#b2afa5", 0);
    for (let i = 0; i < count; i++) {
      const x = side * (5.5 + (i + 0.5) * bay),
        pier = x + (side * bay) / 2;
      c.solid(pier, f - 0.26, 0.61, 0.73, 11.99);
      if (i % 2 === 1) {
        fitOut(c, () => {
          if (hall === 4) furongFourFixture(c, x, f - 1.34);
          else {
            c.box(x, 4.074, f - 1.34, 1.19, 0.184, 0.345, "#50645d");
            c.box(x, 3.966, f - 1.34, 1.03, 0.04, 0.266, hall === 2 ? "#a7a28f" : "#fff3cc");
          }
        });
      }
    }
    for (const u of gardenGates(w)) {
      const { deck } = approach(c, side * u, f + 0.13, f + 2.37, 2.27, base + top, 3, "#af9e8b");
      deck.hint = name + " · 通花园";
      for (const k of [-1, 1]) {
        c.box(side * u + k * 1.19, 0.54, f + 0.23, 0.178, 1.04, 0.28, "#aa9782");
        c.box(side * u + k * 1.19, 1.09, f + 0.23, 0.241, 0.122, 0.323, "#ddd3bb");
        ground.wall(c, side * u + k * 1.19, f + 0.23, 0.22, 0.29, base - 0.09, base + 1.14);
      }
    }
  }
  skin.finish(c, name);
  approach(c, 0, lip, f + 2.59, 3.54, base + 0.22, 2, granite);
}
