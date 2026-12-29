import { expect, test } from "bun:test";
import { guide } from "../src/pages/home/atlas";
import { Game, groundLevel } from "../src/pages/home/game";
import { haiyunIndoorLocation } from "../src/pages/home/haiyun-indoor-location";
import { teachingPassageHint } from "../src/pages/home/teaching-passage";

const locationAt = (x: number, z: number) => haiyunIndoorLocation(x, z, groundLevel(x, z));

// Original 099 probes along the aisle, now perpendicular to way 479151598.
const kerbLength = Math.hypot(146.6, 86.3);
const aisle = (depth: number): [number, number] => [
  1271 - (86.3 * depth) / kerbLength,
  -456 - (146.6 * depth) / kerbLength,
];

test("keeps the teaching court, connecting path, library door and reading room distinct", () => {
  const passage = teachingPassageHint({ x: 1121.19, z: -295.09 });
  expect(passage).toContain("教学楼出口");
  for (const [x, z] of [
    [1128.5, -286.76],
    [1129.83, -271.73],
  ] as const) {
    expect(locationAt(x, z)?.name).toBe("曾厝垵学生公寓教学楼");
    expect(locationAt(x, z)?.hint).toContain("圆厅南门");
  }
  expect(locationAt(1104.1, -271.3)?.name).toBe("教学楼与分馆间步道");
  for (const [x, z] of [
    [1086.76, -266.46],
    [1083.89, -266.72],
    [1084, -265.75],
  ] as const) {
    expect(locationAt(x, z)?.name).toBe("海韵学生公寓分馆 · 南门前");
  }
  for (const [x, z] of [
    [1083.95, -272.8],
    [1083.02, -288.18],
    [1091.02, -280.5],
  ] as const) {
    expect(locationAt(x, z)?.name).toBe("海韵学生公寓分馆");
    expect(locationAt(x, z)?.hint).toContain("南侧正门出馆");
  }
  expect(locationAt(1084, -270.5)?.name).toBe("海韵学生公寓分馆");
  expect(locationAt(1084, -270.49)?.name).toBe("海韵学生公寓分馆 · 南门前");
});

test("labels the first dining hall arrivals, walk-through interior and second dining hall", () => {
  expect(locationAt(1067.95, -312.96)?.name).toBe("海韵学生公寓餐厅 · 一期南侧");
  for (const [x, z] of [
    [1082.55, -333.33],
    [1084.25, -336.5],
    [1049.7, -337.68],
  ] as const) {
    expect(locationAt(x, z)?.name).toBe("曾厝垵学生公寓1期食堂");
  }
  for (const [x, z] of [
    [1084.25, -340],
    [1084.53, -348.71],
    [1068.19, -356.16],
  ] as const) {
    expect(locationAt(x, z)?.name).toBe("海韵学生公寓一期餐厅");
    expect(locationAt(x, z)?.hint).toContain("一楼用餐区");
  }
  expect(locationAt(...aisle(16.5))?.name).toBe("海韵学生公寓二期餐厅 · 门前");
  expect(locationAt(...aisle(6))?.name).toBe("海韵学生公寓二期餐厅");
});

test("leaves the public street, library back wall, other courts and upper levels to existing labels", () => {
  expect(locationAt(1067.8, -261.62)).toBeUndefined();
  expect(locationAt(1084, -294.2)).toBeUndefined();
  expect(locationAt(1061.34, -375.4)).toBeUndefined();
  expect(locationAt(1184.856, -369.064)).toBeUndefined();
  expect(haiyunIndoorLocation(...aisle(6), 27)).toBeUndefined();
  expect(haiyunIndoorLocation(1128.5, -286.76, 25)).toBeUndefined();
  expect(haiyunIndoorLocation(1118.7, -308.45, 25)).toBeUndefined();
});

test("idle local guidance replaces distant suggestions while selected navigation keeps its context", () => {
  const game = new Game();
  game.player = { x: 1121.19, z: -295.09, yaw: 0 };
  game.visited.add(17);
  const target = { dataset: {}, removeAttribute() {} };
  const bearing = {
    hidden: false,
    style: {},
    toggleAttribute(_: string, hidden: boolean) {
      this.hidden = hidden;
    },
  };
  const destination = { textContent: "" };
  const elements = { bearing, destination, target, routeNote: { textContent: "" } };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { getElementById: (id: keyof typeof elements) => elements[id] },
    configurable: true,
  });
  try {
    guide(game, -1);
    expect(destination.textContent).toMatch(/厦大海韵校区.*791/);
    const galleryHint = teachingPassageHint(game.player);
    guide(game, -1, undefined, undefined, false, galleryHint);
    expect(galleryHint).toBeTruthy();
    expect(destination.textContent).toBe(galleryHint!);
    expect(bearing.hidden).toBe(true);

    game.player = { x: 1128.5, z: -286.76, yaw: 0 };
    const archHint = locationAt(game.player.x, game.player.z)?.hint;
    guide(game, -1, undefined, undefined, false, archHint);
    expect(archHint).toBeTruthy();
    expect(destination.textContent).toBe(archHint!);
    expect(bearing.hidden).toBe(true);

    const dining = { x: 1084.25, z: -336.5, name: "曾厝垵学生公寓1期食堂", navigate: true };
    guide(game, -1, dining, undefined, false, archHint);
    expect(destination.textContent).toContain(dining.name);
    expect(bearing.hidden).toBe(false);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
