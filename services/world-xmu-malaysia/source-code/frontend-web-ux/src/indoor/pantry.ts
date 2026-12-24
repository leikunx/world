// Tap, cooler and inset appliances shared by the two residential pantries
// and the staff kitchenette. The enclosure owns the obstacle for each run.
import { type Layout, range } from "./layout";

export function fridge(r: Layout, x: number, z: number, width = 0.82, finish = "graphite") {
  r.solid("charcoal", x, 1.014, z, width, 1.967, 0.702);
  r.box("iron", x, 0.042, z, width - 0.076, 0.084, 0.618);
  for (const [h, y] of [
    [1.241, 0.657],
    [0.689, 1.636],
  ] as const) {
    r.box(finish, x, y, z + 0.352, width - 0.011, h, 0.138);
    r.box("iron", x, y, z + 0.422, width - 0.069, h - 0.019, 0.006);
    r.box(finish, x, y, z + 0.429, width - 0.082, h - 0.021, 0.011);
    r.round("black", x - 0.402 * width, y + (y > 1 ? -0.089 : 0.327), z + 0.471, 0.034, 0.454);
    for (const u of [-0.194, 0.194])
      r.box(
        "iron",
        x - 0.402 * width,
        y + (y > 1 ? -0.089 : 0.327) + u,
        z + 0.45,
        0.033,
        0.036,
        0.062,
      );
  }
  r.box("chrome", x, 1.284, z + 0.414, width - 0.02, 0.012, 0.013);
  r.box("silver", x, 1.736, z + 0.443, 0.068, 0.235, 0.014);
  r.box("linen", x + 0.323 * width, 1.786, z + 0.437, 0.089, 0.134, 0.007);
  r.box("scarlet", x + 0.323 * width, 1.768, z + 0.441, 0.077, 0.039, 0.003);
}

export function basin(r: Layout, x: number, z: number, y = 0.866) {
  r.at(
    x,
    z,
    0,
    () => {
      r.box("steel", 0, 0.007, 0, 0.643, 0.017, 0.407);
      r.box("iron", 0, 0.02, 0, 0.573, 0.018, 0.351);
      r.box("graphite", 0, 0.03, 0, 0.512, 0.008, 0.29);
      r.round("chrome", 0.176, 0.146, -0.204, 0.024, 0.287);
      r.box("chrome", 0.176, 0.277, -0.105, 0.027, 0.027, 0.212);
      r.round("silver", 0.176, 0.262, -0.002, 0.034, 0.055);
      r.box("chrome", 0.228, 0.137, -0.203, 0.101, 0.019, 0.019);
      r.round("chrome", -0.174, 0.123, -0.213, 0.009, 0.21);
      r.box("silver", -0.189, 0.219, -0.196, 0.039, 0.016, 0.056);
      r.round("mint", 0.385, 0.08, -0.105, 0.079, 0.155);
      r.round("chalk", 0.385, 0.166, -0.105, 0.032, 0.029);
      r.box("chalk", 0.37, 0.188, -0.105, 0.079, 0.012, 0.018);
    },
    y,
  );
}

export function cooler(r: Layout, x: number, z: number, y: number) {
  r.round("chalk", x, y + 0.136, z, 0.263, 0.262);
  r.round("day", x, y + 0.224, z, 0.277, 0.104);
  r.round("azure", x, y + 0.435, z, 0.248, 0.297);
  range(3, 0.072, (dy) => r.round("azure", x, y + 0.423 + dy, z, 0.262, 0.021));
  r.round("marineEnamel", x, y + 0.58, z, 0.222, 0.027);
  r.box("silver", x, y + 0.168, z + 0.13, 0.04, 0.044, 0.063);
  r.box("azure", x, y + 0.189, z + 0.151, 0.038, 0.032, 0.019);
}

export function pullHandle(r: Layout, x: number, y: number, z: number, along = false) {
  r.box("brass", x, y, z + 0.021, along ? 0.121 : 0.013, along ? 0.013 : 0.121, 0.019);
  for (const s of [-1, 1])
    r.box(
      "walnut",
      x + (along ? s * 0.048 : 0),
      y + (along ? 0 : s * 0.048),
      z + 0.009,
      0.014,
      0.014,
      0.024,
    );
}
