import { coachwork as build } from "./sport-wheels";
import { enamel } from "./details";
import type { Group } from "three";

export function coachwork(car: Group) {
  return build(car, enamel);
}
