import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { room, edge, windowWall, wall } from "./room";
import { chair, desk, shelf, monitor } from "./furniture";
import { speaker, projector, leafDoor, drapes } from "./elements";

function recliner(r: Layout, f: string) {
  r.barrier(0, 0.02, 0.869, 0.877, 0, false, 1.189);
  r.box("black", 0, 0.092, 0, 0.725, 0.18, 0.739);
  r.box(f, 0, 0.282, 0, 0.739, 0.271, 0.781);
  r.oval(f, 0, 0.43, -0.072, 0.719, 0.173, 0.717);
  r.box(f, 0, 0.763, 0.308, 0.835, 0.826, 0.174, 0, 0.118);
  r.oval(f, 0, 1.102, 0.332, 0.896, 0.219, 0.205);
  r.oval(f, 0, 1.078, 0.214, 0.641, 0.219, 0.154);
  for (const s of [-1, 1]) {
    r.box(f, s * 0.365, 0.421, -0.02, 0.153, 0.592, 0.819);
    r.oval(f, s * 0.365, 0.703, -0.032, 0.155, 0.103, 0.826);
    r.oval(f, s * 0.381, 0.924, 0.31, 0.119, 0.604, 0.152, 0, 0.118);
    r.box("walnut", s * 0.365, 0.391, -0.433, 0.094, 0.474, 0.012);
  }
}
function cinema() {
  const r = new Layout("067", 8.71, 9.15, 3.854, 1.336);
  r.floor("carpet", 0, 0, r.width, r.depth);
  for (const side of ["front", "back", "left", "right"] as const)
    edge(r, side, (w) => wall(r, w, "curtain"));
  r.box("ivory", 0, r.height + 0.047, 0, r.width, 0.095, r.depth);
  range(7, 1.242, (x) => {
    r.box("black", x, r.height - 0.017, 0, 0.114, 0.031, r.depth);
    range(3, 2.891, (z) => r.box("lamp", x, r.height - 0.041, z, 0.07, 0.02, 0.266));
  });
  for (const s of [-1, 1]) {
    leafDoor(r, s * 4.285, -3.164, -s * Q, "birch", 1.075, true);
    range(3, 2.282, (z, i) => speaker(r, s * 4.22, 2.169 + i * 0.284, z + 0.683, -s * Q));
    speaker(r, s * 2.31, 3.012, 4.387, H);
  }
  r.solid("black", 0, 1.883, -4.484, 5.76, 3.207, 0.104);
  r.box("chalk", 0, 1.871, -4.426, 5.51, 2.984, 0.021);
  r.box("black", 0, 2.598, 4.499, 3.516, 0.996, 0.089);
  r.box("screen", 0, 2.596, 4.43, 3.32, 0.854, 0.067);
  projector(r, 0, 3.98, 0, 3.279);
  for (let i = 0; i < 4; i++) {
    const z = -0.986 + i * 1.391,
      level = i * 0.201;
    if (i) {
      r.floor("carpet", 0, z, r.width, 1.391, level);
      r.box("charcoal", 0, level / 2, z - 0.671, r.width, level - 0.012, 0.048);
      r.box("silver", 0, level + 0.002, z - 0.66, r.width, 0.006, 0.033);
    }
    for (const [j, x] of [-2.47, -0.95, 0.95, 2.47].entries()) {
      const f = ["scarlet", "citron", "scarlet", "brick", "citron"][(i * 3 + j) % 5]!;
      r.at(x, z, 0, () => recliner(r, f), level);
    }
  }
  r.floor("carpet", 0, 4.219, r.width, 0.721, 0.603);
  r.station("VT016", 0, 1.439, Q + rad(1), rad(-4), 0.402);
  return r;
}
function training() {
  const r = new Layout("068", 9.86, 9.94, 3.049, 1.344);
  room(r, "tile", "grid", ["back"]);
  edge(r, "back", (w) => windowWall(r, w, r.height, 0.226));
  range(5, 2.101, (u) => drapes(r, u, 4.788, 1.416, r.height, H));
  for (const sign of [-1, 1]) {
    const x = sign * 3.705;
    shelf(r, x, -4.714, 2.297, 2.961, 3, 6, "oak", false, 0, 0.446);
    speaker(r, sign * 2.433, 2.572, -4.62);
    edge(r, sign > 0 ? "right" : "left", () =>
      leafDoor(r, -sign * 3.728, 0.072, 0, "putty", 0.973, true),
    );
  }
  r.solid("rubber", 0, 1.685, -4.549, 4.838, 2.71, 0.145);
  r.box("#d0e0ea", 0, 1.677, -4.469, 4.746, 2.616, 0.045);
  r.box("steel", 0, 2.99, -4.455, 4.915, 0.078, 0.089);
  projector(r, 0, -0.033);
  desk(r, -2.047, -3.525, 1.489, 0.67, "ash", H, true);
  monitor(r, -2.047, -3.535, H);
  range(4, 1.736, (z) => {
    for (const s of [-1, 1]) {
      const x = 2.458 * s;
      const centre = z + 1.004;
      desk(r, x, centre, 3.583, 0.727, "birch", 0, true);
      for (const u of [-0.862, 0.862]) {
        monitor(r, x + u, centre - 0.041);
        for (const v of [-0.356, 0.356]) {
          const xc = x + u + v;
          chair(r, xc, centre + 0.684, rad((u + s) * 4), "putty", "silver");
          for (const side of [-1, 1]) {
            r.box("silver", xc + side * 0.228, 0.524, centre + 0.702, 0.025, 0.179, 0.026);
            r.box("putty", xc + side * 0.228, 0.615, centre + 0.691, 0.038, 0.041, 0.342);
          }
        }
      }
    }
  });
  r.station("VT017", 0.125, 1.471, Q - rad(13));
  return r;
}
export function screening(id: string) {
  return id === "067" ? cinema() : training();
}
