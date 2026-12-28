import type { Point } from "./game";
import lots from "../../../../../data/survey/haiyun-neighbors/footprints.json" with { type: "json" };
import { sportsSouthEntrance, sportsSouthPoint } from "./haiyun-sports-south-frame";
import { terrainHeight } from "./relief";

type PhaseId = "N01" | "N02" | "N03" | "N04" | "N05" | "N06";
type Stop = {
  readonly id: PhaseId;
  readonly key: `seaside-${PhaseId}`;
  readonly walk: Point;
  readonly look: Point;
  readonly pitch: number;
};
type Porch = Stop & {
  readonly door: Point;
  readonly yaw: number;
  readonly front: number;
  readonly width: number;
  readonly top: number;
};

function lot(id: PhaseId) {
  return lots.buildings.find((building) => building.id === id)!;
}

function project(x: number, z: number, yaw: number, u: number, v: number): Point {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return { x: x + u * cos + v * sin, z: z - u * sin + v * cos };
}

function exterior(id: PhaseId, walk: Point, look: Point, pitch: number): Stop {
  return { id, key: `seaside-${id}`, walk, look, pitch };
}

// Door and stair offsets follow the phase-two exterior kit in model metres.
function porch(
  id: PhaseId,
  side: "north" | "south" | "east",
  lane: { u?: number; sill: number; walk: number; width: number; rise: number; pitch: number },
): Porch {
  const building = lot(id);
  const yaw = building.yaw + { north: Math.PI, south: 0, east: Math.PI / 2 }[side];
  const facade = (side === "east" ? building.width : building.depth) / 2;
  const { x, z } = building;
  const door = project(x, z, yaw, lane.u ?? 0, facade + lane.sill);
  const walk = project(x, z, yaw, lane.u ?? 0, facade + lane.walk);
  return {
    ...exterior(id, walk, door, lane.pitch),
    door,
    yaw,
    front: lane.walk - lane.sill,
    width: lane.width,
    top: Math.max(terrainHeight(x, z) + 0.12 + lane.rise, terrainHeight(walk.x, walk.z)),
  };
}

const hall = lot("N01");
const hallEast = hall.yaw + Math.PI / 2;
const eastHall = exterior(
  "N01",
  project(hall.x, hall.z, hallEast, -3.7, hall.width / 2 + 7),
  project(hall.x, hall.z, hallEast, -3.7, hall.width / 2 + 0.69),
  -0.24,
);
const film = lot("N03");
const eastFilm = exterior(
  "N03",
  project(film.x, film.z, film.yaw, 24.5, 29),
  project(film.x, film.z, film.yaw, 19.46, 18.9),
  -0.22,
);

const northFilm = porch("N02", "north", {
  sill: 3.13,
  walk: 8.3,
  width: 6.24,
  rise: 0.14,
  pitch: -0.23,
});
const southFilm = porch("N02", "south", {
  u: 3.6,
  sill: 1.08,
  walk: 4.8,
  width: 11.42,
  rise: 0.12,
  pitch: -0.17,
});
const northDewang = porch("N04", "north", {
  sill: 0.92,
  walk: 4.8,
  width: 5.71,
  rise: 0.45,
  pitch: -0.18,
});
const eastDewang = porch("N05", "east", {
  sill: 1.54,
  walk: 13.1,
  width: 10,
  rise: 0.75,
  pitch: -0.15,
});
const southHallDoor = sportsSouthPoint(0, sportsSouthEntrance.door);
const southHall: Porch = {
  ...exterior("N06", sportsSouthPoint(0, sportsSouthEntrance.apron), southHallDoor, -0.18),
  door: southHallDoor,
  yaw: sportsSouthEntrance.yaw,
  front: sportsSouthEntrance.apron - sportsSouthEntrance.door,
  width: sportsSouthEntrance.width,
  top: sportsSouthEntrance.sill,
};

export const haiyunPhaseStops: readonly Stop[] = [
  eastHall,
  northFilm,
  eastFilm,
  northDewang,
  eastDewang,
  southHall,
];

// N01 shares the hall with N06. N03's glass stair core is a viewing target.
export const haiyunPhasePorches: readonly Porch[] = [
  northFilm,
  southFilm,
  northDewang,
  eastDewang,
  southHall,
];

export function haiyunPhaseStop(key: string) {
  return haiyunPhaseStops.find((stop) => stop.key === key);
}
