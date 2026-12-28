import { birthdayView } from "./dining-places";
import type { Place } from "./site";

// First-floor room in the north wing of Chengde. This trip is loaded only
// from its own link. Switching to walking keeps the current position.
export const departure: Place = {
  id: "covered-walk",
  name: "成德楼教室",
  x: 85.62167,
  z: -145,
  heading: 0,
  pitch: 0,
  pin: [85.62, 1.8, -145],
  note: "从教室门口出发，沿风雨长廊前往游戏中的食堂一楼。",
};
export const lunch: Place = {
  ...birthdayView,
  trail: [
    [departure.x, -147.5],
    [78, -147.5],
    [78, -136.5],
    [68.8, -136.36],
    // South down the arcade, then around the back of the clock.
    [68.8, -47.6],
    [65.68, -47.6],
    [65.68, -43],
    [65.86, -40.6],
    [65.86, -25.12],
    [65.68, -24.04],
    [65.68, -20.4],
    [69, -20.4],
    [69, 0.67],
    [63, 0.67],
    [63, 15.7],
    [58, 15.7],
    [58, 20],
    // Pass the west end of the residences and turn under the canopy.
    [57.45, 35.5],
    [57.45, 60.5],
    [58, 71.8],
    [56.05, 71.8],
    [56.05, 83.8],
    [40, 83.8],
    // Turn after clearing the glass door. Follow the gap between the
    // window sill and the first bench, then face the birthday mural.
    [40, 90.25],
    [birthdayView.x, 90.25],
  ],
};
