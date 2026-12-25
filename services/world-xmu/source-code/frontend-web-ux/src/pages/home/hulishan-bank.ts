import { type Campus, post, ridge, round } from "./campus";
import { canopy, flowers } from "./plants";
import { segments } from "./terrain";
import { terrainHeight } from "./relief";
import { beachPromenade } from "./hulishan-line";

// Easting of the centre line by southing. Clip the vegetation against the
// outer envelope, not just the point directly opposite a trunk.
export function headlandX(z: number) {
  for (let i = 1; i < beachPromenade.length; i++) {
    const [x, before] = beachPromenade[i - 1]!,
      [u, after] = beachPromenade[i]!;
    if (z <= after) return x + (u - x) * Math.max(0, (z - before) / (after - before));
  }
  return beachPromenade.at(-1)![0];
}

export function woodedBank(c: Campus) {
  // Preserve the rest of the campus random stream including the bus yard.
  const base = c.base;
  c.base = 0;
  for (let i = 0; i < 90; i++) {
    const z = 443 + i * 2.44;
    const y = Math.max(0, 22 * Math.sin(i * 0.032)) * Math.min(1, i / 15);
    const x = headlandX(z + 20) + 24 + c.rnd() * 29;
    const h = terrainHeight(x, z);
    c.add(ridge, x, h + y * 0.22, z, 17, 6 + y * 0.73, 20, i % 3 ? "#546a43" : "#50623c", i);
    c.add(canopy, x - 9, h + y * 0.81 + 5, z, 21, 13, 1, i % 3 ? "#577344" : "#6c8047", i);
  }
  for (let i = 0; i < 92; i++) {
    const z = 434 + i * 2.63,
      x = headlandX(z + 8) + 10 + c.rnd() * 9;
    const h = terrainHeight(x, z);
    const rise = 3 + c.rnd() * 5;
    c.add(ridge, x, h - 1, z, 5, rise, 6, i % 3 ? "#7d7559" : "#978261", i);
    const tree = 4 + c.rnd() * 6;
    c.add(post, x, h + rise + 0.4, z, 0.17, tree, 0.17, "#68543e");
    for (const a of [0, 1.57])
      c.add(
        canopy,
        x,
        h + rise + tree * 0.46,
        z,
        10,
        tree,
        1,
        i % 3 ? "#58703b" : "#708050",
        i + a,
      );
  }
  // The limestone-coloured retaining wall is on the inland side. The
  // high pieces step up behind it and end before the exposed tip.
  segments(
    [
      [16, 438],
      [34, 470],
      [62, 497],
      [76, 523],
      [80, 546],
      [83, 562],
    ],
    (x, z, len, angle) => {
      c.place(x, z, angle);
      const y = z < 462 ? 7.1 : z < 501 ? 10.1 : 11.45;
      const h = y - terrainHeight(x, z) + 3.5;
      c.box(0, y - h / 2, 0, len + 0.28, h, 1.35, "#a79477");
      c.solid(0, 0, len + 0.28, 1.35, h, true, y);
      c.box(0, y + 0.04, 0, len + 0.4, 0.22, 1.65, "#d6c4a5");
      c.box(0, y - 0.47, 0, len + 0.3, 0.12, 1.44, "#c6b399");
      for (let k = 0; k < 8; k++) {
        const count = Math.ceil(len / 1.78);
        for (let j = 0; j < count; j++) {
          const u = (j + 0.5 + (k % 2) * 0.37) / count;
          c.box(
            (u - 0.5) * len,
            y - 0.81 - 0.46 * k,
            0.66,
            len / count - 0.027,
            0.431,
            0.089,
            ["#b4a283", "#ad9876", "#bdac90", "#9f8b71"][(k * 5 + j * 7) % 4]!,
          );
        }
      }
      for (let j = -len / 2 + 1; j < len / 2; j += 2.78)
        c.box(j, y + 0.31, 0, 1.62, 0.48, 1.08, "#bfaf96");
    },
  );
  c.place();
  floweringBank(c);
  c.base = base;
}

// The flowering shrubs are *inland* of the deck. In the seaward view
// the wall gives way first to low magenta drifts, then to the tree line.
// No use of c.rnd(): the adjoining district shares its random stream.
function floweringBank(c: Campus) {
  for (let i = 0; i < 19; i++) {
    const z = 550 + i * 2.37;
    const x = headlandX(z) + 13.4 + 1.78 * Math.sin(i * 0.63);
    const crest = 10.7 + 1.3 * Math.cos(i * 0.53) + 0.57 * Math.sin(i * 1.84);
    const unit = 2.75 + 0.83 * Math.cos(i * 1.1);
    const leaf = i % 3 ? "#4d6a30" : "#677c37";
    c.add(ridge, x + 1.27, crest - 4.9, z, 3.9, 4.48, 4.07, leaf, i);
    c.add(canopy, x - 0.37, crest - 1.75, z, unit * 2.9, 6.3, 1, leaf, 1.36 + i * 0.13);
    c.add(canopy, x, crest - 0.38, z, unit * 2.46, 5.3, 1, leaf, 2.9 + i * 0.25);
    if (i % 7 === 0 || i > 15) continue;
    c.add(flowers, x - 1.86, crest - 0.62, z, unit * 1.9, 3.94, 1, "#e08ab2", 1.52 + i * 0.18);
    for (let k = 0; k < 11; k++) {
      const a = k * 2.4 + i,
        t = 0.26 + 0.14 * Math.sin(k * 23 + i);
      const px = x - 1.73 + 0.77 * Math.cos(a * 0.8);
      const pz = z + 1.91 * Math.sin(a);
      const h = crest + 0.64 * Math.cos(a) - 0.064 * k * k + 1.18;
      const pink = ["#b52966", "#d0397c", "#dc5481", "#821852", "#f27492"][(k + i * 7) % 5]!;
      c.add(round, px, h, pz, t * 0.86, t * 1.32, t * 1.61, pink, a);
    }
  }
  for (let i = 0; i < 6; i++) {
    const z = 552 + 8 * i,
      x = headlandX(z) + 17;
    const top = 18.7 + 1.96 * Math.cos(i * 1.57);
    c.add(post, x, top * 0.47, z, 0.34, top, 0.34, "#574935");
    for (let j = 0; j < 3; j++) {
      const a = (j * Math.PI) / 3 + i;
      c.add(
        canopy,
        x - 2.2 + 1.8 * Math.cos(a),
        top - 1.4 + j * 0.7,
        z + 1.9 * Math.sin(a),
        13.2,
        10.3,
        1,
        j === 1 ? "#476e38" : "#315b39",
        a,
      );
    }
  }
}
