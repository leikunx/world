import { expect, test } from "@playwright/test";

test("AED region cards show no pinpoint or movement action and retain the official source", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?place=思明鸟瞰&prefetch=0");
  await expect(page.locator("#bird")).toBeVisible();
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  const pose = () =>
    page.evaluate(() => {
      const { player, car, relocations, stampArrival, visited } = window.game;
      return {
        player,
        car,
        relocations,
        stampArrival,
        visited: [...visited],
        passport: localStorage.getItem("siming.passport.v1"),
      };
    });
  const before = await pose();
  const trace = page.locator("#birdTrace");
  for (const [key, name, area] of [
    ["p395598", "AED（体育部教学楼2楼楼梯口）", "演武体育片区"],
    ["p419424", "AED（明培体育馆东侧大门入口）", "明培体育馆东侧一带"],
    ["p395591", "AED（校史馆走廊）", "群贤片区"],
  ] as const) {
    await page.locator("#birdSearch").fill(name);
    const result = page.locator('#birdList button[data-key="' + key + '"]');
    await expect(result).toContainText("区域参考");
    await result.click();
    await expect(page.locator("#birdName")).toHaveText(name);
    await expect(page.locator("#birdKind")).toHaveText("医疗 · " + area + " · 区域参考");
    await expect(page.locator("#birdAlias")).toContainText("设备位置未核实");
    await expect(page.locator("#birdAlias")).toContainText("急救设备位置请查看厦大校图和现场标识");
    await expect(page.locator("#birdSource")).toHaveAttribute(
      "href",
      "https://map.xmu.edu.cn/#/poi/detail/poi/" + key.slice(1),
    );
    await expect(trace).toHaveAttribute("data-area", "");
    await expect(trace).toHaveAttribute("d", /^M.+Z$/);
    await expect(page.locator('#birdLabels button[data-key="' + key + '"]')).toHaveCount(0);
    for (const id of ["birdWalk", "birdPoint", "birdScene"]) {
      await expect(page.locator("#" + id)).toBeHidden();
    }
    await page.evaluate(() => {
      document.getElementById("birdWalk")!.click();
      document.getElementById("birdPoint")!.click();
    });
    await expect(page.locator("#bird")).toBeVisible();
    expect(await pose()).toEqual(before);
  }
  await page.locator("#birdSearch").fill("AED（图书馆2楼过道）");
  await page.locator('#birdList button[data-key="p395589"]').click();
  await expect(trace).not.toHaveAttribute("data-area");
  await expect(page.locator("#birdWalk")).toBeVisible();
  await expect(page.locator("#birdAlias")).toContainText("急救设备位置请查看厦大校图和现场标识");
  await page.locator("#birdExit").click();
  expect(await pose()).toEqual(before);
});
