// Check the server's actual requests. Browser resource timing can report
// an extra resource for a cache hit, especially on WebKit.
import { deepStrictEqual, ok } from "node:assert";
import { resolve } from "node:path";
import { webkit, type BrowserContext } from "@playwright/test";
import { createApp } from "../../backend-service/index";
import type { Asset } from "../../development-automation/parts";

const dist = resolve(import.meta.dir, "../../../dist");
const assets: Asset[] = await Bun.file(resolve(dist, "parts.json")).json();
const serve = await createApp(resolve(dist, "client"));
const sent: string[] = [];
const host = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/assets/")) sent.push(path.slice(1));
    return serve(request);
  },
});

async function check(context: BrowserContext, path: string, models: string[], repeat: boolean) {
  const expected = models
    .flatMap((name) => {
      const model = assets.find((a) => a.source === name + ".glb");
      ok(model, name);
      return model.files;
    })
    .sort();
  const page = await context.newPage();
  if (models.includes("egret"))
    await page.addInitScript((origin) => {
      // The blank document between visits has an opaque origin in WebKit.
      if (location.origin !== origin || window !== window.top) return;
      localStorage.setItem(
        "world-changsha-mingde.traveler.v1",
        JSON.stringify({ view: "third", suit: "egret" }),
      );
    }, host.url.origin);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (res) => {
    if (!res.ok()) errors.push(res.status() + " " + res.url());
  });
  for (let visit = 0; visit <= Number(repeat); visit++) {
    sent.length = 0;
    await page.goto(new URL(path, host.url).href);
    const view = page.locator("#world");
    await page.waitForSelector("#boot", { state: "detached", timeout: 20000 });
    if (models.includes("egret") || models.includes("changfeng")) {
      await page.waitForSelector('#world[data-detail="full"]', { state: "attached" });
    }
    const study = new URL(path, host.url).searchParams.get("study");
    const mode = await view.getAttribute(
      study ? "data-study" : path.startsWith("/sky") ? "data-model" : "data-camera",
    );
    const wanted =
      study ??
      (path.startsWith("/sky")
        ? models.includes("sports")
          ? "sandbox"
          : "white"
        : models.includes("egret") || models.includes("changfeng")
          ? "third"
          : "first");
    deepStrictEqual(mode, wanted);
    deepStrictEqual(errors, []);
    const binaries = sent.filter((file) => /\.(bin|glb)$/.test(file)).sort();
    console.log(
      repeat ? "disk" : "ephemeral",
      visit ? "repeat" : "cold",
      path,
      sent.length,
      "asset requests,",
      binaries.length,
      "binary requests",
    );
    deepStrictEqual(binaries, visit ? [] : expected);
    if (visit) deepStrictEqual(sent, []);
    await page.goto("about:blank");
  }
  await page.close();
}

async function checkClassroomPicker(context: BrowserContext) {
  const page = await context.newPage();
  const path = "/?place=classroom&wing=lecheng-north&floor=2&room=2&view=first&prefetch=0";
  await page.goto(new URL(path, host.url).href);
  await page.locator("#map").tap();
  await page.locator("#buildings").tap();
  const topic = page.getByLabel("选择本层课题");
  await topic.waitFor();
  deepStrictEqual(await topic.inputValue(), "2");
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [667, 375],
  ] as const) {
    await page.setViewportSize({ width, height });
    const controls = await page.locator("#building-list select").evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return { id: node.id, height: rect.height, left: rect.left, right: rect.right };
      }),
    );
    deepStrictEqual(
      controls.map((control) => control.id),
      ["visit-wing", "visit-floor", "visit-topic"],
    );
    for (const control of controls) {
      ok(control.height >= 44, control.id + " at " + width + "px is " + control.height + "px tall");
      ok(control.left >= 0 && control.right <= width);
    }
  }
  await page.setViewportSize({ width: 375, height: 667 });
  await topic.selectOption({ label: "思想政治 · 市场价格与供求" });
  await page.locator("#visit-room").tap();
  await page.getByRole("button", { name: "查看板书" }).tap();
  await page.getByRole("dialog", { name: "市场价格与供求" }).waitFor();
  await page.close();
  console.log("Classroom selectors and topic switch passed at 320, 375 and 667px");
}

const settings = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  serviceWorkers: "block" as const,
};
const routes = new Map([
  ["/sky-view?prefetch=0", ["mingde"]],
  ["/sky_view?mode=sandsandbox&prefetch=0", ["architecture", "sports"]],
  ["/?study=shuren&prefetch=0", ["architecture"]],
  ["/?study=shuren&edition=memory&prefetch=0", ["architecture", "gallery-cast"]],
  ["/?study=shuren&edition=2012&prefetch=0", ["architecture", "gallery-cast"]],
  ["/?study=shuren&edition=plan&prefetch=0", ["architecture"]],
  ["/?study=track&prefetch=0", ["architecture", "sports", "lakeside"]],
  ["/?study=bars&prefetch=0", ["architecture", "sports"]],
  ["/?study=lake&prefetch=0", ["architecture", "lakeside"]],
  ["/?study=grove&spot=pond-top&prefetch=0", ["architecture", "lakeside"]],
  ["/?study=grove&spot=east-wall&prefetch=0", ["architecture"]],
  ["/?view=first&prefetch=0", ["architecture"]],
  ["/?view=third&prefetch=0", ["architecture", "changfeng"]],
  ["/?place=gate&view=third&prefetch=0", ["architecture", "egret-lite", "egret"]],
]);
try {
  const browser = await webkit.launch();
  try {
    for (const [path, models] of routes) {
      const context = await browser.newContext(settings);
      try {
        await check(context, path, models, false);
      } finally {
        await context.close();
      }
    }
    const classroom = await browser.newContext(settings);
    try {
      await checkClassroomPicker(classroom);
    } finally {
      await classroom.close();
    }
  } finally {
    await browser.close();
  }
  for (const [path, models] of routes) {
    // Empty userDataDir requests a temporary profile. Normal disk caching
    // is available here. Never open or modify a user's Safari profile.
    const disk = await webkit.launchPersistentContext("", { ...settings, headless: true });
    try {
      await check(disk, path, models, true);
    } finally {
      await disk.close();
    }
  }
} finally {
  await host.stop(true);
}
