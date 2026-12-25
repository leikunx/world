import { Layout, quarterTurn as Q, halfTurn as H, range, rad } from "./layout";
import { room, edge, panel, wallLight, glass, windowWall, ceiling, pull, wall } from "./room";
import { desk, chair, table, shelf } from "./furniture";

// VT024–026. The stack aisle is visible beyond the study pods. Each local
// reconstruction ends at the next wall; its relation to the other pods
// is not known in metres.
function outside(r: Layout, group: boolean) {
  const w = group ? 7.4 : 9.4,
    d = group ? 4.5 : 7.6;
  r.at(0, r.depth / 2 + d / 2, 0, () => {
    r.floor("tile", 0, 0, w, d);
    ceiling(r, w, d, 3.52, "oak");
    r.at(0, d / 2, H, () => windowWall(r, w, 3.5, 0.2));
    for (const side of [-1, 1]) {
      r.at((side * w) / 2, 0, -side * Q, () => wall(r, d, "chalk", 3.5));
      r.at((side * (w + r.width)) / 4, -d / 2, 0, () => wall(r, (w - r.width) / 2, "oak", 3.5));
    }
    r.box("oak", 0, (r.height + 3.52) / 2, -d / 2, r.width, 3.52 - r.height, 0.126);
    if (group) {
      range(3, 2.2, (u) => {
        desk(r, u, 1.68, 1.9, 0.65);
        for (const side of [-1, 1]) chair(r, u + side * 0.43, 1.03, H, "silver");
      });
    } else {
      range(4, 2.27, (x) => {
        const side = x > 0 ? 1 : -1;
        shelf(r, x, 0.45, 3.9, 2.12, 4, 6, "ivory", true, -side * Q);
        r.solid("ivory", x, 1.06, -1.61, 0.54, 2.12, 0.091);
        r.box("teal", x, 1.52, -1.665, 0.39, 0.145, 0.009);
        range(3, 0.021, (v) => r.box("silver", x, 1.52 + v, -1.67, 0.254, 0.009, 0.002));
        r.round("steel", x, 1.843, -1.666, 0.177, 0.015, Q);
        r.round("ivory", x, 1.843, -1.673, 0.153, 0.015, Q);
      });
    }
  });
}
export function carrel(id: string) {
  const group = id === "074",
    mirror = id === "073";
  // Local levels are relative to the panorama centres. The rear edge of
  // the 0.79 m writing surface is about 0.31 rad below the level horizon
  // at the estimated 1.6 m front wall. This is not a surveyed camera.
  const r = new Layout(id, group ? 3.2 : 3.04, group ? 4.28 : 3.23, group ? 3.04 : 2.74, 1.29);
  const W = r.width / 2,
    D = r.depth / 2;
  room(r, "porcelain", "plain", ["back"]);
  edge(r, "back", (w) => {
    if (group) {
      glass(r, 0, 0, 1.94, 2.72, 0, true);
      for (const s of [-1, 1])
        r.solid("chalk", (s * (w + 1.94)) / 4, r.height / 2, 0, (w - 1.94) / 2, r.height, 0.156);
      r.box("chalk", 0, 2.88, 0, 1.94, 0.32, 0.123);
      pull(r, -0.107, 0);
      pull(r, 0.107, 0);
    } else {
      const direction = mirror ? 1 : -1;
      glass(r, direction * 0.539, 0, w - 1.078, 2.74, 0, true);
      r.at(-direction * (W - 0.029), 0, 0, () => {
        r.box("iron", 0, 1.36, 0, 0.058, 2.72, 0.062);
        r.at(0, 0, direction * rad(82), () => {
          glass(r, direction * 0.511, 0, 1.022, 2.32, 0, true);
          pull(r, direction * 0.955, 0);
        });
      });
      r.box("iron", -direction * (W - 0.54), 2.335, 0, 1.08, 0.053, 0.06);
      r.box("glass", -direction * (W - 0.54), 2.54, 0, 1.08, 0.36, 0.012);
    }
  });
  outside(r, group);
  if (group) {
    for (const s of ["left", "right"] as const)
      edge(r, s, (w) => {
        panel(r, w, "veneer", s === "left", 0.83);
        r.box("ivory", 0.11, 0.55, 0.05, 0.139, 0.079, 0.017);
        for (const dx of [-0.021, 0.021])
          r.box("slate", 0.11 + dx, 0.55, 0.06, 0.007, 0.018, 0.005);
      });
    r.box("slate", 0, r.height - 0.018, -1.42, r.width - 0.25, 0.028, 0.132);
    range(5, 0.024, (v) =>
      r.box("silver", 0, r.height - 0.032, -1.42 + v, r.width - 0.235, 0.007, 0.007),
    );
    shelf(r, 0, -D + 0.17, r.width - 0.125, 0.78, 3, 2, "oak", false, 0, 0.32);
    table(r, 0, -0.243, 1.65, "linen", 0.78);
    for (const s of [-1, 1]) {
      chair(r, s * 0.53, -1.239, H, "graphite", "iron", true);
      chair(r, s * 1.018, 0.086, s * rad(74), "graphite", "iron", true);
    }
    r.station("VT026", 0.075, 0.943, rad(-1.9));
  } else {
    const side = mirror ? -1 : 1;
    // A tall viewport otherwise frames just the plaster above the cubbies.
    if (!mirror) r.portraitArrival = { yaw: rad(-41), pitch: rad(-21) };
    edge(r, mirror ? "right" : "left", (w) => panel(r, w, "veneer", true, 0.79));
    shelf(r, -side * 0.326, -D + 0.193, r.width - 0.68, 0.764, 3, 2, "oak", false, 0, 0.374);
    r.box("ash", -side * 0.321, 0.779, -D + 0.21, r.width - 0.66, 0.043, 0.428);
    r.at(side * (W - 0.348), 0, -side * Q, () => {
      desk(r, 0, 0, r.depth - 0.15, 0.686, "ash");
      r.box("steel", 0, 0.769, -0.16, 0.28, 0.011, 0.081);
      range(3, 0.072, (u) => r.box("rubber", u, 0.777, -0.16, 0.024, 0.006, 0.04));
      for (const sign of [-1, 1])
        chair(r, sign * 0.69, 0.488, rad(-sign * 3), "graphite", "iron", true);
      wallLight(r, side * 1.161, 1.18, -0.349);
    });
    r.station(
      mirror ? "VT025" : "VT024",
      mirror ? 0.092 : -0.13,
      mirror ? 0.069 : 0.012,
      mirror ? rad(-41) : rad(-1.2),
    );
  }
  return r;
}
