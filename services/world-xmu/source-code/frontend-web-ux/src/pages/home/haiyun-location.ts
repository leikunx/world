import { blockOutline, northGate, staffPlan } from "./east-plan";
import { type Gate, gates } from "./gates";
import { distanceToSegment, inside, map } from "./geography";
import { atNorthGate } from "./haiyun-gate-location";
import { districtRing } from "./perimeter-lines";
import { nearTeaching } from "./zengcuoan-plan";

const north = { name: "海韵北区教工住宅", en: "Haiyun North Staff Housing" };
const phaseII = { name: "海韵教工住宅二期", en: "Haiyun Staff Housing II" };
const northEntrance = { name: "海韵北区 · 教工住宅门", en: "Haiyun North Staff Housing Gate" };
const housing = { name: "海韵北区住宅", en: "Haiyun North" };
const street = { name: "曾厝垵北二路", en: "Zengcuoan North Second Road" };
const apartments = { name: "海韵学生公寓", en: "Haiyun Student Apartments" };
const mainEntrance = { name: "厦大学生公寓", en: "Student Apartments" };
const westEntrance = { name: "海韵学生公寓西门", en: "Haiyun Student Apartments West Gate" };

const northRing = districtRing("教工区一期");
const phaseIIRing = districtRing("教工区二期");
const apartmentsRing = districtRing("学生公寓");
const mainGate = gates.find((gate) => gate.id === "apartments")!;
const westGate = gates.find((gate) => gate.id === "apartments-west")!;
const northSecondRoad = map.roads.find(([id]) => id === 127162237);
const streetPath = northSecondRoad?.[3] ?? [];
const streetHalfWidth = (northSecondRoad?.[1] ?? 0) / 2;

// Site 324 has its own named walkthrough and modeled building apron.
const [staffX, staffZ, staffYaw, staffWidth, staffDepth] = staffPlan[2]!;
const housingFront = blockOutline([staffX, staffZ, staffYaw, staffWidth + 8, staffDepth + 14]);

function atStudentGate(gate: Gate, x: number, z: number, outside: number) {
  const dx = x - gate.x;
  const dz = z - gate.z;
  const cos = Math.cos(gate.yaw);
  const sin = Math.sin(gate.yaw);
  const front = dx * sin + dz * cos;
  return front >= -5 && front <= outside && Math.abs(dx * cos - dz * sin) <= gate.width / 2;
}

function onNorthSecondRoad(x: number, z: number) {
  // Include the shoulders at the north gate where players step back for
  // the reference views, and the opposite sidewalk at the student west gate.
  let width = streetHalfWidth;
  if (Math.hypot(x - northGate.x, z - northGate.z) <= 25) width = 8;
  if (Math.hypot(x - westGate.x, z - westGate.z) <= 14) width = 5;
  return streetPath.some(
    (end, i) => i > 0 && distanceToSegment(x, z, streetPath[i - 1]!, end) <= width,
  );
}

export function haiyunLocation(x: number, z: number): { name: string; en: string } | undefined {
  if (atNorthGate(x, z)) return northEntrance;
  if (atStudentGate(mainGate, x, z, 7.5)) return mainEntrance;
  if (atStudentGate(westGate, x, z, 3)) return westEntrance;
  if (inside(northRing, x, z)) return inside(housingFront, x, z) ? housing : north;
  if (inside(phaseIIRing, x, z)) return phaseII;
  if (onNorthSecondRoad(x, z)) return street;
  // Preserve the teaching building and dining forecourts for the local HUD.
  if (inside(apartmentsRing, x, z) && !nearTeaching(x, z)) return apartments;
}
