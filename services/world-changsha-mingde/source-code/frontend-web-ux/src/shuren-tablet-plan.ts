import { hallLevel, relief } from "./shuren-plan";

// The side-wall photo fixes the form of the board. Its position and dimensions
// on the existing gallery wall are estimates for the playable model.
export const flatTablet = {
  x: relief.x,
  width: 6.2,
  base: hallLevel + 1.52,
  height: 2.06,
  face: relief.z - 0.052,
};
