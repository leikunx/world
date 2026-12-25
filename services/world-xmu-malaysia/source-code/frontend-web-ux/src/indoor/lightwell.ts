import { Layout, range, halfTurn as H } from "./layout";
import { bands } from "./elements";
export function opening(r: Layout, radius: number, w: number, d: number, h: number, wood: boolean) {
  const n = Math.ceil(w / 0.179),
    step = w / n;
  range(n, step, (x, i) => {
    const skip = Math.abs(x) < radius ? Math.sqrt(radius ** 2 - x ** 2) : 0;
    const segment = d / 2 - skip;
    for (const s of [-1, 1]) {
      const z = s * (skip + segment / 2);
      r.box(wood ? "slat" : "chalk", x, h + 0.091, z, step + 0.003, 0.182, segment);
      if (wood) r.box(i % 17 === 2 ? "warm" : "oak", x, h - 0.05, z, 0.098, 0.119, segment);
    }
  });
  bands(r, "chalk", 0, h + 0.193, 0, radius, 0.248, 0.576, 0, H * 2, 96);
  bands(r, "atrium", 0, h + 0.065, 0, radius - 0.143, 0.044, 0.049, 0, H * 2, 96);
}
// VT008, VT020 and VT047 look up through the same central light well.
// Three glazed balustrades and the smaller oculus remain visible from
// below. The heights are estimates. No walkable floor is implied above.
export function well(r: Layout, radius: number, base: number, firstRing: number) {
  const pitch = 3.836;
  const roof = firstRing + pitch * 3;
  const loop = (f: string, y: number, centre: number, w: number, h: number, n = 60) =>
    bands(r, f, 0, y, 0, centre, w, h, 0, 2 * H, n);
  loop("atrium", (firstRing + base) / 2, radius + 0.36, 0.31, firstRing - base);
  loop("far", (roof + firstRing) / 2, radius + 1.927, 0.17, roof - firstRing + 0.32);
  for (let j = 0; j < 3; j++) {
    const y = firstRing + pitch * j;
    loop("chalk", y - 0.329, radius + 0.52, 2.973, 0.668);
    loop("ivory", y - 0.568, radius - 0.99, 0.133, 0.138);
    loop("glass", y + 0.544, radius - 0.845, 0.024, 1.081);
    loop("silver", y + 1.097, radius - 0.845, 0.083, 0.051);
    range(40, H / 20, (a, i) =>
      r.at(0, 0, a, () => {
        r.round("chrome", 0, y + 0.559, radius - 0.804, 0.038, 1.099);
        if (i % 4 === 0) r.round("chalk", 0, y + 1.578, radius - 0.271, 0.486, 3.196);
        if (i % 2 === 1) r.round("day", 0, y - 0.674, radius - 0.322, 0.111, 0.027);
      }),
    );
  }
  const skylight = radius * 0.557;
  loop("chalk", roof - 0.203, (radius + 2 + skylight) / 2, radius + 2 - skylight, 0.486);
  loop("silver", roof - 0.409, skylight, 0.135, 0.121);
  r.round("day", 0, roof - 0.276, 0, skylight * 2 + 0.036, 0.112);
  for (let i = 0; i < 9; i++)
    r.box("steel", 0, roof - 0.376, 0, skylight * 2, 0.061, 0.036, (i * H) / 9);
  for (const f of [0.299, 0.598, 0.837])
    loop("steel", roof - 0.365, skylight * f, 0.028, 0.042, 18);
  r.round("steel", 0, roof - 0.409, 0, 0.291, 0.102);
}
