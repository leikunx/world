// Room 3 is shown by LINC from one end. The long slots in the ceiling
// are visible. The photograph does not establish a wall-mounted AC unit.
import { range, quarterTurn as Q } from "./layout";
import { chamber } from "./exchange";
import { glass, pull } from "./room";
import { chair } from "./furniture";

export function successRoom(id: string) {
  const r = chamber(id, 4.658, 6.734, 2.794, "parquet", ["left"], "linen", 1.441);
  glass(r, -2.329, 0, 6.734, 2.794, Q, false, "black");
  r.box("ivory", -4.416, 1.422, 0, 0.144, 2.872, 8.044);
  r.box("marble", -3.362, -0.039, 0, 2.081, 0.079, 7.684);
  for (const s of [-1, 1]) r.box("iron", -3.375, 1.436, s * 3.396, 2.237, 2.885, 0.098);
  r.at(-2.277, 2.396, Q, () => {
    pull(r, 0.261, 0.032);
    for (const s of [-1, 1]) r.box("black", s * 0.527, 1.371, 0, 0.036, 2.742, 0.041);
  });
  range(9, 0.668, (u) => r.box("frost", -2.357, 1.177, u, 0.012, 0.226, 0.644));
  for (const s of [-1, 1]) {
    const z = s * 0.951;
    r.solid("ivory", 0, 0.753, z, 1.53, 0.051, 1.894);
    for (const u of [-1, 1]) {
      const x = u * 0.699;
      r.box("putty", x, 0.691, z, 0.051, 0.069, 1.829);
      for (const j of [-1, 1]) {
        r.box("putty", x, 0.369, z + j * 0.882, 0.041, 0.719, 0.059);
        r.round("iron", x, 0.017, z + j * 0.882, 0.057, 0.034);
      }
      r.box("silver", 0, 0.051, z + u * 0.882, 1.422, 0.073, 0.044);
      r.box("putty", 0, 0.726, z + u * 0.879, 1.422, 0.036, 0.073);
    }
    r.box("steel", 0, 0.781, z, 0.402, 0.009, 0.284);
    range(3, 0.13, (u) => r.box("silver", u, 0.789, z, 0.107, 0.009, 0.271));
    for (const x of [-0.066, 0.066]) r.box("black", x, 0.789, z, 0.016, 0.008, 0.267);
    for (const u of [-1, 1])
      for (const t of [-1, 1]) chair(r, 0.917 * u, z + t * 0.457, u * Q, "graphite", "steel", true);
  }
  for (const t of [-1, 1]) r.box("base", t * 1.686, 0.418, -3.355, 0.236, 0.116, 0.043);
  r.box("grille", 0, 2.778, 0, 4.633, 0.032, 6.701);
  range(4, 1.716, (z) => {
    r.box("steel", -0.124, 2.731, z, 0.658, 0.062, 0.664);
    r.box("lamp", -0.124, 2.701, z, 0.625, 0.041, 0.625);
  });
  range(4, 0.039, (u) => r.box("slate", -1.423 + u, 2.749, -0.488, 0.019, 0.019, 4.587));
  r.entry(-1.69, 2.714, -0.49, -0.145);
  return r;
}
