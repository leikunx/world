import { expect, test, type Page } from "@playwright/test";

test.use({ reducedMotion: "reduce" });
test.describe.configure({ timeout: 60_000 });

async function openBuilding(page: Page, number: "013" | "025", ground: 8 | 9 = 9) {
  const version = ground === 8 ? "&ground=8" : "";
  await page.goto(`/sky-view?mode=sandbox&place=${number}&prefetch=0${version}`);
  await expect(page.locator("#world")).toHaveAttribute("data-model", "sandbox", {
    timeout: 18_000,
  });
  await expect(page.locator("#boot")).toHaveCount(0);
}

async function openFloors(page: Page, building: "international" | "dining", name: string) {
  await expect(page.locator("#name")).toHaveText(name);
  await page.getByRole("button", { name: "楼层与入口" }).click();
  await expect(page.locator("#school-building")).toHaveValue(building);
  await expect(page.locator("#school-building option:checked")).toHaveText(name);
  const reading = page.locator("#reading");
  await expect(reading.locator("strong")).toContainText(name + " · 模型");
  return reading;
}

async function expectWalk(page: Page, place: string, name: string, position: string) {
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-mode", "walk", { timeout: 18_000 });
  await expect(page.locator("#boot")).toHaveCount(0);
  await expect(world).toHaveAttribute("data-place", place);
  await expect(world).toHaveAttribute("data-position", position);
  await expect(page.locator("#place")).toHaveText(name);
  return world;
}

test("ground 9 links the student development center's first floor to the outdoor staff dining stop", async ({
  page,
}) => {
  await openBuilding(page, "013");
  const cardLink = page.locator("#detail").getByRole("link", { name: "教师食堂", exact: true });
  await expect(cardLink).toHaveAttribute("href", "/?place=staff-dining");
  const reading = await openFloors(page, "international", "学生发展中心");
  await expect(reading).toContainText("学生发展中心一楼为教工食堂");
  await expect(reading).toContainText("餐厅入口及室内布局待核");

  const staff = reading.getByRole("link", { name: "教师食堂 · 楼外定位 ↗", exact: true });
  await expect(staff).toHaveAttribute("href", "/?place=staff-dining");
  await reading.getByRole("button", { name: "2 层", exact: true }).click();
  await expect(staff).toHaveCount(0);
  await reading.getByRole("button", { name: "1 层", exact: true }).click();
  await staff.click();

  const notice = "学生发展中心一楼 · 楼外定位，入口待核";
  await expect(page.locator("#ribbon.show")).toHaveText(notice, { timeout: 18_000 });
  const world = await expectWalk(page, "staff-dining", "教师食堂", "-29.67,-130.30,0.00");
  await expect(world).toHaveAttribute("data-room", "");
  await expect(world).toHaveAttribute("data-rise", "0.000");
  await expect(page.locator("#district")).toHaveText(notice);
});

test("ground 9 keeps the west dining approach as a separate model entrance in 膳食堂", async ({
  page,
}) => {
  await openBuilding(page, "025");
  const card = page.locator("#detail");
  const westLabel = "西侧餐区（示意）";
  await expect(card.getByRole("link", { name: westLabel, exact: true })).toHaveAttribute(
    "href",
    "/?place=west-dining",
  );
  await expect(card.getByRole("link", { name: "教师食堂", exact: true })).toHaveCount(0);

  const reading = await openFloors(page, "dining", "膳食堂");
  await expect(reading).toContainText("西侧餐区为漫游示意");
  await expect(reading.locator('a[href*="place=staff-dining"]')).toHaveCount(0);
  const west = reading.getByRole("link", { name: westLabel + " ↗", exact: true });
  await expect(west).toHaveAttribute("href", "/?place=west-dining");
  await west.click();

  await expectWalk(page, "west-dining", westLabel, "13.50,119.00,0.00");
  await expect(page.locator("#district")).toHaveText("南区 · 膳食堂");
});

test("ground 8 keeps the historical staff dining entrance in 膳食堂", async ({ page }) => {
  await openBuilding(page, "013", 8);
  const teachingFloors = await openFloors(page, "international", "国际部");
  await expect(teachingFloors.getByRole("link", { name: "国际部 1 层楼梯口" })).toHaveAttribute(
    "href",
    "/?place=stairs&wing=international&ground=8",
  );
  await expect(teachingFloors.locator('a[href*="place=staff-dining"]')).toHaveCount(0);

  await openBuilding(page, "025", 8);
  const card = page.locator("#detail");
  await expect(card.getByRole("link", { name: "教师食堂", exact: true })).toHaveAttribute(
    "href",
    "/?place=staff-dining&ground=8",
  );
  const reading = await openFloors(page, "dining", "膳食堂");
  await expect(reading).toContainText("教师餐区位置为推定");
  await expect(reading.locator("a")).toHaveText([
    "学生食堂 ↗",
    "教师食堂 ↗",
    "窗边生日角 ↗",
    "沿廊去食堂 ↗",
  ]);
  await expect(reading.locator('a[href*="place=west-dining"]')).toHaveCount(0);
  const staff = reading.getByRole("link", { name: "教师食堂 ↗", exact: true });
  await expect(staff).toHaveAttribute("href", "/?place=staff-dining&ground=8");
  await staff.click();

  await expectWalk(page, "staff-dining", "教师食堂", "13.50,119.00,0.00");
  await expect(page.locator("#district")).toHaveText("南区 · 膳食堂");
  await expect(page.locator("#sandbox")).toHaveAttribute("href", "/sky-view?mode=sandbox&ground=8");
});

test("dining search retains the historic staff stop and keeps the current alias in the teaching district", async ({
  page,
}) => {
  for (const version of ["?ground=8", ""]) {
    await page.goto("/campus" + version);
    await expect(page.locator("#boot")).toHaveCount(0, { timeout: 18_000 });
    await page.keyboard.press("/");
    const entries = page.locator("#scenes button");
    const query = page.locator("#search");
    await expect(entries).toHaveCount(85);
    await query.fill("dining");
    await expect(entries).toHaveCount(4);
    await query.fill("");
    await page.locator("#area").selectOption("南区");
    await page.locator("#category").selectOption("生活");
    if (version) {
      await expect(entries).toHaveCount(10);
      await expect(entries.filter({ hasText: "教师食堂" })).toHaveCount(1);
    } else {
      await expect(entries).toHaveCount(9);
      await page.locator("#area").selectOption("教学区");
      for (const alias of ["第二食堂", "教工食堂", "037"]) {
        await query.fill(alias);
        await expect(entries).toHaveCount(1);
        await expect(entries.first()).toContainText("教师食堂");
      }
    }
  }
});
