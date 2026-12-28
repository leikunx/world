import { diningPortal, haiyunPortal } from "./furong-portal";
import { furongTunnelGateCues } from "./furong-tunnel-gate";
import { type Campus, round } from "./campus";
import { hedge } from "./postcard-garden";
import { tunnelFloor, tunnelYaw, tunnelZ } from "./relief";

function crossing(c: Campus) {
  diningPortal(c);
  // Blue pedestrian lane board on the lamp standard beside the portal.
  const x = 4.93,
    z = 2.998;
  c.box(x, 2.51, z, 0.694, 1.03, 0.073, "#215699");
  c.box(x, 2.55, z + 0.041, 0.49, 0.018, 0.018, "#eee7d1");
  for (const s of [-1, 1]) {
    const u = x + s * 0.132;
    c.box(u, 2.298, z + 0.045, 0.02, 0.3, 0.016, "#eee7d1");
    for (const d of [-1, 1])
      c.box(
        u + d * 0.033,
        2.3 + 0.105 * s,
        z + 0.045,
        0.023,
        0.11,
        0.019,
        "#eee7d1",
        0,
        s * d * 0.66,
      );
    c.box(u, 2.795, z + 0.049, 0.036, 0.348, 0.022, "#eee7d1", 0, s * 0.69);
  }
  c.box(x, 2.661, z + 0.05, 0.506, 0.03, 0.019, "#eee7d1");
  c.add(round, x, 2.84, z + 0.051, 0.039, 0.04, 0.024, "#f4ebd7");
  c.box(x, 2.747, z + 0.051, 0.066, 0.124, 0.022, "#f4ebd7", 0, -0.37);
  c.solid(x, 2.9, 0.155, 0.155, 6.66);
  for (const s of [-1, 1]) {
    hedge(c, s * 5.36, 1.66, s * 3.74, 0.22, 0.96, "#648436");
    for (let i = 0; i < 13; i++) {
      const r = 0.16 + 0.31 * c.rnd();
      c.add(
        round,
        s * (4.54 + i * 0.23),
        0.061,
        1.83 + 0.41 * c.rnd(),
        r * 1.11,
        r,
        r * 0.99,
        i % 2 ? "#8a7760" : "#aba184",
        c.rnd() * 4,
      );
    }
  }
}

export function tunnelGarden(c: Campus) {
  const base = c.base;
  // Plant against the portal, beneath the hillside sampled above the bore.
  c.base = tunnelFloor;
  c.place(-198.4, tunnelZ(-198.4), tunnelYaw - Math.PI / 2);
  crossing(c);
  c.place(805.4, tunnelZ(805.4), tunnelYaw + Math.PI / 2);
  haiyunPortal(c);
  furongTunnelGateCues(c);
  // West face of the existing building above the portal, between floors.
  c.place(-189.15, -121.95, 0.195 - Math.PI / 2);
  c.sign("后 勤 服 务 综 合 楼", 2.37, 10.153, 7.512, 6.81, 0.934, "transparent", "#ac8347");
  c.place();
  c.base = base;
}
