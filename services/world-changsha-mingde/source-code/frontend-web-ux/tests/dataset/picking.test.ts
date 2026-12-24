import { test, expect } from "bun:test";
import { OrthographicCamera } from "three";
import { picker } from "../../src/atlas/picking";
import { walkingArea } from "../../src/whereabouts";
import { catalog } from "../../src/atlas/catalog";

test("the plaza permits free landing while raised objects remain individually selectable", () => {
  const camera = new OrthographicCamera(-200, 200, 200, -200, 0.1, 500);
  camera.position.set(0, 300, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const hit = picker({ clientWidth: 400, clientHeight: 400 } as HTMLCanvasElement, camera);
  expect(hit.at(318, 163)).toBeUndefined();
  expect(hit.ground(318, 163)?.split(",").slice(0, 2)).toEqual(["118", "-37"]);
  for (const id of ["book", "chuci", "academicians"]) {
    const [x, , z] = catalog.find((l) => l.place.id === id)!.place.pin;
    expect(hit.at(x + 200, z + 200)?.landmark.place.id).toBe(id);
  }
  hit.line.geometry.dispose();
  hit.line.material.dispose();
});
test("the resource bundle does not decide the walking district", () => {
  for (const [id, label] of [
    ["international", "教学区"],
    ["dorm-south", "生活区"],
    ["south", "南区"],
    ["academicians", "湖畔"],
    ["plaza", "东广场"],
    ["football", "运动区"],
  ] as const) {
    const p = catalog.find((l) => l.place.id === id)!.place;
    expect(walkingArea(p, p.z)).toBe(label);
  }
});
