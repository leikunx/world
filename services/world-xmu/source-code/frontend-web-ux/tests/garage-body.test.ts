import { expect, test } from "bun:test";
import * as T from "three";
import { carEditions } from "../../backend-service/save";
import { chassis } from "../src/pages/home/garage-car";
import { designFor } from "../src/pages/home/garage-design";
import { section } from "../src/pages/home/garage-shell";
import { Game } from "../src/pages/home/game";
import { carBody } from "../src/pages/home/transit-fleet";

test("parking, turning traffic and the visible mirrors agree at angled walls", () => {
  for (const model of carEditions) {
    const { car, body } = chassis(model);
    const g = new Game();
    g.player.x = g.car.x - 6;
    g.player.z = g.car.z;
    const { x, z } = g.car;
    const envelope = carBody(x, z, 0, model);
    const bounds = new T.Box3().setFromObject(body, true);
    expect(envelope.width).toBeGreaterThan(bounds.max.x);
    expect(envelope.half).toBeGreaterThan(Math.max(bounds.max.z, -bounds.min.z));
    for (let i = 0; i < 24; i++) {
      g.car.yaw = (i * Math.PI) / 12;
      car.rotation.y = -g.car.yaw;
      car.updateMatrixWorld();
      // Project the real skin onto a wall normal, not the much larger
      // axis-aligned bounding box of a rotated car.
      const skin = new T.Box3().setFromObject(body, true).max.x;
      for (const gap of [0, 0.36]) {
        g.obstacles = [{ x: x + skin + gap + 0.025, z, w: 0.05, d: 10, height: 3 }];
        if (g.canPark(model) !== gap > 0)
          throw Error(model + " wall " + i * 15 + " deg, gap " + gap);
      }
    }
  }
});

test("24 different unpainted silhouettes fit their declared dimensions and tyre wells", () => {
  const profiles = new Set<string>(),
    tails = new Set<string>(),
    wheels = new Set<string>();
  for (const model of carEditions) {
    const d = designFor(model),
      f = section(d);
    const { car, body, turnWheels, stopLights } = chassis(model);
    const bounds = new T.Box3().setFromObject(body);
    expect(car.name).toBe(d.label);
    expect(bounds.min.y).toBeGreaterThan(0.078);
    expect(bounds.max.y).toBeGreaterThan(d.height - 0.058);
    expect(bounds.max.y).toBeLessThan(d.height + 0.068);
    expect(bounds.max.x).toBeCloseTo(-bounds.min.x, 3);
    expect(bounds.max.x).toBeLessThan(d.width * 0.5 + 0.244);
    expect(bounds.min.z).toBeGreaterThan(-d.length * 0.5 - 0.06);
    expect(bounds.max.z).toBeLessThan(d.length * 0.5 + 0.06);
    const geo = (name: string) => (car.getObjectByName(name) as T.Mesh).geometry;
    for (const [shape, name] of [
      [profiles, "Coachwork"],
      [tails, "Stop lights"],
      [wheels, "Road wheels"],
    ] as const) {
      const position = geo(name).getAttribute("position");
      expect(position.array.every(Number.isFinite)).toBe(true);
      shape.add(Bun.hash(position.array).toString());
    }
    const stop = body.getObjectByName("Stop lights") as T.Mesh<
      T.BufferGeometry,
      T.MeshBasicMaterial
    >;
    const off = stop.material.color.getHex();
    stopLights(true);
    expect(stop.material.color.getHex()).not.toBe(off);
    stopLights(false);
    expect(stop.material.color.getHex()).toBe(off);
    const tyres = car.getObjectByName("Road wheels") as T.InstancedMesh;
    expect(tyres.count).toBe(4);
    tyres.geometry.computeBoundingBox();
    const m = new T.Matrix4();
    for (let i = 0; i < 4; i++) {
      turnWheels(0, 0);
      tyres.getMatrixAt(i, m);
      const axle = i < 2 ? d.front : d.rear;
      const tyre = tyres.geometry.boundingBox!.clone().applyMatrix4(m);
      expect(tyre.min.y).toBeCloseTo(0, 2);
      expect(tyre.getCenter(new T.Vector3()).z).toBeCloseTo((axle - 0.5) * d.length, 4);
      expect(f.arch(axle)).toBeGreaterThan(tyre.max.y + 0.048);
      expect(f.deck(axle, 0.95)[1]).toBeGreaterThan(f.arch(axle));
      turnWheels((Math.PI * 0.5 * d.radius) / 0.37, 0);
      tyres.getMatrixAt(i, m);
      expect(new T.Vector3(0, 1, 0).transformDirection(m).z).toBeCloseTo(-1, 4);
      turnWheels(0, 0.5);
      tyres.getMatrixAt(i, m);
      expect(
        new T.Vector3(0, 0, 1).transformDirection(m).x !== 0 && Math.abs(m.elements[8]!) > 0.04,
      ).toBe(i < 2);
    }
    let draws = 0,
      triangles = 0;
    car.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      draws++;
      triangles += (o.geometry.index.count / 3) * (o instanceof T.InstancedMesh ? o.count : 1);
    });
    expect(draws).toBe(6);
    expect(triangles).toBeLessThan(26000);
  }
  expect(profiles.size).toBe(24);
  expect(tails.size).toBe(24);
  expect(wheels.size).toBe(24);
});

test("both bumpers have rolled ends, with continuous corners and a rounded shoulder at every station", () => {
  const error = (a: number[], b: number[]) => Math.max(...a.map((x, i) => Math.abs(x - b[i]!)));
  for (const model of carEditions) {
    const f = section(designFor(model));
    for (const end of [-1, 1] as const) {
      const s = end === -1 ? 0 : 1;
      const depth = (v: number, p = 0) => {
        const y = f.sill + (f.deck(s, p * 0.95)[1] - f.sill) * v;
        return end * f.face(end, p, y)[2];
      };
      expect(depth(0.325) - depth(0)).toBeGreaterThan(0.047);
      expect(depth(0.325) - depth(1)).toBeGreaterThan(0.028);
      expect(depth(0.325) - depth(0.325, 1)).toBeGreaterThan(0.108);
      for (const side of [-1, 1] as const) {
        for (let i = 0; i <= 12; i++) {
          const seam = f.side(s, i / 12, side);
          if (error(seam, f.face(end, side, seam[1])) > 1e-6)
            throw Error(model + " bumper seam at " + i);
          const top = f.deck(s, (i / 12) * 0.95 * side);
          if (error(top, f.face(end, (side * i) / 12, top[1])) > 1e-6)
            throw Error(model + " deck seam at " + i);
        }
      }
    }
  }
});
