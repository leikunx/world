import { expect, test } from "bun:test";
import { startingGround } from "../../development-automation/starting-ground";
import { grid, gridHeights, unpack } from "../src/pages/home/heightmap";
import { areaMargin, areaWidth } from "../src/pages/home/opening-area";
import { gridHeight, terrainHeight } from "../src/pages/home/relief";

const library = { id: "library", x: 1084, z: -282, doorX: 1084, doorZ: -269.5 };
const firstDining = { id: "first-dining", x: 1067, z: -355, doorX: 1084.25, doorZ: -339 };
// Each approach is a metre outside its doorway. Hall 2 faces the
// perpendicular to the 146.6 m east, 86.3 m north street segment.
const normal = Math.hypot(86.3, 146.6);
const secondDining = {
  id: "second-dining",
  x: 1271,
  z: -456,
  doorX: 1271 - (13 * 86.3) / normal,
  doorZ: -456 - (13 * 146.6) / normal,
};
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
  const track = gridHeight(1344, -552);
  const boot = unpack(entrance.cm, entrance.predictor);
  try {
    gridHeights.set(boot);
    // The production Game import runs here, before either terrain install.
    const { haiyunRoomAt, haiyunRoomDoorAt, haiyunLibraryLook } = await import(
      "../src/pages/home/haiyun-rooms"
    );
    function checkMissingFloor({ id, x, z, doorX, doorZ }: (typeof rooms)[number], height: number) {
      expect(terrainHeight(x, z)).toBe(0);
      expect(height).toBeGreaterThan(19);
      expect(id).toBe(haiyunRoomAt(x, z)?.id ?? "");
      expect(haiyunRoomAt(x, z, height)).toBeUndefined();
      expect(haiyunRoomDoorAt(doorX, doorZ, height)).toBeUndefined();
    }

    function checkInstalledFloor({ id, x, z, doorX, doorZ }: (typeof rooms)[number]) {
      const footY = terrainHeight(x, z);
      expect(footY).toBeGreaterThan(19);
      expect(footY).toBe(heights[rooms.findIndex((room) => room.id === id)]!);
      expect(haiyunRoomAt(x, z, 0)).toBeUndefined();
      expect(haiyunRoomDoorAt(doorX, doorZ, 0)).toBeUndefined();
      expect(id).toBe(haiyunRoomAt(x, z, footY)?.id ?? "");
      expect(haiyunRoomAt(x, z, footY + 4)).toBeUndefined();
      expect(id).toBe(haiyunRoomDoorAt(doorX, doorZ, footY)?.room.id ?? "");
      expect(haiyunRoomDoorAt(doorX, doorZ, footY + 4)).toBeUndefined();
    }

    // No floor may be cached when even the two off-site anchors are absent.
    gridHeights.fill(0);
    for (const [i, room] of rooms.entries()) checkMissingFloor(room, heights[i]!);
    gridHeights.set(boot);
    for (const { x, z } of rooms) expect(gridHeight(x, z)).toBe(0);
    expect(gridHeight(1344, -552)).toBe(track);
    expect(gridHeight(1260, -460)).toBe(heights[2]!);
    checkMissingFloor(library, heights[0]!);
    checkMissingFloor(firstDining, heights[1]!);
    checkInstalledFloor(secondDining);

    // The saved tile covers the first hall and library. The second hall
    // is still supported by the retained slab anchor outside that tile.
    installSavedArea(full, 1068.19, -356.16);
    checkInstalledFloor(firstDining);
    checkInstalledFloor(library);
    expect(gridHeight(secondDining.x, secondDining.z)).toBe(0);
    checkInstalledFloor(secondDining);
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
