import { expect, test } from "bun:test";
import { MeshLambertMaterial, PerspectiveCamera, Vector3 } from "three";
import { facadePlan } from "../src/gallery-plan";
import { nearbyHall } from "../src/hall-plan";
import { facade, type Builder } from "../src/kit";
import { librarySouth } from "../src/library-entrance-plan";
import { readingRoom } from "../src/library-room";
import { canStand, surface } from "../src/navigation";
import { clear } from "../src/path";
import { wings } from "../src/site";

const wing = wings.find(([name]) => name === "图书馆")!;
const plan = facadePlan(wing);
const cameraStop = [107, -89.8] as const;
type Part = Parameters<Builder["add"]>;

function paintedLabels(part: Part) {
  const material = part[9];
  if (!(material instanceof MeshLambertMaterial)) return;
  const canvas = material.map?.image as { labels: string[] } | undefined;
  return canvas?.labels;
}

test("the floor directory can be approached through the simulated reading room", () => {
  const controls = [librarySouth.interior, [librarySouth.x, -80], [107, -80], cameraStop] as const;
  for (const [i, end] of controls.slice(1).entries()) {
    const start = controls[i]!;
    expect(clear(start, end)).toBeTrue();
    expect(clear(end, start)).toBeTrue();
  }
  expect(nearbyHall(...cameraStop)).toBe(wing);
  expect(canStand(...cameraStop, 0)).toBeTrue();
});

for (const low of [true, false]) {
  test(`the in-room directory paints and frames the documented room and floor pairs, low=${low}`, () => {
    const before = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement() {
          const labels: string[] = [];
          const ignore = () => {};
          return {
            labels,
            getContext: () => ({
              fillText: (label: string) => labels.push(label),
              scale: ignore,
              fillRect: ignore,
              strokeRect: ignore,
              beginPath: ignore,
              ellipse: ignore,
              arc: ignore,
              stroke: ignore,
              fill: ignore,
              moveTo: ignore,
              lineTo: ignore,
              quadraticCurveTo: ignore,
            }),
          };
        },
      },
    });
    try {
      const parts: Part[] = [];
      const b = { add: (...part: Part) => parts.push(part) } as unknown as Builder;
      readingRoom(facade(b, plan.x, librarySouth.face, 0), plan, low);
      const directory = parts.filter((part) => paintedLabels(part)?.includes("游戏楼层导览"));
      expect(directory).toHaveLength(1);
      const part = directory[0]!;
      const [, , x, y, z, width, height, depth, yaw] = part;
      expect(paintedLabels(part)).toEqual([
        "黄兴图书馆",
        "游戏楼层导览",
        "1F",
        "北阅览室、学术报告厅",
        "2F",
        "海洋图书馆",
        "5F",
        "明德讲堂",
      ]);
      expect(yaw).toBe(0);

      const camera = new PerspectiveCamera(57, 16 / 9, 0.09, 2000);
      camera.position.set(cameraStop[0], surface(...cameraStop) + 1.69, cameraStop[1]);
      camera.rotation.x = (-1.3 * Math.PI) / 180;
      camera.updateMatrixWorld();
      for (const side of [-1, 1]) {
        for (const edge of [y, y + height]) {
          const corner = new Vector3(x + (side * width) / 2, edge, z + depth / 2).project(camera);
          expect(Math.abs(corner.x)).toBeLessThan(1);
          expect(Math.abs(corner.y)).toBeLessThan(1);
          expect(Math.abs(corner.z)).toBeLessThan(1);
        }
      }
    } finally {
      if (before) Object.defineProperty(globalThis, "document", before);
      else Reflect.deleteProperty(globalThis, "document");
    }
  });
}
