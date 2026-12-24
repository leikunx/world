import { type Layout, quarterTurn as Q, range } from "./layout";

// Shared row of airport-style seats. The common frame stops the visitor.
export function waiting(r: Layout, x: number, z: number, n: number, yellow: boolean) {
  r.at(x, z, Q, () => {
    const pitch = 0.596;
    r.barrier(0, 0, n * pitch, 0.573, 0, false, 0.911);
    r.box("iron", 0, 0.344, 0, n * pitch - 0.054, 0.062, 0.079);
    for (const s of [-1, 1]) {
      const u = s * (n / 2 - 0.397) * pitch;
      r.box("chrome", u, 0.183, 0, 0.092, 0.319, 0.074, 0, 0, s * 0.18);
      r.box("chrome", u, 0.052, 0, 0.077, 0.061, 0.611);
      for (const t of [-1, 1]) r.box("black", u, 0.017, 0.269 * t, 0.068, 0.034, 0.064);
    }
    range(n, pitch, (u, i) => {
      if (yellow) {
        r.oval("sun", u, 0.456, 0, 0.511, 0.068, 0.462);
        r.oval("sun", u, 0.714, 0.236, 0.491, 0.253, 0.067, 0, 0.146);
        for (const s of [-1, 1]) r.round("chrome", u + s * 0.165, 0.54, 0.208, 0.024, 0.403, 0.173);
      } else {
        r.box("chrome", u, 0.421, 0, 0.544, 0.041, 0.471, 0, 0.071);
        r.box("silver", u, 0.675, 0.261, 0.543, 0.509, 0.036, 0, 0.265);
        range(13, 0.029, (v) =>
          r.box("steel", u, 0.673 + v, 0.241 + v * 0.271, 0.468, 0.008, 0.012, 0, 0.19),
        );
        if (i % 3 === 0)
          for (const s of [-1, 1]) {
            r.round("chrome", u + 0.277 * s, 0.522, 0.096, 0.022, 0.284, -0.471);
            r.box("chrome", u + 0.277 * s, 0.65, 0.034, 0.037, 0.029, 0.321);
          }
      }
    });
  });
}
