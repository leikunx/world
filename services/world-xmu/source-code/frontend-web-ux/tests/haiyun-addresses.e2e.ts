import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

const aerial = "/?prefetch=0&place=" + encodeURIComponent("思明鸟瞰");
const search = (page: Page) => page.getByRole("searchbox", { name: "搜索校园地点" });
const result = (page: Page, key: string) => page.locator(`#birdList button[data-key="${key}"]`);
const title = (page: Page) => page.locator("#birdName");
const hint = (page: Page) => page.locator("#birdAlias");
const actions = (touch: boolean) => (element: Locator) => (touch ? element.tap() : element.click());
type Activate = ReturnType<typeof actions>;

type Point = readonly [number, number];
type Door = { stand: Point; look: Point };

// R19 exterior meeting coordinates and their modeled door bearings in SIM-1.
const courts = [
  {
    n: 5,
    side: "hy-26",
    legacy: 27,
    north: { stand: [1042.41, -432.35], look: [1039, -436.07] },
    south: { stand: [1046.07, -430.11], look: [1048.8, -427.13] },
  },
  {
    n: 16,
    side: "hy-11",
    legacy: 12,
    north: { stand: [1122.5, -418.03], look: [1120.57, -421.29] },
    south: { stand: [1120.5, -415.97], look: [1122.43, -412.71] },
  },
  {
    n: 17,
    side: "hy-13",
    legacy: 14,
    north: { stand: [1093.14, -462.96], look: [1090.57, -467.29] },
    south: { stand: [1097.37, -462.18], look: [1099.43, -458.71] },
  },
] as const;

async function start(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto(aerial);
  await expect(page.locator("#bird")).toBeVisible({ timeout: 45000 });
}

async function openMap(page: Page, activate: Activate) {
  if (await page.locator("#bird").isVisible()) return;
  await activate(page.locator("#pause"));
  await activate(page.locator("#birdOpen"));
  await expect(page.locator("#bird")).toBeVisible();
}

function observe(page: Page, { stand, look }: Door) {
  return page.evaluate(
    ({ stand, look }) => {
      const { game, walkCamera } = window;
      const { x, z, yaw } = game.player;
      const eye = walkCamera.position;
      const forward = walkCamera.getWorldDirection(eye.clone());
      const dx = look[0] - eye.x;
      const dz = look[1] - eye.z;
      return {
        x,
        z,
        yaw,
        error: Math.hypot(x - stand[0], z - stand[1]),
        doorAlignment:
          (forward.x * dx + forward.z * dz) /
          (Math.hypot(forward.x, forward.z) * Math.hypot(dx, dz)),
        walking: game.walkingOnGround,
        blocked: game.solid(x, z, 0.34),
        floor: game.footSupport?.floor ?? 0,
        underground: game.underground,
      };
    },
    { stand, look },
  );
}

async function showDoor(page: Page, activate: Activate, info: TestInfo, name: string, door: Door) {
  await activate(page.locator("#birdWalk"));
  await expect(page.locator("#bird")).toBeHidden({ timeout: 45000 });
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect
    .poll(async () => (await observe(page, door)).doorAlignment, {
      message: `${name} 的步行视角正对所选门位`,
      timeout: 12000,
    })
    .toBeGreaterThan(0.88);
  const pose = await observe(page, door);
  expect(pose.error, name).toBeLessThan(0.3);
  expect(pose).toMatchObject({ walking: true, blocked: false, floor: 0, underground: false });
  await info.attach(name, { body: JSON.stringify(pose), contentType: "application/json" });
  return pose;
}

async function checkCourt(
  page: Page,
  info: TestInfo,
  court: (typeof courts)[number],
  touch: boolean,
) {
  const activate = actions(touch);
  const { n, side, legacy, north, south } = court;
  const name = `海韵学生公寓${n}号楼`;
  const main = `haiyun-${n}`;
  const both = page.locator(`#birdList button:is([data-key="${main}"], [data-key="${side}"])`);
  await openMap(page, activate);
  await search(page).fill(name);
  await expect(both).toHaveCount(2);
  await expect(result(page, main)).toContainText(name + " · 北翼");
  await expect(result(page, side)).toContainText(name + " · 南翼");

  await search(page).fill(name + "北翼");
  await expect(both).toHaveCount(1);
  await activate(result(page, main));
  await expect(title(page)).toHaveText(name + " · 北翼");
  await expect(page.locator("#birdKind")).toContainText("楼外会合");
  await expect(hint(page)).toContainText("游戏内宿舍门关闭");
  const northPose = await showDoor(page, activate, info, main, north);

  await openMap(page, activate);
  await search(page).fill(`打卡 · 海韵公寓${n}号楼 · 侧翼 ${legacy}`);
  await expect(both).toHaveCount(1);
  await activate(result(page, side));
  await expect(title(page)).toHaveText(name + " · 南翼");
  await expect(page.locator("#birdKind")).toContainText("楼外会合");
  await expect(hint(page)).toContainText("游戏内宿舍门关闭");
  await expect(page.locator("#birdRelated")).toHaveAccessibleName("查看北翼楼外会合点");
  const southPose = await showDoor(page, activate, info, side, south);
  expect(Math.hypot(northPose.x - southPose.x, northPose.z - southPose.z)).toBeGreaterThan(2);
  expect(Math.cos(northPose.yaw - southPose.yaw)).toBeLessThan(-0.9);
}

test.describe("Haiyun desktop directory", () => {
  test.use({ viewport: { width: 1120, height: 660 } });

  test("5 and 17 keep distinct outdoor wing entrances under each full address", async ({
    page,
  }, info) => {
    test.setTimeout(140000);
    await start(page);
    await checkCourt(page, info, courts[0], false);
    await checkCourt(page, info, courts[2], false);
  });
});

test.describe("Haiyun portrait touch directory", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("16 links distinct wings and 097 leads to the teaching entrance or the library south door", async ({
    page,
  }, info) => {
    test.setTimeout(140000);
    await start(page);
    await checkCourt(page, info, courts[1], true);
    const activate = actions(true);
    const branch = "海韵学生公寓分馆";
    const teaching = "曾厝垵学生公寓教学楼";
    await openMap(page, activate);
    await search(page).fill("097");
    await expect(result(page, "b390034")).toContainText(teaching);
    await expect(result(page, "haiyun-library")).toContainText(branch);
    await search(page).fill(branch);
    await expect(result(page, "b390034")).toHaveCount(0);
    await expect(result(page, "haiyun-library")).toHaveCount(1);
    await activate(result(page, "haiyun-library"));
    await expect(title(page)).toHaveText(branch);
    await expect(hint(page)).toContainText("圆厅南侧");
    await expect(page.locator("#birdSourceMore")).toHaveAttribute("href", /390034$/);
    await activate(page.locator("#birdRelated"));
    await expect(title(page)).toHaveText(teaching);
    await expect(page.locator("#birdLibraryDoor")).toHaveAccessibleName("分馆南门");
    await showDoor(page, activate, info, "097 教学楼", {
      stand: [1128.4, -287.25],
      look: [1126.5, -302.94],
    });

    await openMap(page, activate);
    await search(page).fill("097 教学楼");
    await activate(result(page, "b390034"));
    await activate(page.locator("#birdLibraryDoor"));
    await expect(title(page)).toHaveText(branch);
    await showDoor(page, activate, info, "097 分馆南门", {
      stand: [1084, -265.75],
      look: [1084, -270.5],
    });
  });

  test("history cards and the AED reference distinguish source, exterior and unavailable actions", async ({
    page,
  }) => {
    test.setTimeout(90000);
    await start(page);
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 45000,
    });
    const activate = actions(true);
    const state = () =>
      page.evaluate(() => ({
        player: { ...window.game.player },
        relocations: window.game.relocations,
        passport: localStorage.getItem("siming.passport.v1"),
      }));
    const before = await state();
    const noTravel = async () => {
      for (const id of ["birdWalk", "birdPoint", "birdScene", "birdMuseum"])
        await expect(page.locator("#" + id)).toBeHidden();
    };
    for (const [query, name, clue, url, host] of [
      ["395", "海韵学生公寓鸟箱驿站", "一期餐厅后侧", "190731", /5号楼 · 北翼/],
      ["406", "海韵一期餐厅公寓门口外卖点", "学生公寓大门入口", "273572", /海韵学生公寓大门/],
      ["407", "海韵二期餐厅16号楼外卖点", "16 号宿舍楼下", "273572", /16号楼 · 北翼/],
    ] as const) {
      await search(page).fill(query);
      const card = page.locator("#birdList").getByRole("button", { name: new RegExp(name) });
      await activate(card);
      await expect(title(page)).toHaveText(name);
      await expect(page.locator("#birdKind")).toContainText("服务位置待核");
      await expect(hint(page)).toContainText(clue);
      await expect(hint(page)).toContainText("当前营业情况待核");
      await expect(page.locator("#birdSource")).toHaveAttribute(
        "href",
        `https://hqjt.xmu.edu.cn/info/1023/${url}.htm`,
      );
      await noTravel();
      await expect(page.locator("#birdStar")).toBeHidden();
      await activate(page.locator("#birdRelated"));
      await expect(title(page)).toHaveText(host);
    }

    await search(page).fill("16号楼便民服务站");
    await activate(result(page, "haiyun-16"));
    await expect(title(page)).toHaveText("海韵学生公寓16号楼便民服务站");
    await expect(hint(page)).toContainText("16号楼保安值班室");
    await expect(hint(page)).toContainText("游戏内未还原服务点");
    await expect(page.locator("#birdSource")).toHaveAttribute(
      "href",
      "https://hqjt.xmu.edu.cn/info/1023/285522.htm",
    );
    await noTravel();
    await expect(page.locator("#birdStar")).toBeVisible();
    await expect(page.locator("#birdRelated")).toHaveAccessibleName("看 16 号楼外");
    await activate(page.locator("#birdRelated"));
    await expect(title(page)).toHaveText("海韵学生公寓16号楼 · 北翼");

    const aed = "AED（学生公寓16栋1楼入口）";
    await search(page).fill(aed);
    await activate(result(page, "p395595"));
    await expect(title(page)).toHaveText(aed);
    await expect(hint(page)).toContainText("游戏仅标示附近楼宇");
    await expect(hint(page)).toContainText("急救设备位置请查看厦大校图和现场标识");
    await expect(page.locator("#birdSource")).toHaveAttribute(
      "href",
      "https://map.xmu.edu.cn/#/poi/detail/poi/395595",
    );
    await expect(page.locator("#birdPoint")).toBeHidden();
    await expect(page.locator("#birdWalk")).toHaveAccessibleName("在楼外步行");
    await activate(page.locator("#birdRelated"));
    await expect(title(page)).toHaveText("海韵学生公寓16号楼 · 北翼");
    await expect(page.locator("#bird")).toBeVisible();
    expect(await state()).toEqual(before);
  });
});
