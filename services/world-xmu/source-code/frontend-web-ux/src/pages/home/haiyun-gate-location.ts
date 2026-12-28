import { northGate } from "./east-plan";

const northGateCos = Math.cos(northGate.yaw);
const northGateSin = Math.sin(northGate.yaw);
export function atNorthGate(x: number, z: number) {
  const dx = x - northGate.x;
  const dz = z - northGate.z;
  const front = dx * northGateSin + dz * northGateCos;
  return front >= -5 && front <= 6.9 && Math.abs(dx * northGateCos - dz * northGateSin) <= 13;
}

// South end of the east shelter, checked against the transit platform in
// haiyun-campus-gate.test.ts. Walking and stamp prompts use it before bus routes load.
export const stationSouthApron = { x: 974.223, z: 468.244 };
