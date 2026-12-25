import type { Wing } from "./survey";
import studies from "../../../data/survey/teaching-courts.json";
export const { hall, science, lecture, passage } = studies;
export const stairEdge = hall.edge + hall.run * hall.count;
export const stairFront = science.front + science.depth;

export const engineerTower = (w: Wing) => (w.w - 8.4) / 2 + 0.248;
