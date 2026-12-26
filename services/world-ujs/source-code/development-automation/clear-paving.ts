// The overview uses the maximum height within each 10-unit cell. On a
// cross slope that puts the high side of a ramp under its low side.
// Limit the background mesh where it would break through the paving.
// The detailed terrain, pavement and navigation surfaces stay independent.
type Point = [number, number, number];

function clip(points: Point[], side: (p: Point) => number) {
  const result: Point[] = [];
  let prev = points.at(-1)!;
  for (const p of points) {
    const a = side(prev), b = side(p);
    if ((a < 0) !== (b < 0)) {
      const t = a / (a-b);
      result.push([prev[0]+t*(p[0]-prev[0]), prev[1]+t*(p[1]-prev[1]), prev[2]+t*(p[2]-prev[2])]);
    }
    if (b >= 0) result.push(p);
    prev = p;
  }
  return result;
}

export function clearPaving(grid: Int16Array, paving: Float32Array[]) {
  const drop = new Int32Array(grid.length);
  const size = 180, missing = -32000;
  if (grid.length !== size*size) throw Error("Invalid hill grid");
  for (const face of paving) {
    // Convert to the same units as terrainMesh, retaining the height
    // offset and full precision of the model during intersection.
    const points: Point[] = [0,3,6].map(i => [face[i]/10+90, face[i+1]/10+85, face[i+2]*252+240]);
    const [[a,b],[c,d],[e,f]] = points;
    if ((c-a)*(f-b) <= (e-a)*(d-b)) continue;
    for (let y=Math.max(0,Math.floor(Math.min(b,d,f))); y<=Math.min(size-2,Math.floor(Math.max(b,d,f))); y++) {
      for (let x=Math.max(0,Math.floor(Math.min(a,c,e))); x<=Math.min(size-2,Math.floor(Math.max(a,c,e))); x++) {
        const start = y*size+x;
        for (const sign of [1,-1]) {
          const i = sign===1 ? start : start+size+1;
          const j = i+sign, k = i+size*sign;
          if (grid[i]===missing || grid[j]===missing || grid[k]===missing) continue;
          const origin = sign===1 ? 0 : 1;
          const u = (p: Point) => sign*(p[0]-x-origin);
          const v = (p: Point) => sign*(p[1]-y-origin);
          const polygon = clip(clip(clip(points,u),v), p => 1-u(p)-v(p));
          // On the overlap of two planar triangles the maximum height
          // difference occurs at a vertex, including edge intersections.
          for (const p of polygon) {
            const height = grid[i]+u(p)*(grid[j]-grid[i])+v(p)*(grid[k]-grid[i]);
            const lower = Math.ceil(height-p[2]+2);
            for (const n of [i,j,k]) drop[n] = Math.max(drop[n],lower);
          }
        }
      }
    }
  }
  for (let i=0; i<drop.length; i++) {
    if (!drop[i]) continue;
    if (grid[i]-drop[i]<=missing) throw Error("Paving below terrain range");
    grid[i] -= drop[i];
  }
}
