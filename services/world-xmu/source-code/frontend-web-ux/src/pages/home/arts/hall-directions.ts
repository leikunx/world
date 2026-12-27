import { frame, level, west, type Site } from "./frame";

// 426-步行往返. Wayfinding for the game, not a survey of physical signs.
// Under the slab the same XZ footprint is a driveway. Keep these inlays
// on the gallery storey and out of the movement and camera barriers.
export function hallDirections(s: Site) {
  const y = level(0);
  const green = "#294b49",
    gold = "#ffedbd";
  const strip = (x: number, z: number, w: number, d: number) => {
    s.box(x, z, w, d, y + 0.004, y + 0.009, "#98713c");
    s.box(x, z, w > d ? w : 0.038, d > w ? d : 0.038, y + 0.009, y + 0.012, "#e6c287");
  };
  // Join both doors before the first row of exhibits. Walk around
  // the stair enclosure to the ascending flight, never through it.
  // Both portals are on the right when approaching along the cloister.
  // Continue the inlay across the thresholds so the route reads edge-on.
  strip(7.39, 4.78, 18.054, 0.134);
  strip(5.24, 6.89, 0.134, 4.086);
  strip(16.35, 6.89, 0.134, 4.086);
  strip(15.22, 9, 20.094, 0.134);
  strip(25.2, 14, 0.134, 9.866);
  strip(27.5, 19, 4.734, 0.134);
  strip(29.8, 17.965, 0.134, 1.93);
  // Read from the courtyard, both doors, and the return walk. Each
  // double-sided board hangs above head height below the ceiling.
  function board(x: number, z: number, angle: number, h: number, front: string, back: string) {
    s.at(frame(west, x, z, angle));
    for (const side of [-1, 1]) s.box(side * 1.14, 0, 0.026, 0.026, h + 2.98, h + 3.65, "#59574f");
    s.box(0, 0, 3.26, 0.08, h + 2.47, h + 3.02, green);
    s.box(0, 0, 3.26, 0.085, h + 2.47, h + 2.508, "#bf9557");
    s.label(front, 0, 0.046, h + 2.754, 3.04, 0.4, 0, "transparent", gold);
    s.label(back, 0, -0.046, h + 2.754, 3.04, 0.4, Math.PI, "transparent", gold);
    s.at(west);
  }
  board(17.6, 5.12, -Math.PI / 2, y, "展厅  ·  音乐厅  →", "↑  方门  ·  大台阶");
  board(16.35, 10.63, Math.PI, y, "←  音乐厅  ·  东楼梯", "艺术广场  ↑");
  board(5.24, 10.63, Math.PI, y, "←  音乐厅  ·  东楼梯", "艺术广场  ↑");
  // The wall is at x=28 with a half thickness of 8 cm.
  s.label("音乐厅  ·  右转上楼  →", 27.908, 10.16, y + 1.87, 3.65, 0.56, -Math.PI / 2, green, gold);
  s.label("←  艺术广场  ·  出口", 25.2, 6.994, y + 2.27, 3.25, 0.48, 0, green, gold);
  board(25.2, 20.35, Math.PI, y, "←  音乐厅  ·  上楼", "↑  展厅出口");
  board(29.77, 17.47, 0, y, "↑  音乐厅", "展厅  →");
  board(33.22, 20.73, Math.PI, level(1), "音乐厅  →", "↓  展厅  ·  艺术广场");
}
