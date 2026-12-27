// Match the courtyard axes in historic.ts. Local z is positive in front of the façades.
const originX = -977;
const originZ = -250;
const axis = -0.437;
const cos = Math.cos(axis);
const sin = Math.sin(axis);
const luxun = { site: "b382375", pin: "m389792", x: 57.72, standOff: 6.75 };
const history = { site: "b382373", pin: "m389666", x: 0, standOff: 6.2 };
const stops = [luxun, history];

function fromCourtyard(x: number, z: number) {
  return { x: originX + x * cos + z * sin, z: originZ - x * sin + z * cos };
}

export function museumApproach(x: number, z: number): string | undefined {
  const dx = x - originX;
  const dz = z - originZ;
  const along = dx * cos - dz * sin;
  const front = dx * sin + dz * cos;
  if (front < -1 || front > 12) return;

  // The plaque and white signs occupy one bay. Open the approach slightly
  // towards the facing road, clear of the adjacent arcade bays.
  const extra = Math.min(1.75, Math.max(0, (front - 3) * 0.5));
  if (Math.abs(along - luxun.x) <= 3 + extra) return luxun.site;

  // The central hall has three front arches and the statue lies farther out.
  if (Math.abs(along - history.x) <= 7) return history.site;
}

export function museumWalk(key: string) {
  const stop = stops.find(({ site, pin }) => key === site || key === pin);
  if (!stop) return;
  return {
    ...fromCourtyard(stop.x, stop.standOff),
    yaw: -axis,
    entrance: fromCourtyard(stop.x, 0),
  };
}
