import { post } from "../campus";
import { frame, ivory, plaza, west, type Site } from "./frame";

const tile = "#d3ded3";
const tileCap = "#a6bbae";
const graphite = "#4a5553";
const steel = "#8b9995";
const chrome = "#bbcbc7";
const enamel = "#faf8ef";
const lamp = "#fff4d1";
const partition = "#a2b2a6";
const sign = "#304b47";
const lettering = "#fff6df";

function vanity(s: Site, y: number) {
  const panel = "#65796f";
  const counter = "#ccc9bf";
  const run = 3.72;
  // The countertop has three open recesses. The basin rims sit below its lip.
  s.box(0, 0.335, run, 0.573, y + 0.352, y + 0.723, panel);
  s.box(0, 0.592, run, 0.119, y + 0.692, y + 0.832, panel);
  s.box(0, 0.615, run, 0.108, y + 0.831, y + 0.872, counter);
  s.box(0, 0.122, run, 0.171, y + 0.831, y + 0.872, counter);
  const gaps = [
    [-1.86, -1.455],
    [-0.905, -0.275],
    [0.275, 0.905],
    [1.455, 1.86],
  ] as const;
  for (const [a, b] of gaps) {
    s.box((a + b) / 2, 0.385, b - a, 0.355, y + 0.831, y + 0.872, counter);
  }
  s.box(0, 0.244, run, 0.034, y + 0.269, y + 0.357, graphite);
  s.block(0, 0.34, run, 0.659, y, y + 0.872);

  for (const x of [-1.18, 0, 1.18]) {
    s.box(x, 0.385, 0.532, 0.332, y + 0.729, y + 0.753, enamel);
    s.box(x, 0.236, 0.462, 0.034, y + 0.75, y + 0.844, enamel);
    s.box(x, 0.533, 0.462, 0.034, y + 0.75, y + 0.844, enamel);
    for (const side of [-1, 1]) {
      s.box(x + side * 0.247, 0.385, 0.036, 0.334, y + 0.75, y + 0.844, enamel);
    }
    s.column(x, 0.379, 0.021, y + 0.753, y + 0.758, steel, false);
    s.column(x, 0.379, 0.009, y + 0.757, y + 0.76, graphite, false);
    s.column(x, 0.13, 0.037, y + 0.872, y + 0.886, steel, false);
    s.column(x, 0.13, 0.019, y + 0.885, y + 1.018, chrome, false);
    s.box(x, 0.219, 0.034, 0.194, y + 0.985, y + 1.014, chrome);
    s.column(x, 0.299, 0.017, y + 0.968, y + 0.99, steel, false);
    s.box(x + 0.027, 0.113, 0.075, 0.03, y + 1.014, y + 1.027, chrome);

    s.box(x, 0.054, 1.048, 0.035, y + 0.993, y + 2.161, chrome);
    s.box(x, 0.076, 1.012, 0.014, y + 1.01, y + 2.144, "#b5d5c7");
    s.box(x, 0.109, 1.019, 0.125, y + 2.215, y + 2.267, chrome);
    s.box(x, 0.116, 0.961, 0.095, y + 2.208, y + 2.215, lamp);
  }

  for (const x of [-1.79, 1.79]) {
    s.box(x, 0.137, 0.131, 0.179, y + 1.078, y + 1.299, enamel);
    s.box(x, 0.234, 0.079, 0.033, y + 1.132, y + 1.263, tileCap);
    s.box(x, 0.19, 0.081, 0.102, y + 1.094, y + 1.115, graphite);
  }
  s.box(2.12, 0.154, 0.302, 0.216, y + 1.169, y + 1.488, graphite);
  s.box(2.12, 0.27, 0.277, 0.026, y + 1.196, y + 1.475, steel);
  s.box(2.12, 0.237, 0.211, 0.039, y + 1.165, y + 1.193, "#e3e2d8");
}

function cubicles(s: Site, y: number) {
  const l = 4.04,
    step = 1.34,
    front = -5.73,
    rear = -7.43;

  // The entrance sight line stops here. Each end opens onto the rear aisle.
  s.wall(6.36, -4.57, 5.38, 0.114, y + 0.135, y + 2.207, partition);
  for (const x of [3.72, 5.47, 7.25, 9]) {
    s.box(x, -4.57, 0.052, 0.13, y + 0.13, y + 2.223, steel);
    s.box(x, -4.57, 0.08, 0.13, y, y + 0.157, steel);
  }
  s.box(6.36, -4.57, 5.43, 0.129, y + 2.201, y + 2.24, steel);

  for (let i = 0; i <= 3; i++) {
    const x = l + i * step;
    s.wall(x, (front + rear) / 2, 0.069, front - rear, y + 0.124, y + 2.114, partition);
    s.box(x, (front + rear) / 2, 0.078, front - rear + 0.027, y + 2.106, y + 2.14, steel);
    s.box(x, front, 0.072, 0.093, y, y + 2.135, steel);
    s.box(x, rear + 0.08, 0.073, 0.073, y, y + 0.152, steel);
  }

  for (let i = 0; i < 3; i++) {
    const x = l + i * step + step / 2;
    s.wall(x + 0.505, front, 0.26, 0.066, y + 0.14, y + 2.109, partition);
    const hinge = frame(s.axes, x - 0.609, front, i === 0 ? 0 : Math.PI / 2);
    const axes = s.axes;
    s.at(hinge);
    // The first stall is closed. The other two door leaves are open along the divider.
    const width = 0.956;
    s.wall(width / 2, 0, width, 0.052, y + 0.158, y + 2.078, "#9eafa6");
    for (const low of [0.458, 1.776]) {
      s.box(0.042, 0.033, 0.121, 0.05, y + low, y + low + 0.087, steel);
    }
    s.box(width - 0.12, 0.042, 0.084, 0.048, y + 0.986, y + 1.028, graphite);
    s.box(width - 0.12, -0.036, 0.084, 0.043, y + 0.986, y + 1.028, graphite);
    s.at(axes);

    s.c.add(post, x, y + 0.159, -7.02, 0.181, 0.318, 0.229, enamel);
    s.c.add(post, x, y + 0.34, -6.989, 0.225, 0.154, 0.303, enamel);
    s.c.add(post, x, y + 0.426, -6.977, 0.209, 0.038, 0.271, "#e4e7de");
    s.c.add(post, x, y + 0.451, -6.977, 0.202, 0.024, 0.264, enamel);
    s.box(x, -7.304, 0.434, 0.228, y + 0.416, y + 0.816, enamel);
    s.box(x, -7.304, 0.445, 0.232, y + 0.812, y + 0.836, enamel);
    s.column(x + 0.1, -7.304, 0.024, y + 0.833, y + 0.845, steel, false);
    s.box(x + 0.55, -6.683, 0.118, 0.158, y + 0.661, y + 0.794, "#f3f1e7");
    s.box(x + 0.487, -6.683, 0.023, 0.115, y + 0.689, y + 0.773, steel);
    s.block(x, -7.015, 0.452, 0.805, y, y + 0.836);
  }
}

function fittings(s: Site, y: number, ceiling: number) {
  const light = y + 3.78;
  for (const [x, z, width] of [
    [6.06, -1.42, 2.64],
    [3.19, -3.32, 1.86],
    [6.27, -5.95, 2.43],
  ] as const) {
    s.box(x, z, width, 0.203, light - 0.068, light, ivory);
    s.box(x, z, width - 0.093, 0.158, light - 0.08, light - 0.068, lamp);
    for (const side of [-1, 1]) {
      s.box(x + side * width * 0.34, z, 0.024, 0.024, light, ceiling, steel);
    }
  }

  const back = -7.4;
  for (const x of [2.86, 9.64]) {
    s.box(x, back, 0.84, 0.048, y + 3.38, y + 3.813, steel);
    s.box(x, back + 0.03, 0.764, 0.021, y + 3.427, y + 3.767, graphite);
    for (let i = 0; i < 6; i++) {
      const low = y + 3.442 + i * 0.054;
      s.box(x, back + 0.05, 0.746, 0.031, low, low + 0.019, chrome);
    }
  }

  for (const [x, z] of [
    [2.37, -4.38],
    [9.97, -6.43],
  ] as const) {
    s.box(x, z, 0.182, 0.182, y + 0.001, y + 0.008, steel);
    s.box(x, z, 0.152, 0.152, y + 0.007, y + 0.01, graphite);
    for (let i = -2; i <= 2; i++) {
      s.box(x, z + i * 0.027, 0.147, 0.009, y + 0.01, y + 0.012, steel);
    }
  }

  s.column(2.01, -1.06, 0.17, y, y + 0.421, "#6c7b74");
  s.column(2.01, -1.06, 0.176, y + 0.421, y + 0.449, graphite, false);
  s.column(2.01, -1.06, 0.138, y + 0.449, y + 0.456, "#202827", false);
}

function entranceSigns(s: Site, y: number) {
  s.box(6.2, 0.139, 1.76, 0.043, y + 2.777, y + 3.214, sign);
  s.label("卫生间", 6.2, 0.166, y + 2.996, 1.69, 0.386, 0, sign, lettering);
  const x = 4.78;
  s.box(x, 0.574, 0.047, 0.819, y + 2.368, y + 2.801, sign);
  s.box(x, 0.13, 0.102, 0.061, y + 2.386, y + 2.784, graphite);
  for (const low of [2.41, 2.746]) {
    s.box(x, 0.159, 0.066, 0.207, y + low, y + low + 0.037, steel);
  }
  s.label("卫生间", x - 0.027, 0.574, y + 2.584, 0.775, 0.362, -Math.PI / 2, sign, lettering);
  s.label("卫生间", x + 0.027, 0.574, y + 2.584, 0.775, 0.362, Math.PI / 2, sign, lettering);
}

// The west-side location is recorded in the dataset. Fittings and dimensions
// are estimates. The adjoining passage supplies the doorway, slab and roof.
export function washroom(s: Site, front: number, y: number) {
  const prior = s.axes;
  const axes = frame(west, 0, front);
  const ceiling = plaza - 0.21;
  s.at(axes);
  for (const side of [-1, 1]) {
    const x = 6.2 + side * 4.911;
    s.wall(x, -3.8, 0.178, 7.6, y, ceiling, ivory);
    s.box(x - side * 0.099, -3.724, 0.025, 7.44, y + 0.087, y + 1.218, tile);
    s.box(x - side * 0.104, -3.724, 0.034, 7.44, y + 1.218, y + 1.257, tileCap);
    s.box(x - side * 0.109, -3.724, 0.041, 7.44, y, y + 0.087, graphite);
  }
  s.wall(6.2, -7.511, 9.664, 0.178, y, ceiling, ivory);
  s.box(6.2, -7.41, 9.641, 0.025, y + 0.087, y + 1.218, tile);
  s.box(6.2, -7.404, 9.641, 0.036, y + 1.218, y + 1.257, tileCap);
  s.box(6.2, -7.4, 9.641, 0.043, y, y + 0.087, graphite);

  s.at(frame(axes, 1.392, -3.38, Math.PI / 2));
  vanity(s, y);
  s.at(axes);
  cubicles(s, y);
  fittings(s, y, ceiling);
  entranceSigns(s, y);

  s.zone(1.4, 11, -7.4, -0.089, y, "穿堂左侧 · 卫生间");
  s.at(prior);
}
