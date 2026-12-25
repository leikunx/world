import { levelLingyunApron } from "./lingyun-apron";
import { levelScienceSquare } from "./science-plan";
import { levelFurongGarden } from "./furong-grade";
import { levelFurongCourt } from "./furong-court";
import { levelHaiyunSports } from "./haiyun-sports-grade";
import { levelGallery } from "./golf-grade";

// Apply these adjustments to the full survey only. The opening terrain
// already contains the measured gate elevations from the build.
export function levelFields(
  gridHeights: Float32Array,
  grid: { x: number; z: number; step: number; cols: number },
) {
  levelFurongCourt(gridHeights, grid);
  levelFurongGarden(gridHeights, grid);
  levelLingyunApron(gridHeights, grid);
  levelScienceSquare(gridHeights, grid);
  levelGallery(gridHeights, grid);
  levelHaiyunSports(gridHeights, grid);
}
