import { expect, test } from "bun:test";
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import {
  matchingDirectoryHistory,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";
import { campusMail } from "../src/pages/home/campus-mail";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { nearbyFacility } from "../src/pages/home/nearby-facilities";
import { terrainHeight } from "../src/pages/home/relief";
import { walkingRoute } from "../src/pages/home/walking-route";
import {
  westMailboxAnnex,
  westMailboxRestroom,
  westParcelStatus,
} from "../src/pages/home/west-mail-services";

const resultKeys = (query: string) => searchPlaces(query, "").map(({ key }) => key);

test("the west parcel counter is an independent status card without a mapped destination", () => {
  for (const query of ["厦大西门快递服务点", "西门快递", "厦大快递服务点"]) {
    expect(matchingDirectoryHistory(query)).toBe(westParcelStatus);
    expect(resultKeys(query)).toEqual([]);
  }
  expect(matchingDirectoryHistory("西门快递", "邮局物流")).toBe(westParcelStatus);
  expect(matchingDirectoryHistory("西门快递", "公厕")).toBeUndefined();
  expect(matchingDirectoryHistory("西村信箱")).toBeUndefined();
  expect(matchingDirectoryHistory("Ea咖啡")?.name).toBe("化学楼旁Ea咖啡");
  expect(westParcelStatus.origin.url).toBe("https://hqjt.xmu.edu.cn/info/1023/190731.htm");
  expect(westParcelStatus).not.toHaveProperty("walk");
  expect(westParcelStatus).not.toHaveProperty("key");
});

test("mailbox aliases and the separate restroom area retain their survey identities", () => {
  expect(resultKeys("群贤门信箱")).toEqual(["b391447"]);
  expect(resultKeys("厦大收发室")).toEqual(["b391447"]);
  expect(resultKeys("西村信箱")).toEqual(["b391447", "p389963"]);
  expect(resultKeys("西村信箱卫生间")).toEqual(["p389963"]);
  const [mailbox] = searchPlaces("群贤门信箱", "");
  expect(walkTarget(mailbox!)).toMatchObject({ key: "b391447", x: -1143.8, z: -340.4 });
  const [restroom] = searchPlaces("西村信箱公厕", "公厕");
  expect(restroom).toMatchObject({ key: "p389963", x: -1151.3, z: -359.2, noStamp: true });
  expect(restroom!.view).toBeUndefined();
  expect(nearbyFacility(restroom!.key)).toBe(westMailboxRestroom);
  const target = walkTarget(restroom!);
  expect(target).toMatchObject({
    key: "p389963",
    x: -1157.55,
    z: -359.93,
    reference: { label: "西村信箱公厕校图区域" },
  });
  expect(target.reference?.hostKey).toBeUndefined();
});

test("the existing outdoor restroom stop faces the unoccluded model sign", () => {
  const game = new Game();
  const scene = new Scene();
  const campus = new Campus(scene, game, false);
  campusMail(campus);
  const canvas = { getContext: () => ({ beginPath() {}, ellipse() {}, fill() {} }) };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    campus.flush();
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);

  const [restroom] = searchPlaces("西村信箱公厕", "公厕");
  const area = { ...restroom!, ...westMailboxRestroom.directory };
  const mailboxExterior = { x: -1144.12, z: -340.43 };
  expect(game.walkTo(mailboxExterior, -0.344)).toBe(true);
  const target = walkTarget(area);
  const route = walkingRoute(game, target);
  let progress = route.next();
  while (!progress.done) progress = route.next();
  expect(progress.value?.at(-1)).toMatchObject({ key: area.key, x: target.x, z: target.z });

  const start = walkStart(area);
  expect(game.solid(start.x, start.z, 0.34)).toBe(false);
  expect(game.walkTo(start, start.yaw, westMailboxRestroom.directory.pitch)).toBe(true);
  const [x, z] = westMailboxRestroom.directory.look;
  const board = new Vector3(x, terrainHeight(westMailboxAnnex[0], westMailboxAnnex[1]) + 2.642, z);
  for (const aspect of [1360 / 800, 390 / 844]) {
    const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
    follow(game, camera, chaseState({ matches: false }), 1 / 60);
    camera.updateMatrixWorld();
    const projected = board.clone().project(camera);
    expect(Math.abs(projected.x)).toBeLessThan(1);
    expect(Math.abs(projected.y)).toBeLessThan(1);
    expect(Math.abs(projected.z)).toBeLessThan(1);
    const ray = board.clone().sub(camera.position);
    const sight = new Raycaster(camera.position, ray.clone().normalize(), 0, ray.length() - 0.03);
    expect(sight.intersectObjects(scene.children, true)).toHaveLength(0);
  }
});
