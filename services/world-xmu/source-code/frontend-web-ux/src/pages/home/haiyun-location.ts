import { blockOutline, northGate, staffPlan, westCourt } from "./east-plan";
import { type Gate, gates } from "./gates";
import { distanceToSegment, inside, map } from "./geography";
import { atNorthGate } from "./haiyun-gate-location";
import { districtRing } from "./perimeter-lines";
import { archAxis, nearTeaching, teachingSite } from "./zengcuoan-plan";

const north = { name: "海韵北区教工住宅", en: "Haiyun North Staff Housing" };
const phaseII = { name: "海韵教工住宅二期", en: "Haiyun Staff Housing II" };
const northEntrance = { name: "海韵北区 · 教工住宅门", en: "Haiyun North Staff Housing Gate" };
const housing = { name: "海韵北区住宅", en: "Haiyun North" };
const street = { name: "曾厝垵北二路", en: "Zengcuoan North Second Road" };
const apartments = { name: "海韵学生公寓", en: "Haiyun Student Apartments" };
const mainEntrance = { name: "厦大学生公寓", en: "Student Apartments" };
const westEntrance = { name: "海韵学生公寓西门", en: "Haiyun Student Apartments West Gate" };
const teachingBuilding = { name: "曾厝垵学生公寓教学楼", en: "Zengcuoan Classrooms" };
const archMeeting = { name: "双塔穿廊会合点", en: "Twin Towers Passage Meeting Point" };

const northRing = districtRing("教工区一期");
const phaseIIRing = districtRing("教工区二期");
const apartmentsRing = districtRing("学生公寓");
const mainGate = gates.find((gate) => gate.id === "apartments")!;
const westGate = gates.find((gate) => gate.id === "apartments-west")!;
const northSecondRoad = map.roads.find(([id]) => id === 127162237);
const streetPath = northSecondRoad?.[3] ?? [];
const streetHalfWidth = (northSecondRoad?.[1] ?? 0) / 2;
const westForecourtDepth = Math.hypot(westCourt.x - westGate.x, westCourt.z - westGate.z) + 0.75;
const [teachingX, teachingZ, teachingYaw] = teachingSite;
const teachingCos = Math.cos(teachingYaw);
const teachingSin = Math.sin(teachingYaw);

// Site 324 has its own named walkthrough and modeled building apron.
const [staffX, staffZ, staffYaw, staffWidth, staffDepth] = staffPlan[2]!;
const housingFront = blockOutline([staffX, staffZ, staffYaw, staffWidth + 8, staffDepth + 14]);

function atStudentGate(gate: Gate, x: number, z: number, outside: number, inward = 5) {
  const dx = x - gate.x;
  const dz = z - gate.z;
  const cos = Math.cos(gate.yaw);
  const sin = Math.sin(gate.yaw);
  const front = dx * sin + dz * cos;
  return front >= -inward && front <= outside && Math.abs(dx * cos - dz * sin) <= gate.width / 2;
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
  if (atStudentGate(westGate, x, z, 3, westForecourtDepth)) return westEntrance;
  if (inside(northRing, x, z)) return inside(housingFront, x, z) ? housing : north;
  if (inside(phaseIIRing, x, z)) return phaseII;
  if (onNorthSecondRoad(x, z)) return street;
  // Preserve the teaching building and dining forecourts for the local HUD.
  if (inside(apartmentsRing, x, z) && !nearTeaching(x, z)) return apartments;
}

export function teachingFrontLocation(
  x: number,
  z: number,
): { name: string; en: string } | undefined {
  const dx = x - teachingX;
  const dz = z - teachingZ;
  const acrossArch = dx * teachingCos - dz * teachingSin - archAxis;
  const towardCourt = dx * teachingSin + dz * teachingCos;
  // The sheltered 4.8 m opening joins the south colonnade at its back.
  if (Math.abs(acrossArch) <= 2.4 && towardCourt >= 10 && towardCourt <= 15.5) return archMeeting;
  // Follow the paved rectangle in apartment-walk through the bike racks.
  if (Math.abs(acrossArch) <= 21.6 && towardCourt >= 10.35 && towardCourt <= 34.7)
    return teachingBuilding;
}
