import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { shoppingRow } from "../src/pages/home/furong-shops";
import { waterBottle, waterBottleStock } from "../src/pages/home/furong6-water-bottle";
import { furong6WaterPoints } from "../src/pages/home/furong6-water-points";
import { Game } from "../src/pages/home/game";
import { along, rows, shopFront } from "../src/pages/home/public-places";

const market = rows.find((row) => row.building === "b389897")!;
const grocer = rows.find((row) => row.building === "b389914")!;
const unit = grocer.shops.find((shop) => shop.key === "p391226")!;
const { pickup, checkout, cashier } = furong6WaterPoints;

for (const high of [false, true]) {
  test(`water cabinet and visible cashier keep the 354 door route clear (${high})`, () => {
    const c = new Campus(new T.Scene(), new Game(), high);
    shoppingRow(c, grocer, grocer.floor + 3.26, 15);
    const floor = c.game.walks!;
    const at = (du: number, v: number) => along(grocer, unit.u + du, v);
    function passage(du: number, v: number) {
      const [x, z] = at(du, v);
      expect(floor.sample(x, z)?.y).toBeCloseTo(grocer.floor, 6);
      expect(floor.blocked(x, z, grocer.floor + 0.16, grocer.floor + 1.65, 0.32)).toBe(false);
    }
    for (let i = 0; i <= 24; i++) passage(0, T.MathUtils.lerp(shopFront, pickup.v, i / 24));
    // A backward step from the cooler can finish just short of the marker.
    // The whole turn must clear the counter, not just its center line.
    for (const delta of [-0.35, 0, 0.35])
      for (let i = 0; i <= 24; i++)
        passage(T.MathUtils.lerp(0, checkout.du, i / 24), checkout.v + delta);
    expect(floor.blocked(...at(0, -9.58), grocer.floor + 0.16, grocer.floor + 1.65, 0.32)).toBe(
      true,
    );
    expect(
      floor.blocked(...at(checkout.du, -5.45), grocer.floor + 0.16, grocer.floor + 1.65, 0.32),
    ).toBe(true);
    const [clerkX, clerkZ] = at(cashier.du, cashier.v);
    expect(floor.attendants.find((attendant) => attendant.cashier)).toMatchObject({
      x: clerkX,
      z: clerkZ,
      y: grocer.floor,
    });
    const stock = waterBottleStock();
    const bottles = c.bins.get(stock)!;
    expect(bottles).toHaveLength(high ? 8 : 6);
    for (const { matrix } of bottles)
      expect(matrix.elements[13]).toBeCloseTo(grocer.floor + 1.338, 6);
    c.flush();
    c.scene.updateMatrixWorld(true);

    const [x, z] = at(0, -6.25);
    const eye = new T.Vector3(x, grocer.floor + 1.61, z);
    const clerk = new T.Vector3(clerkX, grocer.floor + 1.65, clerkZ).sub(eye);
    const ray = new T.Raycaster(eye, clerk.clone().normalize(), 0, clerk.length() - 0.09);
    expect(ray.intersectObjects(c.scene.children)).toHaveLength(0);
    const display = c.scene.children.find(
      (child): child is T.InstancedMesh =>
        child instanceof T.InstancedMesh && child.geometry === stock,
    )!;
    const [fromX, fromZ] = at(pickup.du, pickup.v);
    const position = new T.Vector3().setFromMatrixPosition(bottles[0]!.matrix);
    const from = new T.Vector3(fromX, grocer.floor + 1.61, fromZ);
    const sight = position
      .add(new T.Vector3(0, 0.12, 0))
      .sub(from)
      .normalize();
    expect(new T.Raycaster(from, sight).intersectObject(display).length).toBeGreaterThan(0);
  });
}

test("the 353 shop stays distinct and the held bottle can reveal its modeled rim", () => {
  const c = new Campus(new T.Scene(), new Game(), true);
  shoppingRow(c, market, market.floor + 3.26, 15);
  expect(c.bins.has(waterBottleStock())).toBe(false);
  const held = waterBottle();
  const cap = held.getObjectByName("furong6-water-cap")!;
  const body = held.getObjectByName("furong6-water-body")!;
  expect(held.name).toBe("furong6-water-bottle");
  expect(cap).toBeInstanceOf(T.Mesh);
  expect(body).toBeInstanceOf(T.Mesh);
  expect(new T.Box3().setFromObject(held).max.y).toBeCloseTo(0.22, 6);
  const uncapped = new T.Box3().setFromObject(body);
  expect(uncapped.max.y).toBeCloseTo(0.205, 6);
  expect(uncapped.getSize(new T.Vector3()).x).toBeCloseTo(0.0646, 6);
  expect(waterBottleStock().getAttribute("color").count).toBe(
    waterBottleStock().getAttribute("position").count,
  );
});
