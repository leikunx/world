import type { Campus } from "./campus";

// The archive shows glass leaves behind the entrance surrounds. The pulls and
// the closed leaf arrangement are illustrative model details.
export function dewangGlazing(
  c: Campus,
  sill: number,
  face: number,
  width: number,
  height: number,
  glass: string,
) {
  const frame = "#354043";
  const mid = sill + height / 2;
  const leaf = width / 2;
  c.box(0, mid, face - 0.095, width, height, 0.09, "#27373e");
  for (const side of [-1, 1]) {
    const u = (side * leaf) / 2;
    c.box(u, mid, face - 0.029, leaf - 0.16, height - 0.12, 0.05, glass);
    for (const edge of [-1, 1]) {
      c.box(u + edge * (leaf / 2 - 0.047), mid, face - 0.022, 0.074, height, 0.078, frame);
      c.box(u, mid + edge * (height / 2 - 0.048), face - 0.022, leaf - 0.012, 0.081, 0.078, frame);
    }
    const pull = side * 0.19;
    for (const mount of [-1, 1])
      c.box(pull, sill + 1.06 + mount * 0.171, face + 0.046, 0.041, 0.04, 0.092, "#7b8583");
    c.box(pull, sill + 1.06, face + 0.094, 0.042, 0.384, 0.045, "#b8bcaf");
  }
  c.solid(0, face - 0.044, width, 0.088, sill + height);
}
