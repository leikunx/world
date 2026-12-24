import { expect, test } from "bun:test";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { carFactory } from "@libraries/world-actors/car";
import { bikeFactory } from "@libraries/world-actors/bike";
import { sets } from "@libraries/world-actors/appearance";

test("共享跑车车身、车轮与刹车灯使用本服务 Three.js", () => {
  const {coachwork,createSportWheels}=carFactory(T,mergeGeometries);
  const car=new T.Group();
  const brake=coachwork(car,()=>{});
  const steer=createSportWheels(car);
  steer(1,.23);
  const light=car.getObjectByName("Stop lights");
  brake(true);
  expect(light.material.color.getHex()).toBe(0xff4430);
  brake(false);
  expect(light.material.color.getHex()).toBe(0x9e1015);
  const size=new T.Box3().setFromObject(car).getSize(new T.Vector3());
  expect(size.z).toBeGreaterThan(4);
  expect(size.x).toBeGreaterThan(1.8);
  expect(size.y).toBeGreaterThan(1);
});

test("共享摩托底盘可行驶，三套配色独立", () => {
  const bike=bikeFactory(T,mergeGeometries).chassis(new T.Group());
  expect(bike.wheels.length).toBe(2);
  const state={speed:7,flying:false,falling:false,boosted:false};
  bike.update(0,state);
  bike.update(.05,state);
  const size=new T.Box3().setFromObject(bike.group).getSize(new T.Vector3());
  expect(size.z).toBeGreaterThan(1.5);
  expect(sets).toHaveLength(3);
  expect(sets[1].Orange).not.toEqual(sets[2].Orange);
});
