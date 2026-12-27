import { type Campus, post } from "./campus";
import { canopy, flowers } from "./plants";

// A low mixed bed in front of individually pruned pots. The crowns lean
// toward the outside of the court, away from the walking line.
export function qunxianShrubs(c: Campus, side: number) {
  const lot = c.lot;
  const recording = !!c.scene.userData.recordLot;
  if (!recording) c.lot = "";
  for (let i = 0; i < 12; i++) {
    if (recording) {
      c.add(
        post,
        side * (9.14 + Math.sin(i * 1.7) * 0.38),
        0.24,
        12.4 + i * 0.38,
        0.32,
        0.51,
        0.32,
        "#a84828",
      );
      continue;
    }
    const phase = i * 2.4 + side * 0.8;
    const z = 12.4 + i * 0.38 + 0.09 * Math.sin(phase);
    const x = side * (9.67 + i * 0.073 + 0.19 * Math.cos(phase));
    const width = 0.69 + 0.16 * Math.sin(phase * 0.86);
    const height = 0.53 + 0.21 * Math.cos(phase * 1.17);
    c.add(post, x, 0.22, z, 0.28, 0.44, 0.28, "#a84828");
    c.add(canopy, x + side * 0.06, 0.43 + height / 2, z, width, height, 1, "#829253", phase);
    c.add(canopy, x + side * 0.06, 0.43 + height / 2, z, width, height, 1, "#62794e", phase + 1.57);
    if (i % 5 !== 2) {
      const tint = ["#eacf8c", "#f7c4b3", "#d75781"][Math.abs(i + side) % 3]!;
      c.add(
        flowers,
        x + side * 0.1,
        0.59 + height / 2,
        z,
        width * 0.83,
        height * 0.67,
        1,
        tint,
        phase + 0.7,
        0.15,
        0.56,
      );
    }
  }
  const crowns =
    side > 0
      ? ([
          [1.93, 0.71, 5],
          [2.86, 0.95, 9],
          [2.28, 0.8, 7],
        ] as const)
      : ([
          [2.65, 0.97, 8],
          [1.99, 0.78, 6],
          [2.53, 0.88, 8],
        ] as const);
  for (const [j, [height, spread, layers]] of crowns.entries()) {
    const x = side * (10.37 + j * 0.97);
    const z = 12.5 + j * 1.56;
    c.add(post, x, 0.27, z, 0.53, 0.54, 0.53, "#9e5531");
    if (recording) c.add(post, x, 1.12, z, 0.084, 1.82, 0.084, "#5b4636");
    else c.add(post, x, 0.28 + height * 0.31, z, 0.084, height * 0.62, 0.084, "#5b4636");
    c.solid(x, z, 0.82, 0.82, 1.35, true);
    if (recording) continue;
    for (let k = 0; k < layers; k++) {
      const t = k / (layers - 1);
      const phase = 2.4 * k + j * 1.73 + side;
      const radius = spread * (0.9 - 0.62 * t);
      const px = x + side * (0.32 + 0.26 * t + radius * Math.cos(phase));
      const pz = z + radius * Math.sin(phase);
      const y = 0.89 + t * (height - 0.89);
      const w = spread * (1.21 - 0.46 * t);
      const green = k % 2 ? "#738f5a" : "#566d43";
      for (const yaw of [phase, phase + 1.68])
        c.add(canopy, px, y, pz, w, w * 0.72, 1, green, yaw, 0.12, 0.45);
      if ((k + j) % (j === (side > 0 ? 1 : 0) ? 4 : 3) !== 0)
        c.add(
          flowers,
          px + side * 0.08,
          y + 0.14,
          pz,
          w * 0.83,
          w * 0.62,
          1,
          j === 2 ? "#dd7291" : "#e0447b",
          phase + 0.41,
          -0.13,
          0.55,
        );
    }
  }
  c.lot = lot;
}
