// Compare existing game heights only at vertices of the full packed grid.
// The upstream products are listed for attribution, not resampled here.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import source from "../../../data/survey/spatial/ground-source.json";
import frame from "../../../test/dataset/坐标系统.json";
import {
  completeGrid,
  grid,
  gridHeights,
  unpack,
} from "../../frontend-web-ux/src/pages/home/heightmap";
import { gridHeight, terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";

const path = "data/survey/terrain/ground.json";

export function checkSource(data, bytes) {
  if (
    data.version !== "1.0.0" ||
    data.role !== "gameGround" ||
    data.frame !== frame.版本 ||
    data.unit !== "m" ||
    data.zeroY !== "game-coast" ||
    !isDeepStrictEqual(data.axes, ["east", "up", "south"]) ||
    !isDeepStrictEqual(data.field, {
      surveyed: false,
      verticalDatum: null,
      originElevationM: null,
      horizontalErrorM: null,
      verticalErrorM: null,
    })
  )
    throw Error("Ground reference or measurement claim changed");
  const s = data.source;
  if (
    s.path !== path ||
    s.grade !== "C" ||
    s.quantizationM !== 0.01 ||
    s.bytes !== bytes.length ||
    createHash("sha256").update(bytes).digest("hex") !== s.sha256
  )
    throw Error("Ground source mismatch");
  if (
    data.upstream.record !== frame.高程依据 ||
    data.upstream.nominalArcSeconds !== 1 ||
    !isDeepStrictEqual(
      data.stages.map((r) => r.id),
      ["decoded", "adjusted", "grid", "terrain"],
    )
  )
    throw Error("Recheck source stages");
  const raw = JSON.parse(bytes.toString("utf8"));
  if (
    !isDeepStrictEqual(raw.grid, s.grid) ||
    !isDeepStrictEqual(s.grid, grid) ||
    s.count !== (grid.cols + 1) * (grid.rows + 1)
  )
    throw Error("Grid extent mismatch");
  return raw;
}

export function compareStages(spec, readers) {
  const ids = ["decoded", "adjusted", "grid", "terrain"];
  const pairs = [
    [0, 1],
    [1, 2],
    [2, 3],
    [0, 3],
  ].map(([from, to]) => ({
    from: ids[from],
    to: ids[to],
    changed: 0,
    aboveCm: 0,
    largest: null,
  }));
  const { x, z, cols, rows, step } = spec;
  if (
    ![x, z, step].every(Number.isFinite) ||
    step <= 0 ||
    ![cols, rows].every((n) => Number.isSafeInteger(n) && n > 0)
  )
    throw Error("Invalid grid");
  let count = 0,
    min = Infinity,
    max = -Infinity;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const a = x + i * step,
        b = z + j * step;
      const values = ids.map((id) => readers[id](a, b, count));
      if (!values.every(Number.isFinite)) throw Error("Missing height at " + [a, b]);
      const [decoded, adjusted, grid, terrain] = values;
      min = Math.min(min, decoded);
      max = Math.max(max, decoded);
      for (const [k, delta] of [
        adjusted - decoded,
        grid - adjusted,
        terrain - grid,
        terrain - decoded,
      ].entries()) {
        const r = pairs[k],
          abs = Math.abs(delta);
        if (!Number.isFinite(abs)) throw Error("Non-finite height difference");
        if (!abs) continue;
        r.changed++;
        if (abs > 0.01) r.aboveCm++;
        if (!r.largest || abs > Math.abs(r.largest.deltaM))
          r.largest = { xz: [a, b], deltaM: delta };
      }
      count++;
    }
  return { count, rangeM: [min, max].map((y) => +y.toFixed(2)), pairs };
}

export function auditGround() {
  if (!completeGrid) throw Error("Full local grid required");
  const raw = checkSource(source, readFileSync(new URL("../../../" + path, import.meta.url)));
  const decoded = unpack(raw.cm, raw.predictor);
  if (decoded.length !== source.source.count || gridHeights.length !== decoded.length)
    throw Error("Ground count mismatch");
  // Canonical little-endian centimetres, independent of the host byte order.
  const cm = Buffer.alloc(2 * decoded.length);
  let zeroCount = 0;
  for (let k = 0; k < decoded.length; k++) {
    if (!Number.isFinite(decoded[k])) throw Error("Missing decoded height");
    if (decoded[k] === 0) zeroCount++;
    cm.writeInt16LE(Math.round(decoded[k] * 100), k * 2);
  }
  const canonical = {
    format: "Int16LE cm",
    sha256: createHash("sha256").update(cm).digest("hex"),
    zeroCount,
  };
  if (!isDeepStrictEqual(canonical, source.decoded)) throw Error("Decoded grid mismatch");
  const report = compareStages(raw.grid, {
    decoded: (_x, _z, k) => decoded[k],
    adjusted: (_x, _z, k) => gridHeights[k],
    grid: gridHeight,
    terrain: terrainHeight,
  });
  if (!isDeepStrictEqual(report.rangeM, source.source.rangeM)) throw Error("Recheck decoded range");
  return {
    source: source.source.sha256,
    frame: source.frame,
    unit: source.unit,
    field: source.field,
    decoded: canonical,
    ...report,
  };
}

if (import.meta.main) console.log(JSON.stringify(auditGround(), null, 2));
