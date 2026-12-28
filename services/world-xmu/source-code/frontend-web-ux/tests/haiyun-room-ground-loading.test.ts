import { expect, test } from "bun:test";
import { startingGround } from "../../development-automation/starting-ground";
import { grid, gridHeights, unpack } from "../src/pages/home/heightmap";
import { areaMargin, areaWidth } from "../src/pages/home/opening-area";
import { terrainHeight } from "../src/pages/home/relief";

const library = { id: "library", x: 1084, z: -282, doorX: 1084, doorZ: -270.5 };
const firstDining = { id: "first-dining", x: 1067, z: -355, doorX: 1084.25, doorZ: -340 };
const secondDining = { id: "second-dining", x: 1271, z: -456, doorX: 1271, doorZ: -444 };
const rooms = [library, firstDining, secondDining];

function installSavedArea(full: Float32Array, x: number, z: number) {
  const left = Math.floor(x / areaWidth) * areaWidth;
  const top = Math.floor(z / areaWidth) * areaWidth;
  const first = (left - areaMargin - grid.x) / grid.step;
  const last = (left + areaWidth + areaMargin - grid.x) / grid.step;
  const stride = grid.cols + 1;
  // This Haiyun tile is wholly inside the survey. The exporter packs these
  // rows and buildVicinity writes them to the shared grid in this order.
  for (
    let row = (top - areaMargin - grid.z) / grid.step;
    row <= (top + areaWidth + areaMargin - grid.z) / grid.step;
    row++
  ) {
    const start = row * stride + first;
    gridHeights.set(full.subarray(start, row * stride + last + 1), start);
  }
}

test("Haiyun room heights follow the packed boot grid, saved area, and detailed district", async () => {
  const full = gridHeights.slice();
  const entrance = startingGround();
  const heights = rooms.map(({ x, z }) => terrainHeight(x, z));
  try {
    gridHeights.set(unpack(entrance.cm, entrance.predictor));
    // The production Game import runs here, before either terrain install.
    const { haiyunRoomAt, haiyunRoomDoorAt, haiyunLibraryLook } = await import(
      "../src/pages/home/haiyun-rooms"
    );
    for (const [index, { id, x, z, doorX, doorZ }] of rooms.entries()) {
      expect(terrainHeight(x, z)).toBe(0);
      expect(heights[index]).toBeGreaterThan(19);
      expect(id).toBe(haiyunRoomAt(x, z)?.id ?? "");
      expect(haiyunRoomAt(x, z, heights[index])).toBeUndefined();
      expect(haiyunRoomDoorAt(doorX, doorZ + 1, heights[index])).toBeUndefined();
    }

    function checkInstalledFloor({ id, x, z, doorX, doorZ }: (typeof rooms)[number]) {
      const footY = terrainHeight(x, z);
      expect(footY).toBeGreaterThan(19);
      expect(id).toBe(haiyunRoomAt(x, z, footY)?.id ?? "");
      expect(haiyunRoomAt(x, z, footY + 4)).toBeUndefined();
      expect(id).toBe(haiyunRoomDoorAt(doorX, doorZ + 1, footY)?.room.id ?? "");
      expect(haiyunRoomDoorAt(doorX, doorZ + 1, footY + 4)).toBeUndefined();
    }

    // The first hall's saved-area transfer also covers the library. The
    // second hall lies outside the tile and only arrives with full terrain.
    installSavedArea(full, 1068.19, -356.16);
    checkInstalledFloor(firstDining);
    checkInstalledFloor(library);
    expect(terrainHeight(secondDining.x, secondDining.z)).toBe(0);
    expect(haiyunRoomAt(secondDining.x, secondDining.z, heights[2])).toBeUndefined();
    const piano = { x: 1083.02, z: -288.18 };
    const pianoFoot = terrainHeight(piano.x, piano.z);
    const look = haiyunLibraryLook(piano.x, piano.z, pianoFoot, 0);
    expect(look?.id).toBe("bears");
    expect(look?.pitch).toBeCloseTo(Math.atan2(1.62 - 0.855, Math.hypot(0.03, 1.18)), 5);

    gridHeights.set(full);
    for (const room of rooms) checkInstalledFloor(room);
    expect(haiyunLibraryLook(piano.x, piano.z, pianoFoot, 0)).toEqual(look);
  } finally {
    gridHeights.set(full);
  }
});
