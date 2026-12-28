import {
  haiyunStudentArrival,
  haiyunStudentGate,
  haiyunStudentIndex,
  haiyunStudentKey,
  stops,
} from "../../../../backend-service/landmarks";
import type { WalkTarget } from "./game";

const pitch = -0.06;
export const haiyunStudentWalk: [number, number, number, number] = [
  haiyunStudentArrival.x,
  haiyunStudentArrival.z,
  -haiyunStudentGate.yaw,
  pitch,
];

export const haiyunStudentStop = {
  ...stops[haiyunStudentIndex]!,
  key: haiyunStudentKey,
  entrance: { x: haiyunStudentGate.x, z: haiyunStudentGate.z },
  pitch,
  arrivalHint: "海韵学生公寓生活区 · 曾厝垵北路主入口外",
} satisfies WalkTarget;
