import { visitorLanes } from "@libraries/xmu-traveler/visitors";
import { footpaths } from "./footpaths";
import { elevation } from "./elevation";

export const { walkers, visitors } = visitorLanes(footpaths, elevation);
