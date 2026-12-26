import type { SaveData } from "../../../../backend-service/save";
import { gateRadius } from "./siming-transfer";

// Shared by the tiny launcher and the actual scene. Don't import the map or
// Three.js here. They can still be downloading when we select the models.
export const spawn = {
  player: { x: -763.11, z: -518.05, yaw: 1.972 },
  car: { x: -759.92, z: -514.71, yaw: 1.972 },
};

export function nearGate(p: { x: number; z: number }) {
  // The first fitted porch is 79 m away. A saved pose there needs the
  // district before movement, even on a metered connection.
  return Math.hypot(p.x - spawn.player.x, p.z - spawn.player.z) < gateRadius - 30;
}

export function needsDistrict(state: SaveData) {
  return (
    state.walkLevel !== undefined ||
    state.rooftop ||
    state.bridgeId !== undefined ||
    state.flightY !== undefined ||
    !nearGate(state.player) ||
    !nearGate(state.car)
  );
}

export function stageGate(state: SaveData | null | undefined, tour: boolean) {
  return import.meta.env.PROD && !tour && !(state && needsDistrict(state));
}
