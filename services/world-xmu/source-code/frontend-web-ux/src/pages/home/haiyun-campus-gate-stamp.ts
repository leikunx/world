import { inStampPorch, type StampPorch } from "../../../../backend-service/landmarks";
import { teachingGate } from "./east-plan";
import { haiyunCampusGate } from "./haiyun-campus-gate";

export const haiyunCampusGateStampKey = haiyunCampusGate.key;

// The paved opening is 7.5 m wide. The booth starts 3.66 m off axis
// and the first crosswalk stripe starts 11.48 m in front of the gate.
export const haiyunCampusGatePorch: StampPorch = {
  x: teachingGate.x,
  z: teachingGate.z,
  sin: Math.sin(teachingGate.yaw),
  cos: Math.cos(teachingGate.yaw),
  start: -3,
  end: 7,
  halfWidth: 3.2,
};

export function haiyunCampusGateStampApproach(x: number, z: number) {
  return inStampPorch(haiyunCampusGatePorch, x, z);
}
