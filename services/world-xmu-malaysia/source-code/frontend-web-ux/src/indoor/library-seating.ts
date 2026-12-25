import { Layout, halfTurn as H, quarterTurn as Q, range } from "./layout";
import { chair, desk, lounge, table } from "./furniture";
import { glass, panel, pull } from "./room";

// VT032–038 show a turned pair of tables beside the smaller window.
// The nearer chair line stops short of the photographer's position.
export function sharedTables(r: Layout, s: number, t: number) {
  for (const near of [true, false]) {
    const x = s * (near ? 24.551 : 24.875);
    const z = t * (near ? 19.618 : 22.236);
    const w = near ? 3.639 : 3.236;
    for (const q of [-1, 1]) {
      desk(r, x, z + q * (near ? 0.279 : 0.211), w, near ? 0.558 : 0.422, "ash");
      range(4, 0.779, (u, i) => {
        if (!near && q === -t && i < 2) return;
        // A short, slightly swept shell with a perforated upper half.
        // The edge of the grey bench remains visible over this row.
        r.at(x + s * u, z + q * (near ? 0.753 : q === t ? 0.451 : 0.584), q === 1 ? 0 : H, () => {
          r.barrier(0, 0.011, 0.457, 0.442, 0, false, 0.798);
          r.box("ivory", 0, 0.432, 0, 0.448, 0.045, 0.4);
          for (const a of [-1, 1]) {
            r.box("chrome", a * 0.202, 0.22, -0.173, 0.015, 0.426, 0.022, 0, 0.07);
            r.box("chrome", a * 0.202, 0.22, 0.176, 0.015, 0.426, 0.022, 0, -0.07);
          }
          r.box("putty", 0, 0.506, 0.189, 0.455, 0.136, 0.029, 0, 0.167);
          r.box("perforatedIvory", 0, 0.666, 0.215, 0.411, 0.214, 0.013, 0, 0.167);
          for (const a of [-1, 1])
            r.box("ivory", 0.215 * a, 0.665, 0.215, 0.025, 0.252, 0.033, 0, 0.167);
          r.box("ivory", 0, 0.778, 0.232, 0.445, 0.039, 0.038);
        });
      });
    }
  }
}

// The southeast marker points at the centre meeting room. Both the
// diamond band and the wainscot remain visible from the common table.
export function meetingBay(r: Layout, s: number, t: number, k: number, z: number) {
  r.at(s * 19.556, z, s * Q, () => {
    if (k === 2) {
      // The clear end bay has a low bench behind the glass.
      lounge(r, 0, -1.099, 1.684, "linenGrey", 0, false);
      return;
    }
    r.at(0, -1.495, 0, () => panel(r, 2.748, "veneer", true, 0.831));
    for (const d of [-1, 1])
      r.at(d * 1.339, 0.011, -d * Q, () => panel(r, 3.082, "veneer", d === -s * t, 0.831));
    table(r, 0, 0.061, 1.29, "linen", 0.78);
    for (const q of [-1, 1]) {
      chair(r, 0.856 * q, 0.078, q * Q, "graphite", "silver", true);
      chair(r, -0.263 * q, 0.889 * q, q === 1 ? 0 : H, "graphite", "silver", true);
    }
  });
}

// Public side of K and M only. The survey does not register the
// individual rooms in the existing floor plan to metre precision.
export function studyFront(r: Layout, t: number) {
  const span = 2.815;
  for (let j = 0; j < 3; j++) {
    r.at(-t * (5.362 + span * j), t * 20.707, t > 0 ? 0 : H, () => {
      const h = 2.658;
      r.solid("chalk", 0, 3.021, 0, span, 0.731, 0.234);
      r.solid("chalk", span / 2, 1.329, 0, 0.153, h, 0.253);
      if (t === 1) {
        r.box("walnut", 0, 0.402, -0.29, span, 0.804, 0.042);
        r.box("slate", 0, 1.728, -0.29, span, 1.852, 0.042);
        glass(r, 0, 0, span - 0.161, h, 0, true);
        pull(r, -0.119, 0.024);
        r.box("iron", -0.056, 1.185, 0.023, 0.04, 2.37, 0.064);
      } else {
        r.solid("chalk", 0, 1.34, -0.088, span, 2.68, 0.082);
        r.at(0, -0.043, 0, () => panel(r, span - 0.153, "veneer", true, 0.796));
        r.box("brick", 0.629, 1.882, 0.004, 0.174, 0.197, 0.01);
      }
    });
  }
}
