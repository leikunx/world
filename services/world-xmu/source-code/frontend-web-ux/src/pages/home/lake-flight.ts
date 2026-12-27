import type { SaveData } from "../../../../backend-service/save";
import { spawn } from "./opening-route";

// SIM-1, 284 → 001 and 342. The eye is 1.62 m above the pilot's saved feet.
// Keep a little space to the left for both towers on a narrow screen.
// The rendered water surface lies 13 mm above the basin datum.
export const lakeEye = { x: -568, z: -232, y: 27.013 };
export function lakeFlight(previous?: SaveData, aspect = 16 / 9): SaveData {
  const { x, z, y } = lakeEye;
  // Keep the island off the reflected axis. For tablets and portrait give
  // the distant western skyline some room without moving the buildings.
  const offset = Math.max(0.085, Math.min(0.183, 0.183 - (aspect - 1.2) * 0.22));
  const yaw = Math.atan2(-757 - x, z + 337) - offset;
  return {
    version: 1,
    player: { x, z, yaw },
    takeoff: { x, z, yaw },
    flightY: y - 1.62,
    view: yaw,
    pitch: 0.054,
    firstPerson: true,
    daylight: 1,
    driving: false,
    car: { ...(previous?.car ?? spawn.car) },
    carModel: previous?.carModel,
    character: previous?.character,
    outfit: previous?.outfit,
    styles: previous?.styles,
    mechSkin: previous?.mechSkin,
    experiences: previous?.experiences,
    visited: previous?.visited ?? [],
  };
}

export function lakeLens(aspect: number) {
  // Preserve a horizontal span of about 60 degrees in portrait. The
  // landscape lens is tighter so the roof and its reflection read together.
  return Math.min(108, Math.max(53, (360 / Math.PI) * Math.atan(0.58 / aspect)));
}
