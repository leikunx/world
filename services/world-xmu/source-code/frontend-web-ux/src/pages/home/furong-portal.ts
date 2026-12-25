import { terrainHeight, tunnelFloor } from "./relief";
import { Campus, post } from "./campus";
import { canopy, fineLeaf, leaf } from "./plants";

// Local +Z points out of each portal. Keep the arch opening and the
// centre of the two approaches clear for the shared pedestrian route.
export function diningPortal(c: Campus) {
  // The alternating raised pads are separate from the yellow centre line.
  for (let row = 0; row < 6; row++) {
    const z = 1.39 + row * 0.54;
    for (let j = 0; j < 30; j++) {
      const x = (j - 14.5) * 0.263;
      c.box(x, 0.039, z, 0.261, 0.036, 0.218, j % 2 ? "#f1ad35" : "#242424");
      if (j % 2) c.box(x, 0.059, z, 0.195, 0.008, 0.033, "#f0cb70");
    }
  }

  // The fronds grow from the south side of the approach, outside the
  // vehicle signs, and project in front of the right-hand rim.
  for (let j = 0; j < 3; j++) {
    const x = 4.72 + j * 0.23,
      z = 1.78 + j * 0.24,
      h = 2.54 + j * 0.89;
    c.add(post, x, h / 2, z, 0.087, h, 0.084, "#796143", 0, 0.044);
    for (let i = 0; i < 10; i++) {
      const u = 0.5 + (i % 3) * 0.087;
      c.add(
        c.high ? fineLeaf : leaf,
        x - 0.06,
        h,
        z,
        u,
        u,
        u,
        ["#3e672b", "#4d7a39", "#264b26"][i % 3]!,
        i * 2.41 + j * 0.3,
        0.025,
        ((i % 4) - 1.5) * 0.19,
      );
    }
  }
}

// Real views 005–007 show a low blue awning in front of a tiled guard
// house and a separate folding shelter over the pedestrian gates.
// The number of cabinets, their spacing and the open lane are estimates.
export const gateCabinets = [-2.82, -1.9, -0.98, 2.16, 3.1, 4.04] as const;
// Match the canopy in the two opposite views without filling the
// sightline to the ridge. The fold-out roof projects about a metre
// past the cabinets. Neither side can occlude the top of the arch.
export const canopyStation = 7.15;
export const canopyPitch = 0.082;
export const canopyHeight = 2.39;
export function haiyunPortal(c: Campus) {
  const savedRoof = c.rooftop;
  const z = canopyStation;
  for (const x of gateCabinets) {
    c.solid(x, z, 0.24, 1.34, 1.1, true);
    c.box(x, 0.15, z, 0.23, 0.28, 1.34, "#4e5558");
    c.box(x, 0.581, z, 0.217, 0.79, 1.32, "#a6adb0");
    c.box(x, 0.98, z, 0.24, 0.064, 1.35, "#393e44");
    c.box(x, 0.62, z, 0.24, 0.706, 0.43, "#666e71");
    for (const side of [-1, 1]) {
      c.box(x, 0.57, z + side * 0.67, 0.218, 0.763, 0.035, "#747c83");
      c.box(x, 0.98, z + side * 0.535, 0.186, 0.12, 0.282, "#253745", 0, 0, side * 0.27);
      c.box(x, 1.044, z + side * 0.55, 0.129, 0.01, 0.14, "#509ead", 0, 0, side * 0.27);
      c.box(x, 0.765, z + side * 0.692, 0.115, 0.045, 0.01, "#64c389");
    }
    if (x < -1)
      for (const s of [-1, 1]) {
        c.box(x + 0.164, 0.658, z + s * 0.052, 0.088, 0.51, 0.146, "#647b86");
        c.box(x + 0.164, 0.883, z + s * 0.052, 0.089, 0.018, 0.147, "#a5bdbd");
      }
  }
  for (const side of [-1, 1]) {
    const x = 0.57 + 3.84 * side;
    c.solid(x, z, 0.082, 2.4, 2.3, true);
    for (let i = 0; i < 5; i++) {
      const s = z + (i - 2) * 0.58;
      c.add(post, x, 1.112, s, 0.031, 2.224, 0.041, "#535962");
      c.box(x, 0.092, s, 0.127, 0.175, 0.125, "#3d434c");
      if (i !== 4)
        for (const sign of [-1, 1])
          c.box(x, 1.55, s + 0.29, 0.035, 0.039, 1.24, "#73767a", 0, 0, sign * 1.084);
    }
    c.box(x, 2.19, z, 0.102, 0.15, 2.53, "#774041");
    const span = 0.57 + 1.96 * side;
    c.rooftop = true;
    c.box(span, canopyHeight, z, 3.972, 0.061, 2.55, "#884847", 0, -side * canopyPitch);
    c.rooftop = savedRoof;
    for (const direction of [-1, 1]) {
      const edge = z + direction * 1.269;
      c.box(
        span,
        canopyHeight - 0.074,
        edge,
        3.972,
        0.209,
        0.045,
        "#8f4641",
        0,
        -side * canopyPitch,
      );
      c.box(
        span,
        canopyHeight - 0.152,
        edge + direction * 0.027,
        3.972,
        0.029,
        0.019,
        "#bc7470",
        0,
        -side * canopyPitch,
      );
      c.box(span, 2.17, edge - direction * 0.13, 3.977, 0.047, 0.045, "#6d6661");
      for (let j = 0; j < 6; j++) {
        const shift = (j + 0.5) * 0.634,
          height = 0.365 - shift * Math.tan(canopyPitch);
        if (height > 0.03)
          c.box(
            0.57 + side * shift,
            2.17 + height * 0.5,
            edge - direction * 0.13,
            0.031,
            height,
            0.043,
            "#74716e",
          );
      }
    }
  }
  // The awning is in front of the red-roofed hut. The photographs span
  // different years. Do not put movable safety cones in the walking lane.
  const kiosk = -4.48;
  c.box(kiosk, 1.056, 5.73, 1.2, 2.12, 1.29, "#e5e6e1");
  c.box(kiosk, 1.498, 6.402, 1.035, 0.84, 0.054, "#3c5c68");
  c.box(kiosk, 0.53, 6.402, 0.8, 0.22, 0.06, "#416d95");
  c.rooftop = true;
  c.box(kiosk, 2.24, 6, 1.9, 0.106, 1.66, "#1861b7", 0, 0, 0.15);
  c.rooftop = savedRoof;
  c.box(kiosk, 2.046, 6.82, 1.9, 0.183, 0.046, "#3296d7");
  c.solid(kiosk, 5.73, 1.2, 1.29, 2.19, true);
  for (const side of [-1, 1]) {
    c.add(post, kiosk + side * 0.53, 1.58, 6.41, 0.025, 0.98, 0.025, "#c7ccd2");
    for (let j = 0; j < 4; j++)
      c.box(kiosk + side * 0.489, 1.38 + j * 0.161, 6.43, 0.034, 0.023, 0.018, "#626e77");
  }
  // The lamp, already part of the Blender portal, has a flared shoe.
  // Keep one pole here and give that pole a physical base.
  c.add(post, 4.93, 0.29, 2.9, 0.113, 0.58, 0.113, "#b4b5ab");
  c.solid(4.93, 2.9, 0.23, 0.23, 6.66, true);
  // The transverse pads in the reverse view are inside the shelter.
  for (let j = 0; j < 3; j++) {
    for (let i = -12; i <= 12; i++)
      c.box(i * 0.243, 0.041, 2.54 + j * 0.75, 0.206, 0.026, 0.154, "#d5924b");
  }
  // East-6 also shows a light, movable rail perpendicular to the black
  // uphill fence. Place it behind the outer support, out of the lane.
  const rail = 4.73;
  c.add(post, rail, 0.62, 3.07, 0.026, 1.18, 0.026, "#e2ddd6");
  c.box(rail, 0.183, 2.185, 0.056, 0.046, 1.85, "#c7c0b3");
  c.box(rail, 1.207, 2.185, 0.056, 0.048, 1.85, "#e7decb");
  for (let j = 0; j <= 8; j++) c.box(rail, 0.69, 1.26 + j * 0.221, 0.027, 1.03, 0.035, "#ded6c9");
  c.solid(rail, 2.185, 0.09, 1.85, 1.24, true);
  // Trees on the hillside start behind the diamond-patterned face.
  for (let j = 0; j < 25; j++) {
    const x = (j - 12) * 1.73;
    const y = 8.71 + 1.24 * Math.sin(j * 1.38) + 0.105 * Math.abs(x);
    const z0 = -3.48 - 2.81 * Math.cos(j * 4.357);
    const foot = c.project(x, z0);
    const base = terrainHeight(foot.x, foot.z) - tunnelFloor - 0.13;
    c.add(post, x, (y + base) / 2, z0, 0.132, y - base, 0.133, "#766248");
    for (let k = 0; k < 3; k++)
      c.add(
        canopy,
        x + 0.61 * Math.sin(1.97 * k + j),
        y + 0.51 * Math.cos(2.72 * j + k),
        z0,
        5.66,
        5.4,
        1,
        ["#385823", "#68803a", "#4d6c26"][(j + k) % 3]!,
        k * 1.48 + j * 1.134,
      );
  }
}
