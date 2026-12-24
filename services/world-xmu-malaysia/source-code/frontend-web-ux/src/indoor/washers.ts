import { type Layout, quarterTurn as Q } from "./layout";
export function washer(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0.077, 0.778, 1.047, 0, false, 2.02);
    for (const y of [0.518, 1.514]) {
      r.box("steel", 0, y, 0, 0.77, 0.986, 0.891);
      r.box("silver", 0, y, 0.449, 0.758, 0.975, 0.031);
      r.box("#dc4981", 0, y + 0.382, 0.469, 0.758, 0.153, 0.019);
      r.box("#8b1948", 0, y - 0.428, 0.472, 0.758, 0.081, 0.022);
      r.round("iron", 0, y - 0.024, 0.483, 0.678, 0.061, Q);
      r.round("chrome", 0, y - 0.024, 0.525, 0.621, 0.043, Q);
      r.round("black", 0, y - 0.024, 0.557, 0.54, 0.041, Q);
      r.round("screen", 0, y - 0.024, 0.582, 0.492, 0.017, Q);
      r.round("glass", 0, y - 0.024, 0.596, 0.494, 0.007, Q);
      r.box("slate", 0, y + 0.382, 0.501, 0.296, 0.103, 0.042);
      r.box("exhibit", -0.061, y + 0.382, 0.525, 0.131, 0.059, 0.018);
      for (const s of [-1, 1])
        r.round(s > 0 ? "scarlet" : "mint", 0.067 * s + 0.201, y + 0.38, 0.499, 0.031, 0.024, Q);
    }
  });
}
