// Exchange centre, VT197. Keep the two dining aisles distinct from the
// service island, with its black stone upstand and illuminated rack.
import { type Layout, range, halfTurn as H } from "./layout";
import { chamber, curtainWindow, downlights, cafeChair } from "./exchange";
import { edge } from "./room";
import { leafDoor } from "./elements";

function table(r: Layout, x: number, z: number, long: boolean) {
  r.at(x, z, 0, () => {
    const w = long ? 1.68 : 0.893;
    r.barrier(0, 0, w, 0.886, 0, false, 0.752);
    r.box("travertine", 0, 0.724, 0, w, 0.066, 0.886);
    r.box("bronzeOak", 0, 0.669, 0, w - 0.037, 0.045, 0.843);
    range(long ? 2 : 1, 0.811, (u) => {
      r.box("iron", u, 0.329, 0, 0.143, 0.659, 0.143);
      r.box("slat", u, 0.029, 0, 0.539, 0.058, 0.548);
      for (const s of [-1, 1]) cafeChair(r, u, s * 0.679, s > 0 ? H : 0, "saddle");
    });
  });
}
export function allDay(id: string) {
  const r = chamber(id, 16.6, 22.4, 3.624, "smokingMarble", ["left", "back"]);
  edge(r, "left", (w) => curtainWindow(r, w, false));
  edge(r, "back", (w) => curtainWindow(r, w, false));
  r.at(4.933, -3.915, 0, () => {
    r.solid("iron", 0, 0.514, 0, 2.512, 1.028, 10.18);
    r.box("slat", 0, 1.056, 0, 2.577, 0.066, 10.247);
    r.box("bronzeOak", 0, 3.358, 0, 2.668, 0.522, 10.274);
    for (const s of [-1, 1]) {
      r.box("warm", s * 1.384, 3.492, 0, 0.033, 0.053, 10.25);
      r.box("warm", s * 1.315, 3.078, 0, 0.088, 0.037, 10.205);
      r.box("bronzeOak", s * 1.137, 2.543, 0, 0.311, 0.059, 9.902);
      range(31, 0.316, (z) => r.box("oak", s * 1.351, 3.265, z, 0.038, 0.377, 0.056));
      range(6, 1.82, (z) => r.box("steel", s * 1.159, 2.832, z, 0.026, 0.552, 0.047));
      range(8, 1.231, (z) => {
        r.round("steel", s * 0.904, 1.146, z, 0.577, 0.126);
        r.oval("silver", s * 0.904, 1.25, z, 0.56, 0.168, 0.558);
        r.round("iron", s * 0.904, 1.369, z, 0.116, 0.102);
      });
    }
  });
  for (const x of [-5.933, -2.071, 1.823, 5.772]) {
    for (const z of [-8.718, -5.038, -1.362, 2.41, 6.078, 9.191]) {
      if (x > 4 && z < 2) continue;
      table(r, x, z, x > 0 || z === 2.41);
    }
  }
  for (const x of [-4.213, 2.751]) {
    for (const z of [-6.879, 0.485, 7.852]) {
      r.solid("travertine", x, 1.81, z, 1.035, 3.62, 1.174);
      r.box("slat", x, 0.049, z, 1.052, 0.093, 1.185);
    }
  }
  range(4, 5.76, (z) => r.solid("travertine", -7.945, 1.812, z, 0.707, 3.624, 1.183));
  for (const side of [-1, 1]) {
    leafDoor(r, -0.132 + side * 0.533, -11.106, 0, "honeyOak", 1.032);
    r.box("bronzeOak", -0.132 + side * 1.126, 1.37, -11.086, 0.093, 2.74, 0.137);
  }
  r.box("mint", -0.132, 2.482, -11.087, 0.417, 0.162, 0.083);
  r.box("bronzeOak", 0.563, 3.532, -4.92, 5.574, 0.181, 12.502);
  range(2, 5.624, (x) => r.box("warm", 0.563 + x, 3.581, -4.921, 0.049, 0.055, 12.477));
  downlights(r, 0.582, -5.031, 3, 6, 1.784, 2.082, 0.209);
  downlights(r, -5.556, 0, 2, 7, 2.357, 3.211);
  downlights(r, 1.301, 6.143, 5, 3, 2.885, 2.812);
  r.station("VT197", 0.016, 4.184, -0.053);
  return r;
}
