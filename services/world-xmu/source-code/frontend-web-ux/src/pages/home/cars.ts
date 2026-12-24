import { defaultCarModel, type SaveData } from "../../../../backend-service/save";

export const cars = {
  gt3: { label: "保时捷 911 GT3", color: "#2483ff", next: "electric" },
  electric: { label: "红色电动跑车", color: "#ec352a", next: "gt3" },
} as const;

// Shared by the small launcher and the live scene. A distant parked car
// can wait until the player gets close, even with prefetch disabled.
export function nearbyCar(
  state?: Pick<SaveData, "car" | "player" | "driving" | "carModel"> | null,
) {
  if (!state) return defaultCarModel;
  const { player, car, driving, carModel } = state;
  if (driving || Math.hypot(car.x - player.x, car.z - player.z) < 160)
    return carModel ?? defaultCarModel;
}
