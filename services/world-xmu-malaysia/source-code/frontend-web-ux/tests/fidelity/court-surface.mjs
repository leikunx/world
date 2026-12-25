// Diagnostic only. These nadir shots never replace the locked panorama cameras.
// Run with Bun and an empty, private output directory outside the service.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { volleyballBank, tennisBank } from "../../src/districts.ts";

const service = fileURLToPath(new URL("../../../../", import.meta.url));
assert(process.argv[2], "Specify a new directory");
const out = resolve(process.argv[2]);
assert(relative(service, out).startsWith(".." + sep));
await mkdir(out);
const courts = [volleyballBank, tennisBank];
const height = 22;
const views = courts.map(({ kind, x, z, yaw }) => ({
  key: kind,
  eye: { x, y: height, z, yaw, pitch: -Math.PI / 2 },
  dark: 0,
  hfov: 90,
}));
const file = join(out, "positions.json");
await writeFile(file, JSON.stringify(views, null, 2));
execFileSync(
  "node",
  [fileURLToPath(new URL("./capture.mjs", import.meta.url)), join(out, "frames"), file],
  { cwd: service, stdio: "inherit" },
);
const results = [];
for (const { kind, laneWidth, laneDepth } of courts) {
  const { data, info } = await sharp(join(out, "frames", kind + ".png"))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [960, 540, 3]);
  const scale = info.width / (2 * height);
  // In VT001 + VT149 blue is strongest behind the near baseline and
  // in part of the left alley. On VT151 the stripe is on the right.
  // Registration estimates are for regression only, never survey data.
  const sample = (x, z) => {
    const i =
      3 *
      (Math.floor(info.height / 2 + z * scale) * info.width +
        Math.floor(info.width / 2 + x * scale));
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    return { blue: b - r > 24 && g - r > 10 && b - g > 4, luma: 0.3 * r + 0.59 * g + 0.11 * b };
  };
  function blue(x1, x2, z1, z2) {
    let n = 0,
      found = 0;
    for (let x = x1; x <= x2; x += 0.07)
      for (let z = z1; z <= z2; z += 0.07) {
        n++;
        found += Number(sample(x, z).blue);
      }
    return found / n;
  }
  const worn =
    kind === "volleyball"
      ? [
          blue(-5.6, -4.72, 5.08, 5.9),
          blue(-3.85, 1.22, 10.28, 10.69),
          blue(5.92, 6.65, 9.37, 10.46),
        ]
      : [blue(5.74, 7.84, 7.67, 7.99), blue(6.55, 7.96, -3.42, -0.85)];
  const rim = laneWidth / 2;
  const inside = blue(-rim + 0.31, rim - 0.31, -8.5, 8.5);
  const opposite = blue(-4, -1.2, -10.46, -9.92);
  for (const sign of [-1, 1]) {
    let ink = 0,
      total = 0;
    for (let z = -laneDepth / 2 + 0.62; z < laneDepth / 2 - 0.62; z += 0.06) {
      if (Math.abs(z) < 1.75) continue;
      total++;
      const x = sign * rim;
      const line = Math.max(...[-0.034, 0, 0.034].map((dx) => sample(x + dx, z).luma));
      ink += Number(line > Math.max(sample(x - 0.16, z).luma, sample(x + 0.16, z).luma) + 15);
    }
    results.push({
      kind,
      sign,
      inside,
      opposite,
      weakest: Math.min(...worn),
      white: ink / total,
      samples: total,
    });
  }
}
console.table(results);
await writeFile(join(out, "coverage.json"), JSON.stringify(results, null, 2) + "\n");
for (const row of results) {
  assert(
    row.inside < 0.04 && row.opposite < 0.04,
    "the colour must stay outside the playing area and off the opposite baseline",
  );
  assert(row.weakest > 0.4, "blue paint should remain readable in each remnant");
  assert(row.white > 0.64, "each white sideline must stay visible");
}
