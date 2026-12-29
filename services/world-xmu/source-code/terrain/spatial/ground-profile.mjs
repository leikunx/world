// Read one straight transect of an existing triangular ground surface.
// X/Z and heights are metres. No stair, bridge, floor or other walk support is inferred.
export function groundProfile(from, to, height, { cellM, stepM }) {
  for (const p of [from, to])
    if (!Array.isArray(p) || p.length !== 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1]))
      throw Error("Invalid profile endpoint");
  const [x, z] = from;
  const dx = to[0] - x,
    dz = to[1] - z;
  const lengthM = Math.hypot(dx, dz);
  if (!(lengthM > 0 && Number.isFinite(lengthM))) throw Error("Invalid profile length");
  const spacing = stepM === undefined ? cellM : stepM;
  if (!Number.isFinite(spacing) || spacing <= 0 || lengthM / spacing > 1e6)
    throw Error("Invalid or excessive sampling range");

  // The grid must align with the origin and use the NE–SW diagonal (x + z is constant).
  const distances = [0, lengthM];
  if (stepM === undefined) {
    for (const [a, b] of [
      [x, to[0]],
      [z, to[1]],
      [x + z, to[0] + to[1]],
    ]) {
      if (![a, b].every((v) => Number.isSafeInteger(Math.floor(v / cellM))))
        throw Error("Invalid grid index");
      const lo = Math.floor(Math.min(a, b) / cellM),
        hi = Math.ceil(Math.max(a, b) / cellM);
      for (let i = lo + 1; i < hi; i++) {
        const t = (i * cellM - a) / (b - a);
        if (t > 0 && t < 1) distances.push(t * lengthM);
      }
    }
  } else {
    for (let i = 1; i * stepM < lengthM; i++) distances.push(i * stepM);
  }
  distances.sort((a, b) => a - b);
  const eps = lengthM * 1e-10;
  const points = [];
  function sample(s) {
    const t = s / lengthM;
    const xz = s === lengthM ? [...to] : [x + t * dx, z + t * dz];
    const y = height(...xz);
    if (!Number.isFinite(y)) throw Error("Missing ground height at " + xz);
    return { s, xz, y };
  }
  for (const s of distances) {
    if (s !== lengthM && s > lengthM - eps) continue;
    if (!points.length || s - points.at(-1).s > eps) points.push(sample(s));
  }
  let minGrade = null,
    maxGrade = null,
    maxResidualM = 0;
  let highest = points[0],
    lowest = points[0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    const grade = (b.y - a.y) / (b.s - a.s);
    if (!Number.isFinite(grade)) throw Error("Invalid grade");
    const segment = { fromM: a.s, toM: b.s, grade };
    if (!minGrade || grade < minGrade.grade) minGrade = segment;
    if (!maxGrade || grade > maxGrade.grade) maxGrade = segment;
    if (b.y > highest.y) highest = b;
    if (b.y < lowest.y) lowest = b;
    for (const f of [0.25, 0.5, 0.75]) {
      const observed = sample(a.s + (b.s - a.s) * f);
      const expected = a.y + (b.y - a.y) * f;
      maxResidualM = Math.max(maxResidualM, Math.abs(observed.y - expected));
    }
  }
  return {
    sampling: stepM === undefined ? "triangles" : "interval",
    spacingM: spacing,
    lengthM,
    count: points.length,
    start: points[0],
    end: points.at(-1),
    deltaM: points.at(-1).y - points[0].y,
    highest,
    lowest,
    minGrade,
    maxGrade,
    maxResidualM,
  };
}
