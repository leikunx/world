import { boundary, inside, type Place } from "../site";

// This small interface keeps the survey and its geometry out of the east
// gate’s first frame. Distances are in metres in the rotated campus grid.
export const extent = { left: -960, top: -1060, right: 990, bottom: 1020 };
export const onSite = (x: number, z: number) =>
  (x >= 149 && x < 180 && z > -54 && z < -14) || inside(x, z, boundary);

export type StreetMap = {
  additionalStem?(x: number, z: number, altitude: number): boolean;
  clear(x: number, z: number, altitude: number): boolean;
  here(x: number, z: number): Place;
  paint(ctx: CanvasRenderingContext2D): void;
};
let streets: StreetMap | undefined;
export function setStreets(value: StreetMap | undefined) {
  streets = value;
}
export const streetMap = () => streets;
